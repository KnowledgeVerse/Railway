<?php
/**
 * api/get_imd_radar.php
 * High-performance backend caching proxy & metadata provider for IMD Patna Doppler Weather Radar (DWR).
 * Caches radar GIF products for 5 minutes (300s TTL) to eliminate CORS blocks and prevent IMD server overload.
 */

error_reporting(0);
ini_set('display_errors', '0');

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

$cacheDir = dirname(__DIR__) . '/data/cache/radar';
if (!is_dir($cacheDir)) {
    @mkdir($cacheDir, 0777, true);
}

// Product definitions
$radarProducts = [
    'MAXZ' => [
        'code'        => 'MAXZ',
        'title'       => 'MAX (Z) — Maximum Reflectivity',
        'shortTitle'  => 'MAX (Z)',
        'description' => 'Composite dBZ showing storm cores, hail potential, and convective intensity across Bihar.',
        'rangeKm'     => 250,
        'remoteUrl'   => 'https://mausam.imd.gov.in/Radar/caz_ptn.gif',
        'isAnim'      => false,
        'type'        => 'Reflectivity (dBZ)'
    ],
    'PPI' => [
        'code'        => 'PPI',
        'title'       => 'PPI (Z) — Plan Position Indicator (Close Range 150km)',
        'shortTitle'  => 'PPI (150km)',
        'description' => 'High-resolution reflectivity scan focused on Patna and adjoining central districts.',
        'rangeKm'     => 150,
        'remoteUrl'   => 'https://mausam.imd.gov.in/Radar/ppi_ptn.gif',
        'isAnim'      => false,
        'type'        => 'Reflectivity (dBZ)'
    ],
    'SRI' => [
        'code'        => 'SRI',
        'title'       => 'SRI — Surface Rainfall Intensity (mm/hr)',
        'shortTitle'  => 'Rain Rate (SRI)',
        'description' => 'Calibrated instantaneous surface rainfall rate in mm/hour across Bihar.',
        'rangeKm'     => 250,
        'remoteUrl'   => 'https://mausam.imd.gov.in/Radar/sri_ptn.gif',
        'isAnim'      => false,
        'type'        => 'Rain Rate (mm/h)'
    ],
    'PPZ' => [
        'code'        => 'PPZ',
        'title'       => 'PPI (Z) — Standard Range Surveillance (250/500km)',
        'shortTitle'  => 'Surveillance (PPZ)',
        'description' => 'Wide-area surveillance scan of cloud and precipitation systems.',
        'rangeKm'     => 250,
        'remoteUrl'   => 'https://mausam.imd.gov.in/Radar/ppz_ptn.gif',
        'isAnim'      => false,
        'type'        => 'Reflectivity (dBZ)'
    ],
    'PAC' => [
        'code'        => 'PAC',
        'title'       => 'PAC — Precipitation Accumulation (mm)',
        'shortTitle'  => 'Accumulation (PAC)',
        'description' => 'Accumulated rainfall depth estimated over the scanning cycle.',
        'rangeKm'     => 250,
        'remoteUrl'   => 'https://mausam.imd.gov.in/Radar/pac_ptn.gif',
        'isAnim'      => false,
        'type'        => 'Accumulation (mm)'
    ],
    'PPV' => [
        'code'        => 'PPV',
        'title'       => 'PPI (V) — Radial Velocity (Doppler Wind)',
        'shortTitle'  => 'Velocity (PPV)',
        'description' => 'Doppler wind speeds towards/away from radar. Detects wind shear, gusts, and storm rotation.',
        'rangeKm'     => 250,
        'remoteUrl'   => 'https://mausam.imd.gov.in/Radar/ppv_ptn.gif',
        'isAnim'      => false,
        'type'        => 'Doppler Velocity (m/s)'
    ],
    'VVP2' => [
        'code'        => 'VVP2',
        'title'       => 'VVP-2 — Volume Velocity Processing (Vertical Wind Profile)',
        'shortTitle'  => 'Wind Profile (VVP-2)',
        'description' => 'Vertical profile of horizontal wind speed and direction with altitude above Patna.',
        'rangeKm'     => 0, // Profile chart
        'remoteUrl'   => 'https://mausam.imd.gov.in/Radar/vp2_ptn.gif',
        'isAnim'      => false,
        'type'        => 'Wind Profile Graph'
    ],
    'ANIM_MAXZ' => [
        'code'        => 'ANIM_MAXZ',
        'title'       => '3-Hour Loop — MAX (Z) Dynamic Animation',
        'shortTitle'  => '3-Hr Loop MAX(Z)',
        'description' => '3-hour animation loop showing thunderstorm evolution and propagation.',
        'rangeKm'     => 250,
        'remoteUrl'   => 'https://mausam.imd.gov.in/Radar/animation/Converted/PTN_MAXZ.gif',
        'isAnim'      => true,
        'type'        => 'Animation Loop'
    ],
    'ANIM_SRI' => [
        'code'        => 'ANIM_SRI',
        'title'       => '3-Hour Loop — SRI Rain Intensity Dynamic Animation',
        'shortTitle'  => '3-Hr Loop SRI',
        'description' => '3-hour animation loop showing rainfall intensity progression across Bihar.',
        'rangeKm'     => 250,
        'remoteUrl'   => 'https://mausam.imd.gov.in/Radar/animation/Converted/PTN_SRI.gif',
        'isAnim'      => true,
        'type'        => 'Animation Loop'
    ]
];

