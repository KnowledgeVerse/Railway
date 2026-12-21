<?php
// get_lightning_stats.php — Summary metrics & chart analytics for Lightning Dashboard
ob_start();
error_reporting(0);
ini_set('display_errors', '0');

header('Content-Type: application/json; charset=UTF-8');
header('Access-Control-Allow-Origin: *');

require_once __DIR__ . '/db_config_lightning.php';

$dateFrom = trim($_GET['date_from'] ?? '');
$dateTo   = trim($_GET['date_to'] ?? '');
$state    = trim($_GET['state'] ?? 'Bihar');
$district = trim($_GET['district'] ?? '');

$where = [];
$params = [];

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
if (!empty($state) && strtolower($state) !== 'all') {
    $where[] = "UPPER(state) = :state";
    $params[':state'] = strtoupper($state);
}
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

$whereClause = !empty($where) ? "WHERE " . implode(" AND ", $where) : "";

// 1. Total counts & tier breakdown
$tierSql = "SELECT 
    COUNT(*) as total,
    SUM(CASE WHEN age_category = 'red' THEN 1 ELSE 0 END) as red_count,
    SUM(CASE WHEN age_category = 'yellow' THEN 1 ELSE 0 END) as yellow_count,
    SUM(CASE WHEN age_category = 'green' THEN 1 ELSE 0 END) as green_count,
    SUM(CASE WHEN age_category = 'archived' THEN 1 ELSE 0 END) as archived_count
    FROM lightning_strokes {$whereClause}";

$stmt = $pdo_lightning->prepare($tierSql);
$stmt->execute($params);
$totals = $stmt->fetch();

$totalStrikes   = intval($totals['total'] ?? 0);
$redStrikes     = intval($totals['red_count'] ?? 0);
$yellowStrikes  = intval($totals['yellow_count'] ?? 0);
$greenStrikes   = intval($totals['green_count'] ?? 0);
$archivedStrikes= intval($totals['archived_count'] ?? 0);

// 2. Most Impacted District
$topDistSql = "SELECT district, COUNT(*) as cnt 
               FROM lightning_strokes {$whereClause} " . 
               ($whereClause ? "AND" : "WHERE") . " district NOT IN ('Outside Region', 'India Region', 'Bihar Border Region', 'Unknown') 
               GROUP BY district 
               ORDER BY cnt DESC LIMIT 1";
$stmt = $pdo_lightning->prepare($topDistSql);
$stmt->execute($params);
$topDistRow = $stmt->fetch();
$topDistrict = $topDistRow ? ['district' => $topDistRow['district'], 'count' => intval($topDistRow['cnt'])] : ['district' => 'None', 'count' => 0];

// 3. Last Strike Time & Location
$lastSql = "SELECT stroke_time, district, latitude, longitude 
            FROM lightning_strokes {$whereClause} 
            ORDER BY stroke_time DESC LIMIT 1";
$stmt = $pdo_lightning->prepare($lastSql);
$stmt->execute($params);
$lastStrike = $stmt->fetch() ?: null;

// 4. District-wise breakdown (Top 20)
$distBreakdownSql = "SELECT district, COUNT(*) as count 
                     FROM lightning_strokes {$whereClause} " .
                     ($whereClause ? "AND" : "WHERE") . " district NOT IN ('Outside Region', 'India Region', 'Bihar Border Region', 'Unknown') 
                     GROUP BY district 
                     ORDER BY count DESC LIMIT 25";
$stmt = $pdo_lightning->prepare($distBreakdownSql);
$stmt->execute($params);
$districtDistribution = $stmt->fetchAll();

// 5. Hourly Distribution (24-hour Diurnal Profile)
$hourlySql = "SELECT strftime('%H:00', stroke_time) as hour_slot, COUNT(*) as count 
              FROM lightning_strokes {$whereClause} 
              GROUP BY hour_slot 
              ORDER BY hour_slot ASC";
$stmt = $pdo_lightning->prepare($hourlySql);
$stmt->execute($params);
$hourlyDistribution = $stmt->fetchAll();

ob_end_clean();
echo json_encode([
    "status" => "success",
    "summary" => [
        "total"          => $totalStrikes,
        "red_tier"       => $redStrikes,
        "yellow_tier"    => $yellowStrikes,
        "green_tier"     => $greenStrikes,
        "archived_tier"  => $archivedStrikes,
        "top_district"   => $topDistrict,
        "last_strike"    => $lastStrike
    ],
    "district_chart" => $districtDistribution,
    "hourly_chart"   => $hourlyDistribution,
    "tier_chart"     => [
        "red"      => $redStrikes,
        "yellow"   => $yellowStrikes,
        "green"    => $greenStrikes,
        "archived" => $archivedStrikes
    ]
], JSON_PRETTY_PRINT);
?>
