<?php
ob_start();
error_reporting(0);
ini_set('display_errors', 0);

if (session_status() === PHP_SESSION_NONE) {
    @session_start();
    session_write_close(); // Prevent session locking for concurrent requests
}

if (isset($_SERVER['HTTP_ORIGIN'])) {
    header("Access-Control-Allow-Origin: " . $_SERVER['HTTP_ORIGIN']);
    header("Access-Control-Allow-Credentials: true");
} else {
    header("Access-Control-Allow-Origin: *");
}
header("Content-Type: application/json; charset=UTF-8");

require 'db_config.php';

try {
    // Overall totals
    $total    = $pdo->query("SELECT COUNT(*) FROM warnings")->fetchColumn();
    $yellow   = $pdo->query("SELECT COUNT(*) FROM warnings WHERE LOWER(warning_level)='yellow'")->fetchColumn();
    $orange   = $pdo->query("SELECT COUNT(*) FROM warnings WHERE LOWER(warning_level)='orange'")->fetchColumn();
    $red      = $pdo->query("SELECT COUNT(*) FROM warnings WHERE LOWER(warning_level)='red'")->fetchColumn();
    $poly     = $pdo->query("SELECT COUNT(*) FROM warnings WHERE polygon_geojson IS NOT NULL AND polygon_geojson != 'null' AND polygon_geojson != ''")->fetchColumn();

    // Time-based stats
    $count_today = $pdo->query("SELECT COUNT(*) FROM warnings WHERE DATE(issue_time) = date('now', 'localtime')")->fetchColumn();
    $count_week  = $pdo->query("SELECT COUNT(*) FROM warnings WHERE issue_time >= date('now', '-7 days')")->fetchColumn();
    $count_month = $pdo->query("SELECT COUNT(*) FROM warnings WHERE issue_time >= date('now', '-30 days')")->fetchColumn();
    $count_season= $pdo->query("SELECT COUNT(*) FROM warnings WHERE issue_time >= date('now', '-90 days')")->fetchColumn();

    // Last 30 days trend (daily counts)
    $trendStmt = $pdo->query("
        SELECT DATE(issue_time) as day, COUNT(*) as cnt
        FROM warnings
        WHERE issue_time >= date('now','-30 days')
        GROUP BY DATE(issue_time)
        ORDER BY day ASC
    ");
    $trend = $trendStmt ? $trendStmt->fetchAll(PDO::FETCH_ASSOC) : [];

    // Fallback: If no records in last 30 calendar days from today, get last 30 days up to the latest warning in DB
    if (empty($trend)) {
        $trendStmt = $pdo->query("
            SELECT DATE(issue_time) as day, COUNT(*) as cnt
            FROM warnings
            WHERE issue_time >= (
                SELECT date(MAX(issue_time), '-30 days') FROM warnings WHERE issue_time IS NOT NULL AND issue_time != ''
            )
            GROUP BY DATE(issue_time)
            ORDER BY day ASC
        ");
        $trend = $trendStmt ? $trendStmt->fetchAll(PDO::FETCH_ASSOC) : [];
    }

    // Secondary fallback: if still empty, get the last 30 recorded distinct days
    if (empty($trend)) {
        $trendStmt = $pdo->query("
            SELECT DATE(issue_time) as day, COUNT(*) as cnt
            FROM warnings
            WHERE issue_time IS NOT NULL AND issue_time != ''
            GROUP BY DATE(issue_time)
            ORDER BY day DESC
            LIMIT 30
        ");
        $trend = $trendStmt ? array_reverse($trendStmt->fetchAll(PDO::FETCH_ASSOC)) : [];
    }

    // Parse district names from comma-separated field and tally individually
    $distTally = [];
    $allRows = $pdo->query("SELECT COALESCE(districts_en, districts_hi, '') FROM warnings")->fetchAll(PDO::FETCH_COLUMN);
    foreach ($allRows as $row) {
        $parts = array_map('trim', explode(',', $row));
        foreach ($parts as $p) {
            if ($p === '') continue;
            $p = strtoupper($p); // Ensure case-insensitivity
            $distTally[$p] = ($distTally[$p] ?? 0) + 1;
        }
    }
    arsort($distTally);
    // Remove the limit of 10 so ALL districts with warnings show up in the chart
    $topDistricts = $distTally; 
    $distChart = [];
    foreach ($topDistricts as $name => $cnt) {
        $distChart[] = ['district' => $name, 'count' => $cnt];
    }

    // Top phenomena
    $phenTally = [];
    $phenRows = $pdo->query("SELECT phenomena_en FROM warnings")->fetchAll(PDO::FETCH_COLUMN);
    foreach ($phenRows as $row) {
        $parts = array_map('trim', explode(',', $row));
        foreach ($parts as $p) {
            if ($p === '') continue;
            $phenTally[$p] = ($phenTally[$p] ?? 0) + 1;
        }
    }
    arsort($phenTally);
    $topPhenom = array_slice($phenTally, 0, 8, true);
    $phenChart = [];
    foreach ($topPhenom as $name => $cnt) {
        $phenChart[] = ['phenomena' => $name, 'count' => $cnt];
    }

    // FTO Office summaries (PATNA=26, GAYA=12, BHAGALPUR=7, PURNEA=27, WEST CHAMPARAN=38)
    $ftoOffices = ['PATNA', 'GAYA', 'BHAGALPUR', 'PURNEA', 'WEST CHAMPARAN'];
    $ftoStats   = [];
    foreach ($ftoOffices as $fto) {
        $stmt = $pdo->prepare("SELECT COUNT(*) FROM warnings WHERE districts_en LIKE :d");
        $stmt->execute([':d' => "%$fto%"]);
        $ftoStats[] = ['office' => $fto, 'count' => (int)$stmt->fetchColumn()];
    }

    // Most recent warning
    $lastRow = $pdo->query("SELECT * FROM warnings ORDER BY issue_time DESC LIMIT 1")->fetch(PDO::FETCH_ASSOC);

    ob_end_clean();
    echo json_encode([
        'total'          => (int)$total,
        'yellow'         => (int)$yellow,
        'orange'         => (int)$orange,
        'red'            => (int)$red,
        'poly'           => (int)$poly,
        'today'          => (int)$count_today,
        'week'           => (int)$count_week,
        'month'          => (int)$count_month,
        'season'         => (int)$count_season,
        'trend'          => $trend,
        'top_districts'  => $distChart,
        'top_phenomena'  => $phenChart,
        'fto_stats'      => $ftoStats,
        'last_warning'   => $lastRow ?: null,
    ]);
} catch (PDOException $e) {
    ob_end_clean();
    http_response_code(500);
    echo json_encode(['message' => 'Stats error: ' . $e->getMessage()]);
}
?>
