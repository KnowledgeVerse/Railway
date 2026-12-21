<?php
// ============================================================
// fetch_lightning_ildn.php — ILDN (Tripura Univ) Lightning Data Relay
// Fallback script for when IMD server is stale or offline.
// ============================================================

ob_start();
error_reporting(0);
ini_set('display_errors', '0');

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Cache-Control: no-store');

$cache_file = "data/live_lightning_ildn.json";
$cache_ttl  = 60; // 60 seconds cache

function makeDemoFallback($reason) {
    $now  = time();
    $demo = [];
    // Balanced demo distribution: 15 Red (<30m), 15 Yellow (30-60m), 15 Green (60-90m)
    for ($i = 0; $i < 45; $i++) {
        if ($i < 15) {
            $age_s = mt_rand(60, 1740); // 1-29 min (Red)
        } elseif ($i < 30) {
            $age_s = mt_rand(1800, 3540); // 30-59 min (Yellow)
        } else {
            $age_s = mt_rand(3600, 5340); // 60-89 min (Green)
        }
        $dt = new DateTime();
        $dt->setTimestamp($now - $age_s);
        $dt->setTimezone(new DateTimeZone('Asia/Kolkata'));
        $isBihar = ($i % 3 !== 0);
        $lat = $isBihar ? (24.4 + (mt_rand() / mt_getrandmax()) * 3.1) : (18.0 + (mt_rand() / mt_getrandmax()) * 12.0);
        $lng = $isBihar ? (83.5 + (mt_rand() / mt_getrandmax()) * 4.6) : (74.0 + (mt_rand() / mt_getrandmax()) * 15.0);
        $demo[] = [
            "timestamp" => $dt->format('c'),
            "lat"       => round($lat, 4),
            "lng"       => round($lng, 4),
            "is_mock"   => true
        ];
    }
    usort($demo, fn($a, $b) => strcmp($b['timestamp'], $a['timestamp']));
    return [
        "updated_at" => (new DateTime('now', new DateTimeZone('Asia/Kolkata')))->format('c'),
        "status"     => "demo_fallback",
        "error"      => $reason,
        "strokes"    => $demo
    ];
}

function sampleLightningTier($bihar, $india, $targetTotal = 160) {
    $out = [];
    $biharCount = count($bihar);
    $indiaCount = count($india);
    if ($biharCount === 0 && $indiaCount === 0) return $out;

    $biharTarget = min($biharCount, (int)($targetTotal * 0.65));
    $indiaTarget = min($indiaCount, $targetTotal - $biharTarget);
    if ($biharTarget + $indiaTarget < $targetTotal && $biharCount > $biharTarget) {
        $biharTarget = min($biharCount, $targetTotal - $indiaTarget);
    }

    if ($biharCount > 0 && $biharTarget > 0) {
        $step = max(1, (int)($biharCount / $biharTarget));
        for ($j = 0; $j < $biharCount && count($out) < $biharTarget; $j += $step) {
            $out[] = $bihar[$j];
        }
    }
    $currentCount = count($out);
    if ($indiaCount > 0 && $indiaTarget > 0) {
        $step = max(1, (int)($indiaCount / $indiaTarget));
        for ($j = 0; $j < $indiaCount && (count($out) - $currentCount) < $indiaTarget; $j += $step) {
            $out[] = $india[$j];
        }
    }
    return $out;
}

