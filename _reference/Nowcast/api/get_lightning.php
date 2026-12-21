<?php
// get_lightning.php — Advanced filtering & pagination API for Lightning Records
ob_start();
error_reporting(0);
ini_set('display_errors', '0');

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once __DIR__ . '/db_config_lightning.php';

// Check for available_dates action
if (isset($_GET['action']) && $_GET['action'] === 'available_dates') {
    ob_end_clean();
    header('Content-Type: application/json; charset=UTF-8');
    try {
        $stmt = $pdo_lightning->query("SELECT substr(stroke_time, 1, 10) as date_str, COUNT(*) as count FROM lightning_strokes GROUP BY date_str ORDER BY date_str DESC LIMIT 30");
        $dates = $stmt->fetchAll(PDO::FETCH_ASSOC);
        echo json_encode(["status" => "success", "dates" => $dates]);
    } catch (\Exception $e) {
        echo json_encode(["status" => "error", "message" => $e->getMessage()]);
    }
    exit();
}

// Filter inputs
$dateFrom = trim($_GET['date_from'] ?? '');
$dateTo   = trim($_GET['date_to'] ?? '');
$preset   = trim($_GET['preset'] ?? '');
$district = trim($_GET['district'] ?? '');
$state    = trim($_GET['state'] ?? '');
$tier     = trim($_GET['tier'] ?? '');
$search   = trim($_GET['search'] ?? '');
$format   = trim($_GET['format'] ?? '');
$export   = isset($_GET['export']) && $_GET['export'] == '1';

// Handle preset if date_from and date_to are not manually provided
if (!empty($preset) && empty($dateFrom) && empty($dateTo)) {
    $now = new DateTime('now', new DateTimeZone('Asia/Kolkata'));
    if ($preset === 'today') {
        $dateFrom = $now->format('Y-m-d 00:00:00');
        $dateTo   = $now->format('Y-m-d 23:59:59');
    } elseif ($preset === 'yesterday') {
        $yesterday = (clone $now)->modify('-1 day');
        $dateFrom = $yesterday->format('Y-m-d 00:00:00');
        $dateTo   = $yesterday->format('Y-m-d 23:59:59');
    } elseif ($preset === '1h') {
        $dateFrom = (clone $now)->modify('-1 hour')->format('Y-m-d H:i:s');
        $dateTo   = $now->format('Y-m-d H:i:s');
    } elseif ($preset === '3h') {
        $dateFrom = (clone $now)->modify('-3 hours')->format('Y-m-d H:i:s');
        $dateTo   = $now->format('Y-m-d H:i:s');
    } elseif ($preset === '6h') {
        $dateFrom = (clone $now)->modify('-6 hours')->format('Y-m-d H:i:s');
        $dateTo   = $now->format('Y-m-d H:i:s');
    } elseif ($preset === '12h') {
        $dateFrom = (clone $now)->modify('-12 hours')->format('Y-m-d H:i:s');
        $dateTo   = $now->format('Y-m-d H:i:s');
    } elseif ($preset === '24h') {
        $dateFrom = (clone $now)->modify('-24 hours')->format('Y-m-d H:i:s');
        $dateTo   = $now->format('Y-m-d H:i:s');
    } elseif ($preset === '7d') {
        $dateFrom = (clone $now)->modify('-7 days')->format('Y-m-d 00:00:00');
        $dateTo   = $now->format('Y-m-d 23:59:59');
    }
}

$page  = max(1, intval($_GET['page'] ?? 1));
$limit = intval($_GET['limit'] ?? 50);
if ($limit <= 0) $limit = 50;
if ($limit > 5000) $limit = 5000;
$offset = ($page - 1) * $limit;

$where = [];
$params = [];

