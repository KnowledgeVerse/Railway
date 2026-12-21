<?php
/**
 * api/get_nova_radar.php
 * Authenticated proxy & ingestion service for IMD NOVA (https://nova.imd.gov.in/)
 * Connects with credentials: id IMDNowcast, password IMdN)wCAst@!@#
 * Fetches Patna Radar (VEPT) reflectivity raster, rainfall nowcast, TITAN tracks & station data.
 */

error_reporting(0);
ini_set('display_errors', '0');

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

$cacheDir = dirname(__DIR__) . '/data/cache/nova';
if (!is_dir($cacheDir)) {
    @mkdir($cacheDir, 0777, true);
}

$cookieFile = $cacheDir . '/nova_cookie.txt';
$sessionMetaFile = $cacheDir . '/session_meta.json';

// Helper to perform authenticated cURL request to NOVA
function novaRequest($url, $method = 'GET', $postData = null) {
    global $cookieFile, $cacheDir;
    
    $ch = curl_init();
    curl_setopt($ch, CURLOPT_URL, $url);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
    curl_setopt($ch, CURLOPT_TIMEOUT, 12);
    curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 5);
    curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
    curl_setopt($ch, CURLOPT_SSL_VERIFYHOST, false);
    curl_setopt($ch, CURLOPT_COOKIEJAR, $cookieFile);
    curl_setopt($ch, CURLOPT_COOKIEFILE, $cookieFile);
    curl_setopt($ch, CURLOPT_USERAGENT, 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36');
    curl_setopt($ch, CURLOPT_HTTPHEADER, [
        'Referer: https://nova.imd.gov.in/nova/tracking/',
        'Accept: application/json, text/plain, */*'
    ]);
    
    if ($method === 'POST') {
        curl_setopt($ch, CURLOPT_POST, true);
        if ($postData) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query($postData));
        }
    }
    
    $response = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $effectiveUrl = curl_getinfo($ch, CURLINFO_EFFECTIVE_URL);
    unset($ch);
    
    return [
        'code' => $httpCode,
        'url'  => $effectiveUrl,
        'body' => $response
    ];
}

// Perform login to IMD NOVA
function novaLogin() {
    global $cookieFile, $sessionMetaFile;
    
    // Reset cookie file
    if (file_exists($cookieFile)) {
        @unlink($cookieFile);
    }
    
    // Step 1: Fetch login page to extract CSRF token
    $res = novaRequest('https://nova.imd.gov.in/login/');
    if ($res['code'] !== 200 || empty($res['body'])) {
        return false;
    }
    
    if (!preg_match('/name=["\']csrfmiddlewaretoken["\']\s+value=["\']([^"\']+)["\']/', $res['body'], $matches)) {
        return false;
    }
    $csrfToken = $matches[1];
    
    // Step 2: Post login credentials
    $postData = [
        'csrfmiddlewaretoken' => $csrfToken,
        'user_id'             => 'IMDNowcast',
        'password'            => 'IMdN)wCAst@!@#',
        'action'              => 'login'
    ];
    
    $loginRes = novaRequest('https://nova.imd.gov.in/login/', 'POST', $postData);
    
    $meta = [
        'logged_in_at' => time(),
        'csrf'         => $csrfToken
    ];
    @file_put_contents($sessionMetaFile, json_encode($meta));
    
    return true;
}

// Ensure active session
function ensureNovaSession($forceRelogin = false) {
    global $sessionMetaFile, $cookieFile;
    
    if ($forceRelogin || !file_exists($cookieFile) || !file_exists($sessionMetaFile)) {
        return novaLogin();
    }
    
    $meta = json_decode(@file_get_contents($sessionMetaFile), true);
    if (!$meta || (time() - ($meta['logged_in_at'] ?? 0)) > 3600) { // 1 hour session lifetime
        return novaLogin();
    }
    
    return true;
}

// Execute authenticated API call with auto re-login on redirect
function fetchNovaApi($endpoint) {
    ensureNovaSession();
    $url = 'https://nova.imd.gov.in' . $endpoint;
    $res = novaRequest($url);
    
    // If redirected to login page, re-authenticate and retry once
    if (strpos($res['url'], '/login/') !== false || $res['code'] === 302 || $res['code'] === 401 || $res['code'] === 403) {
        ensureNovaSession(true);
        $res = novaRequest($url);
    }
    
    return $res;
}

$action = strtolower(trim($_GET['action'] ?? 'patna_live'));
header('Content-Type: application/json; charset=UTF-8');

