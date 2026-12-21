<?php
// cron_fetch_lightning.php — Server-side background fetcher for Hostinger / cPanel
// Can be run via CLI cron or HTTP GET
ob_start();
error_reporting(0);
ini_set('display_errors', '0');

header('Content-Type: application/json; charset=UTF-8');
header('Access-Control-Allow-Origin: *');
header('Cache-Control: no-store');

require_once __DIR__ . '/db_config_lightning.php';

$startTime = microtime(true);
$baseDir = dirname(__DIR__);
$geojsonFile = $baseDir . '/data/bihar_districts_wgs84.json';
$cacheFile = $baseDir . '/data/live_lightning.json';
$cacheIldn = $baseDir . '/data/live_lightning_ildn.json';

// 1. Load GeoJSON
$biharDistricts = [];
if (file_exists($geojsonFile)) {
    $rawGeo = @file_get_contents($geojsonFile);
    if ($rawGeo) {
        $parsed = @json_decode($rawGeo, true);
        if ($parsed && !empty($parsed['features'])) {
            $biharDistricts = $parsed['features'];
        }
    }
}

// Ray-Casting Algorithm in PHP
function pointInPolygon($x, $y, $polygon) {
    $inside = false;
    $n = count($polygon);
    if ($n < 3) return false;
    $p1 = $polygon[0];
    for ($i = 1; $i <= $n; $i++) {
        $p2 = $polygon[$i % $n];
        if ($y > min($p1[1], $p2[1])) {
            if ($y <= max($p1[1], $p2[1])) {
                if ($x <= max($p1[0], $p2[0])) {
                    if ($p1[1] != $p2[1]) {
                        $xinters = ($y - $p1[1]) * ($p2[0] - $p1[0]) / ($p2[1] - $p1[1]) + $p1[0];
                    }
                    if ($p1[0] == $p2[0] || $x <= $xinters) {
                        $inside = !$inside;
                    }
                }
            }
        }
        $p1 = $p2;
    }
    return $inside;
}

function resolveDistrictPhp($lat, $lon, &$biharDistricts) {
    if (empty($biharDistricts)) return 'Unknown';
    foreach ($biharDistricts as $feat) {
        $props = $feat['properties'] ?? [];
        $bbox = $props['bbox'] ?? null;
        if ($bbox) {
            // bbox: [minLon, minLat, maxLon, maxLat]
            if ($lon < $bbox[0] || $lon > $bbox[2] || $lat < $bbox[1] || $lat > $bbox[3]) {
                continue;
            }
        }
        $geom = $feat['geometry'] ?? [];
        $gType = $geom['type'] ?? '';
        $coords = $geom['coordinates'] ?? [];
        if ($gType === 'Polygon' && !empty($coords[0])) {
            if (pointInPolygon($lon, $lat, $coords[0])) {
                return $props['district'] ?? 'Unknown';
            }
        } elseif ($gType === 'MultiPolygon') {
            foreach ($coords as $poly) {
                if (!empty($poly[0]) && pointInPolygon($lon, $lat, $poly[0])) {
                    return $props['district'] ?? 'Unknown';
                }
            }
        }
    }
    if ($lat >= 21.0 && $lat <= 28.5 && $lon >= 83.0 && $lon <= 89.0) {
        return "Bihar Border Region";
    } elseif ($lat >= 6.0 && $lat <= 38.0 && $lon >= 68.0 && $lon <= 98.0) {
        return "India Region";
    }
    return "Outside Region";
}

// 2. Fetch ILDN Binary Feed
$binaryData = false;
if (function_exists('curl_init')) {
    $ch = @curl_init("https://ildn.in/imap-data.php?ut=latest&span=90");
    if ($ch) {
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_SSL_VERIFYPEER => false,
            CURLOPT_SSL_VERIFYHOST => false,
            CURLOPT_TIMEOUT        => 12,
            CURLOPT_USERAGENT      => "Mozilla/5.0 (Windows NT 10.0; Win64; x64) SWFC-Weather/1.0",
        ]);
        $binaryData = @curl_exec($ch);
        unset($ch);
    }
}
if ($binaryData === false || empty($binaryData)) {
    $context = stream_context_create([
        'http' => ['method' => 'GET', 'timeout' => 12, 'header' => "User-Agent: Mozilla/5.0\r\n"],
        'ssl'  => ['verify_peer' => false, 'verify_peer_name' => false]
    ]);
    $binaryData = @file_get_contents("https://ildn.in/imap-data.php?ut=latest&span=90", false, $context);
}