// Date filters
if (!empty($dateFrom)) {
    if (strlen($dateFrom) === 10) $dateFrom .= ' 00:00:00';
    $where[] = "stroke_time >= :date_from";
    $params[':date_from'] = $dateFrom;
}
if (!empty($dateTo)) {
    if (strlen($dateTo) === 10) $dateTo .= ' 23:59:59';
    $where[] = "stroke_time <= :date_to";
    $params[':date_to'] = $dateTo;
}

// District filter (handles comma-separated list like "PATNA,GAYA")
if (!empty($district) && strtolower($district) !== 'all') {
    $distList = array_filter(array_map('trim', explode(',', $district)));
    if (!empty($distList)) {
        $distPlaceholders = [];
        foreach ($distList as $i => $d) {
            $key = ":dist_{$i}";
            $distPlaceholders[] = $key;
            $params[$key] = strtoupper($d);
        }
        $where[] = "UPPER(district) IN (" . implode(',', $distPlaceholders) . ")";
    }
}

// State filter (defaults to Bihar if requested, or specific state)
if (!empty($state) && strtolower($state) !== 'all') {
    $where[] = "UPPER(state) = :state";
    $params[':state'] = strtoupper($state);
}

// Tier filter (red, yellow, green)
if (!empty($tier) && strtolower($tier) !== 'all') {
    $where[] = "age_category = :tier";
    $params[':tier'] = strtolower($tier);
}

// Universal Search
if (!empty($search)) {
    $where[] = "(district LIKE :search OR stroke_time LIKE :search OR source LIKE :search OR CAST(id AS TEXT) = :search_exact)";
    $params[':search'] = "%{$search}%";
    $params[':search_exact'] = $search;
}

$whereClause = !empty($where) ? "WHERE " . implode(" AND ", $where) : "";

// Handle CSV Export
if ($export || $format === 'csv') {
    ob_end_clean();
    header('Content-Type: text/csv; charset=UTF-8');
    header('Content-Disposition: attachment; filename="lightning_records_' . date('Ymd_His') . '.csv"');
    
    $out = fopen('php://output', 'w');
    // UTF-8 BOM for Excel
    fprintf($out, chr(0xEF).chr(0xBB).chr(0xBF));
    fputcsv($out, ['ID', 'Stroke Time (IST)', 'District', 'State', 'Latitude', 'Longitude', 'Alert Tier', 'Source']);

    $exportSql = "SELECT id, stroke_time, district, state, latitude, longitude, age_category, source 
                  FROM lightning_strokes {$whereClause} 
                  ORDER BY stroke_time DESC LIMIT 10000";
    $stmt = $pdo_lightning->prepare($exportSql);
    $stmt->execute($params);
    while ($row = $stmt->fetch()) {
        fputcsv($out, [
            $row['id'],
            $row['stroke_time'],
            $row['district'],
            $row['state'],
            $row['latitude'],
            $row['longitude'],
            strtoupper($row['age_category']),
            $row['source']
        ]);
    }
    fclose($out);
    exit();
}

// Get Total Count
$countSql = "SELECT COUNT(*) as total FROM lightning_strokes {$whereClause}";
$stmtCount = $pdo_lightning->prepare($countSql);
$stmtCount->execute($params);
$totalRecords = intval($stmtCount->fetchColumn());

// Get Records
$recordsSql = "SELECT id, stroke_time, district, state, latitude, longitude, age_category, source, intensity_ka, created_at 
               FROM lightning_strokes {$whereClause} 
               ORDER BY stroke_time DESC 
               LIMIT :limit OFFSET :offset";

$stmt = $pdo_lightning->prepare($recordsSql);
foreach ($params as $k => $v) {
    $stmt->bindValue($k, $v);
}
$stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
$stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
$stmt->execute();
$records = $stmt->fetchAll();

ob_end_clean();
header('Content-Type: application/json; charset=UTF-8');
echo json_encode([
    "status"        => "success",
    "total"         => $totalRecords,
    "page"          => $page,
    "limit"         => $limit,
    "total_pages"   => ceil($totalRecords / $limit),
    "records"       => $records
]);
?>