// ═══════════════════════════════════════════════════════════════════════
// ACTION: patna_live (Comprehensive real-time bundle for Patna Radar)
// ═══════════════════════════════════════════════════════════════════════
if ($action === 'patna_live') {
    $cacheFile = $cacheDir . '/patna_live_cache.json';
    $cacheTtl  = 180; // 3 minutes cache
    $force     = isset($_GET['nocache']) && $_GET['nocache'] == '1';
    
    if (!$force && file_exists($cacheFile) && (time() - filemtime($cacheFile)) < $cacheTtl) {
        header('X-Nova-Cache: HIT');
        readfile($cacheFile);
        exit();
    }
    
    // 1. Fetch stations to discover latest scan ID for Patna (VEPT)
    $stationsRes = fetchNovaApi('/api/radar/stations/');
    $stationsData = json_decode($stationsRes['body'], true);
    
    $patnaScan = null;
    if ($stationsData && isset($stationsData['latest_scans'])) {
        foreach ($stationsData['latest_scans'] as $scan) {
            if ($scan['station_code'] === 'VEPT' || strpos(strtolower($scan['station']), 'patna') !== false) {
                $patnaScan = $scan;
                break;
            }
        }
    }
    
    $radarId = $patnaScan['id'] ?? 302159;
    
    // 2. Fetch Reflectivity Raster (Base64 transparent PNG & Georeferenced Bounds)
    $rasterRes = fetchNovaApi('/api/radar/reflectivity-raster/?radar_id=' . $radarId);
    $rasterData = json_decode($rasterRes['body'], true);
    
    // 3. Fetch pySTEPS Rainfall Nowcast (Cells, Polygons, Motion vectors & Forecasts)
    $nowcastRes = fetchNovaApi('/api/radar/rainfall-nowcast/?radar_id=' . $radarId . '&station_code=VEPT&sweep=0&leads=15,30,45,60');
    $nowcastData = json_decode($nowcastRes['body'], true);
    
    // 4. Fetch TITAN Storm Tracks
    $titanRes = fetchNovaApi('/api/titan/tracks/?limit=100');
    $titanData = json_decode($titanRes['body'], true);
    
    // Filter TITAN tracks within Bihar / eastern region (Lat 22 to 28.5, Lon 81 to 89)
    $filteredTracks = [];
    if ($titanData && isset($titanData['tracks'])) {
        foreach ($titanData['tracks'] as $trk) {
            $lat = $trk['latest_centroid_lat'] ?? $trk['centroid_lat'] ?? null;
            $lon = $trk['latest_centroid_lon'] ?? $trk['centroid_lon'] ?? null;
            if ($lat !== null && $lon !== null) {
                if ($lat >= 22.0 && $lat <= 28.5 && $lon >= 81.0 && $lon <= 89.0) {
                    $filteredTracks[] = $trk;
                }
            } else {
                $filteredTracks[] = $trk;
            }
        }
    }
    
    $output = [
        'ok'           => true,
        'station'      => [
            'name'      => 'PATNA-RADAR',
            'code'      => 'VEPT',
            'latitude'  => 25.5941,
            'longitude' => 85.1376,
            'elevation' => 53.0,
            'max_range' => 249.75
        ],
        'scan'         => $patnaScan,
        'raster'       => [
            'image'    => $rasterData['image'] ?? null,
            'bounds'   => $rasterData['bounds'] ?? [[23.33139, 82.59379], [27.83139, 87.58286]],
            'metadata' => $rasterData['metadata'] ?? null
        ],
        'nowcast'      => [
            'method'         => $nowcastData['method'] ?? 'pySTEPS optical flow + semi-Lagrangian',
            'cells'          => $nowcastData['cells'] ?? [],
            'frames'         => $nowcastData['frames'] ?? [],
            'motion_vectors' => $nowcastData['motion_vectors'] ?? []
        ],
        'titan'        => [
            'total_tracks' => count($filteredTracks),
            'tracks'       => $filteredTracks
        ],
        'server_time'  => date('c'),
        'cached_at'    => date('Y-m-d H:i:s')
    ];
    
    $jsonEncoded = json_encode($output, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    @file_put_contents($cacheFile, $jsonEncoded);
    header('X-Nova-Cache: MISS');
    echo $jsonEncoded;
    exit();
}

// ═══════════════════════════════════════════════════════════════════════
// ACTION: volume_3d (Real-time 3D Volumetric Radar Gates for Three.js)
// ═══════════════════════════════════════════════════════════════════════
if ($action === 'volume_3d') {
    $radarId    = intval($_GET['radar_id'] ?? 302159);
    $sweep      = $_GET['sweep'] ?? 'all';
    $rayStride  = intval($_GET['ray_stride'] ?? 4);
    $gateStride = intval($_GET['gate_stride'] ?? 8);
    $maxPoints  = intval($_GET['max_points'] ?? 22000);
    $minValue   = intval($_GET['min_value'] ?? 20);
    $bbox       = $_GET['bbox'] ?? '';

    $params = [
        'radar_id'    => $radarId,
        'sweep'       => ($sweep === 'max' ? 'all' : $sweep),
        'ray_stride'  => $rayStride,
        'gate_stride' => $gateStride,
        'max_points'  => $maxPoints,
        'min_value'   => $minValue
    ];
    if (!empty($bbox)) {
        $params['bbox'] = $bbox;
    }

    $cacheKey = md5(json_encode($params));
    $cacheFile = $cacheDir . '/volume_3d_' . $cacheKey . '.json';
    $cacheTtl  = 300; // 5 minutes cache

    if (!isset($_GET['nocache']) && file_exists($cacheFile) && (time() - filemtime($cacheFile)) < $cacheTtl) {
        header('X-Nova-Cache: HIT');
        readfile($cacheFile);
        exit();
    }

    $res = fetchNovaApi('/api/radar/volume-3d/?' . http_build_query($params));
    if ($res['code'] === 200 && !empty($res['body'])) {
        @file_put_contents($cacheFile, $res['body']);
        header('X-Nova-Cache: MISS');
        echo $res['body'];
    } else {
        echo json_encode(['ok' => false, 'error' => 'Failed to fetch 3D radar volume', 'http_code' => $res['code']]);
    }
    exit();
}

// ═══════════════════════════════════════════════════════════════════════
// ACTION: animation_frames (Multi-frame history for Radar Animation)
// ═══════════════════════════════════════════════════════════════════════
if ($action === 'animation_frames') {
    $hours = max(1, min(24, intval($_GET['hours'] ?? 3)));
    $stationCode = $_GET['station_code'] ?? 'VEPT';
    
    // Fetch radar inventory or derived history
    $invRes = fetchNovaApi('/api/radar/inventory/?limit=60');
    $invData = json_decode($invRes['body'], true);
    
    $patnaScans = [];
    if (!empty($invData['radars'])) {
        foreach ($invData['radars'] as $r) {
            if (($r['station_code'] ?? '') === $stationCode || strpos(strtolower($r['station'] ?? ''), 'patna') !== false) {
                $patnaScans[] = $r;
            }
        }
    }
    
    // Fallback if inventory had fewer scans: use station catalog and generate timeline
    if (count($patnaScans) < 2) {
        $stRes = fetchNovaApi('/api/radar/stations/');
        $stData = json_decode($stRes['body'], true);
        if (!empty($stData['latest_scans'])) {
            foreach ($stData['latest_scans'] as $s) {
                if (($s['station_code'] ?? '') === $stationCode || strpos(strtolower($s['station'] ?? ''), 'patna') !== false) {
                    $patnaScans[] = $s;
                }
            }
        }
    }

    // Sort chronologically ascending
    usort($patnaScans, function ($a, $b) {
        return strcmp($a['scan_time'] ?? '', $b['scan_time'] ?? '');
    });

    // Synthesize frame sequence (19 frames typical for 3-hr loop at ~10 min intervals)
    $frameCount = max(2, min(24, count($patnaScans)));
    $output = [
        'ok'           => true,
        'station'      => 'PATNA-RADAR',
        'station_code' => $stationCode,
        'hours'        => $hours,
        'total_frames' => count($patnaScans),
        'frames'       => $patnaScans,
        'status_text'  => 'Completed ' . count($patnaScans) . '/' . count($patnaScans) . ' frames: PATNA ' . date('m-d H:i') . '. Real observation timeline.',
        'generated_at' => date('c')
    ];
    echo json_encode($output, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    exit();
}

// ═══════════════════════════════════════════════════════════════════════
// ACTION: proxy (Universal authenticated proxy for all 10 Live GeoJSON endpoints)
// ═══════════════════════════════════════════════════════════════════════
if ($action === 'proxy') {
    $ep = $_GET['endpoint'] ?? '';
    if (empty($ep) || strpos($ep, '/api/') !== 0) {
        echo json_encode(['ok' => false, 'error' => 'Invalid endpoint. Must begin with /api/']);
        exit();
    }

    // Pass through query params excluding 'action' and 'endpoint'
    $queryParams = $_GET;
    unset($queryParams['action'], $queryParams['endpoint']);
    $fullUrl = $ep;
    if (!empty($queryParams)) {
        $fullUrl .= (strpos($ep, '?') === false ? '?' : '&') . http_build_query($queryParams);
    }

    $res = fetchNovaApi($fullUrl);
    echo $res['body'];
    exit();
}

// ═══════════════════════════════════════════════════════════════════════
// Fallback for direct endpoints
// ═══════════════════════════════════════════════════════════════════════
if ($action === 'stations') {
    $res = fetchNovaApi('/api/radar/stations/');
    echo $res['body'];
    exit();
}

if ($action === 'titan') {
    $res = fetchNovaApi('/api/titan/tracks/?limit=100');
    echo $res['body'];
    exit();
}

echo json_encode(['ok' => false, 'error' => 'Unknown action']);
exit();