$parsedStrokes = [];
$now = time();

if ($binaryData !== false) {
    $len = strlen($binaryData);
    for ($i = 0; $i < $len; $i += 32) {
        if ($i + 32 > $len) break;
        $chunk = substr($binaryData, $i, 32);
        $parsed = unpack("dtime/flat/flon", $chunk);
        
        $lat = floatval($parsed['lat']);
        $lng = floatval($parsed['flon']);
        
        if ($lat < 6.0 || $lat > 38.0 || $lng < 68.0 || $lng > 98.0) continue;
        
        $t = (int)$parsed['time'];
        $age_m = ($now - $t) / 60;
        if ($age_m < -5 || $age_m > 120) continue;
        
        $tier = 'red';
        if ($age_m >= 60) $tier = 'green';
        elseif ($age_m >= 30) $tier = 'yellow';
        
        $dt = new DateTime();
        $dt->setTimestamp($t);
        $dt->setTimezone(new DateTimeZone('Asia/Kolkata'));
        
        $parsedStrokes[] = [
            'time_str' => $dt->format('Y-m-d H:i:s'),
            'iso'      => $dt->format('c'),
            'lat'      => round($lat, 4),
            'lng'      => round($lng, 4),
            'tier'     => $tier,
            'source'   => 'ILDN'
        ];
    }
}

// 3. Insert into Database
$inserted = 0;
$biharCount = 0;
$allStrokesForCache = [];

if (!empty($parsedStrokes)) {
    $stmt = $pdo_lightning->prepare("
        INSERT OR IGNORE INTO lightning_strokes 
        (stroke_time, district, state, latitude, longitude, age_category, source, intensity_ka, stroke_hash)
        VALUES (:st, :dist, :state, :lat, :lng, :tier, :src, 0.0, :hash)
    ");
    
    $pdo_lightning->beginTransaction();
    foreach ($parsedStrokes as $stk) {
        $dist = resolveDistrictPhp($stk['lat'], $stk['lng'], $biharDistricts);
        $state = ($dist && !in_array($dist, ['Outside Region', 'India Region', 'Bihar Border Region', 'Unknown'])) ? 'Bihar' : ($dist === 'Bihar Border Region' ? 'Border' : 'Other');
        $hash = sprintf("%s_%.3f_%.3f", $stk['time_str'], $stk['lat'], $stk['lng']);
        
        $stmt->execute([
            ':st'    => $stk['time_str'],
            ':dist'  => $dist,
            ':state' => $state,
            ':lat'   => $stk['lat'],
            ':lng'   => $stk['lng'],
            ':tier'  => $stk['tier'],
            ':src'   => $stk['source'],
            ':hash'  => $hash
        ]);
        if ($stmt->rowCount() > 0) {
            $inserted++;
        }
        
        if ($state === 'Bihar') {
            $biharCount++;
        }
        
        $allStrokesForCache[] = [
            'timestamp' => $stk['iso'],
            'lat'       => $stk['lat'],
            'lng'       => $stk['lng'],
            'district'  => $dist,
            'state'     => $state,
            'tier'      => $stk['tier']
        ];
    }
    $pdo_lightning->commit();
    
    // Update live cache
    $cachePayload = json_encode([
        'updated_at'    => (new DateTime('now', new DateTimeZone('Asia/Kolkata')))->format('c'),
        'status'        => 'real_data',
        'source'        => 'ildn_cron',
        'total_strokes' => count($allStrokesForCache),
        'bihar_strokes' => $biharCount,
        'strokes'       => array_slice($allStrokesForCache, 0, 600)
    ]);
    @file_put_contents($cacheFile, $cachePayload);
    @file_put_contents($cacheIldn, $cachePayload);
}

$duration = round(microtime(true) - $startTime, 3);

ob_end_clean();
echo json_encode([
    'status'         => 'success',
    'total_parsed'   => count($parsedStrokes),
    'new_inserted'   => $inserted,
    'bihar_strokes'  => $biharCount,
    'execution_sec'  => $duration,
    'timestamp_ist'  => (new DateTime('now', new DateTimeZone('Asia/Kolkata')))->format('Y-m-d H:i:s')
], JSON_PRETTY_PRINT);
?>