// Alias mapping for alternate product keys
$aliases = [
    'caz' => 'MAXZ',
    'maxz' => 'MAXZ',
    'ppi' => 'PPI',
    'sri' => 'SRI',
    'ppz' => 'PPZ',
    'pac' => 'PAC',
    'ppv' => 'PPV',
    'vp2' => 'VVP2',
    'vvp' => 'VVP2',
    'vvp2' => 'VVP2',
    'anim_maxz' => 'ANIM_MAXZ',
    'anim_sri' => 'ANIM_SRI',
    'ptn_maxz' => 'ANIM_MAXZ',
    'ptn_sri' => 'ANIM_SRI'
];

$action = strtolower(trim($_GET['action'] ?? ''));

// Handle info / metadata endpoint
if ($action === 'info' || $action === 'metadata' || $action === 'products' || $action === 'list') {
    header('Content-Type: application/json; charset=UTF-8');
    
    $list = [];
    foreach ($radarProducts as $key => $p) {
        $cacheFile = $cacheDir . '/' . strtolower($key) . '.gif';
        $isCached = file_exists($cacheFile);
        $mtime = $isCached ? filemtime($cacheFile) : 0;
        
        $list[$key] = [
            'code'        => $p['code'],
            'title'       => $p['title'],
            'shortTitle'  => $p['shortTitle'],
            'description' => $p['description'],
            'rangeKm'     => $p['rangeKm'],
            'type'        => $p['type'],
            'isAnim'      => $p['isAnim'],
            'proxyUrl'    => 'api/get_imd_radar.php?product=' . $key,
            'directUrl'   => $p['remoteUrl'],
            'cached'      => $isCached,
            'lastUpdated' => $mtime > 0 ? date('Y-m-d H:i:s', $mtime) : null,
            'ageSeconds'  => $mtime > 0 ? (time() - $mtime) : null
        ];
    }
    
    echo json_encode([
        'status'         => 'success',
        'station'        => 'Patna (VEPT)',
        'operator'       => 'IMD Met Centre Patna / SWFC',
        'coordinates'    => [
            'lat' => 25.5941,
            'lon' => 85.0877
        ],
        'defaultProduct' => 'MAXZ',
        'cacheTtl'       => 300,
        'products'       => $list,
        'serverTime'     => date('Y-m-d H:i:s')
    ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
    exit();
}

// Product delivery
$rawProduct = trim($_GET['product'] ?? 'MAXZ');
$productKey = strtoupper($rawProduct);
if (isset($aliases[strtolower($rawProduct)])) {
    $productKey = $aliases[strtolower($rawProduct)];
}

if (!isset($radarProducts[$productKey])) {
    $productKey = 'MAXZ';
}

$productInfo = $radarProducts[$productKey];
$cacheFile   = $cacheDir . '/' . strtolower($productKey) . '.gif';
$ttlSeconds  = 300; // 5 minutes
$forceFetch  = isset($_GET['nocache']) && $_GET['nocache'] == '1';

$cacheHit = false;
if (!$forceFetch && file_exists($cacheFile)) {
    $age = time() - filemtime($cacheFile);
    if ($age < $ttlSeconds && filesize($cacheFile) > 1000) {
        $cacheHit = true;
    }
}

if (!$cacheHit) {
    // Fetch fresh image from IMD
    $ch = curl_init();
    curl_setopt($ch, CURLOPT_URL, $productInfo['remoteUrl']);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
    curl_setopt($ch, CURLOPT_TIMEOUT, 8);
    curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 4);
    curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
    curl_setopt($ch, CURLOPT_SSL_VERIFYHOST, false);
    curl_setopt($ch, CURLOPT_USERAGENT, 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36');
    curl_setopt($ch, CURLOPT_HTTPHEADER, [
        'Referer: https://mausam.imd.gov.in/patna/index_radar.php?id=Patna',
        'Accept: image/gif,image/webp,image/*,*/*'
    ]);
    
    $imageData = curl_exec($ch);
    $httpCode  = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    unset($ch);

    if ($httpCode === 200 && !empty($imageData) && strlen($imageData) > 1000) {
        // Write to cache
        @file_put_contents($cacheFile, $imageData);
    } elseif (file_exists($cacheFile) && filesize($cacheFile) > 1000) {
        // Fallback to existing stale cache
        $cacheHit = true;
    } else {
        // Both fresh fetch and cache failed: redirect directly to IMD URL
        header('Location: ' . $productInfo['remoteUrl']);
        exit();
    }
}

// Serve image from cache
if (file_exists($cacheFile)) {
    $mtime = filemtime($cacheFile);
    header('Content-Type: image/gif');
    header('Content-Length: ' . filesize($cacheFile));
    header('Cache-Control: public, max-age=' . $ttlSeconds);
    header('Last-Modified: ' . gmdate('D, d M Y H:i:s', $mtime) . ' GMT');
    header('X-Radar-Product: ' . $productKey);
    header('X-Radar-Cache: ' . ($cacheHit ? 'HIT' : 'MISS'));
    readfile($cacheFile);
    exit();
}

// Ultimate fallback: redirect directly
header('Location: ' . $productInfo['remoteUrl']);
exit();