try {
    if (!is_dir('data')) @mkdir('data', 0755, true);

    // Serve cache if fresh
    if (file_exists($cache_file) && (time() - filemtime($cache_file) < $cache_ttl)) {
        $raw = file_get_contents($cache_file);
        if ($raw && @json_decode($raw, true)) {
            ob_end_clean();
            echo $raw;
            exit;
        }
    }

    $red_bihar    = [];
    $red_india    = [];
    $yellow_bihar = [];
    $yellow_india = [];
    $green_bihar  = [];
    $green_india  = [];
    $now = time();
    
    // Fetch from ILDN binary endpoint (try cURL first, then stream_context)
    $binary_data = false;
    if (function_exists('curl_init')) {
        $ch = @curl_init("https://ildn.in/imap-data.php?ut=latest&span=90");
        if ($ch) {
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_SSL_VERIFYPEER => false,
                CURLOPT_SSL_VERIFYHOST => false,
                CURLOPT_TIMEOUT        => 8,
                CURLOPT_USERAGENT      => "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
            ]);
            $binary_data = @curl_exec($ch);
            unset($ch);
        }
    }
    if ($binary_data === false || empty($binary_data)) {
        $context = stream_context_create([
            'http' => [
                'method' => 'GET',
                'timeout' => 8,
                'header' => "User-Agent: Mozilla/5.0\r\n"
            ],
            'ssl' => [
                'verify_peer' => false,
                'verify_peer_name' => false
            ]
        ]);
        $binary_data = @file_get_contents("https://ildn.in/imap-data.php?ut=latest&span=90", false, $context);
    }
    
    if ($binary_data !== false) {
        $len = strlen($binary_data);
        // ILDN Binary format: 32 bytes per stroke
        for ($i = 0; $i < $len; $i += 32) {
            if ($i + 32 > $len) break;
            
            $chunk = substr($binary_data, $i, 32);
            $parsed = unpack("dtime/flat/flon", $chunk);
            
            $lat = floatval($parsed['lat']);
            $lng = floatval($parsed['lon']);
            
            // Filter: All India + Bihar region
            if ($lat < 6.0 || $lat > 38.0 || $lng < 68.0 || $lng > 98.0) {
                continue;
            }
            
            $t = (int)$parsed['time'];
            $age_m = ($now - $t) / 60;
            if ($age_m < -5 || $age_m > 92) {
                continue;
            }

            $time_str = sprintf('%.6F', $parsed['time']);
            $dt = DateTime::createFromFormat('U.u', $time_str);
            if (!$dt) {
                $dt = new DateTime();
                $dt->setTimestamp($t);
            }
            $dt->setTimezone(new DateTimeZone('Asia/Kolkata'));
            
            $stroke = [
                'timestamp' => $dt->format('c'),
                'lat'       => round($lat, 4),
                'lng'       => round($lng, 4)
            ];

            $isBihar = ($lat >= 24.0 && $lat <= 28.0 && $lng >= 83.0 && $lng <= 88.8);

            if ($age_m < 30) {
                if ($isBihar) $red_bihar[] = $stroke;
                else $red_india[] = $stroke;
            } elseif ($age_m < 60) {
                if ($isBihar) $yellow_bihar[] = $stroke;
                else $yellow_india[] = $stroke;
            } else {
                if ($isBihar) $green_bihar[] = $stroke;
                else $green_india[] = $stroke;
            }
        }
    }

    $sampled_red    = sampleLightningTier($red_bihar, $red_india, 160);
    $sampled_yellow = sampleLightningTier($yellow_bihar, $yellow_india, 160);
    $sampled_green  = sampleLightningTier($green_bihar, $green_india, 160);

    $strokes = array_merge($sampled_red, $sampled_yellow, $sampled_green);

    if (!empty($strokes)) {
        usort($strokes, fn($a, $b) => strcmp($b['timestamp'], $a['timestamp']));
        $output = [
            "updated_at" => (new DateTime('now', new DateTimeZone('Asia/Kolkata')))->format('c'),
            "status"     => "real_data",
            "source"     => "ildn_api",
            "strokes"    => $strokes
        ];
    } else {
        $reason = $binary_data === false ? "Failed to connect to ILDN." : "No strokes found in region from ILDN.";
        $output = makeDemoFallback($reason);
    }

    $json = json_encode($output);
    @file_put_contents($cache_file, $json);
    @file_put_contents("data/live_lightning.json", $json); // Keep primary cache fresh!

    ob_end_clean();
    echo $json;

} catch (Throwable $e) {
    ob_end_clean();
    echo json_encode(makeDemoFallback("PHP Error: " . $e->getMessage()));
}
?>
