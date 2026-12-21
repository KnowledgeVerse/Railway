<?php
ob_start();
error_reporting(0);
ini_set('display_errors', 0);

if (isset($_SERVER['HTTP_ORIGIN'])) {
    header("Access-Control-Allow-Origin: " . $_SERVER['HTTP_ORIGIN']);
    header("Access-Control-Allow-Credentials: true");
} else {
    header("Access-Control-Allow-Origin: *");
}
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

if (session_status() === PHP_SESSION_NONE) {
    @session_start();
}

if (empty($_SESSION['logged_in']) || $_SESSION['logged_in'] !== true) {
    $isLocal = false;
    $hn = $_SERVER['HTTP_HOST'] ?? '';
    if (!$hn || $hn === 'localhost' || $hn === '127.0.0.1' || strpos($hn, '192.168.') === 0 || strpos($hn, '10.') === 0 || strpos($hn, '127.') === 0) {
        $isLocal = true;
    }
    if (!$isLocal) {
        http_response_code(401);
        echo json_encode(["message" => "Unauthorized access. Please login first."]);
        exit();
    }
}

$db_file = __DIR__ . '/../database/warnings.sqlite';
try {
    $pdo = new PDO("sqlite:" . $db_file);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    
    $tableExists = false;
    try {
        $result = $pdo->query("SELECT 1 FROM audit_logs LIMIT 1");
        $tableExists = true;
    } catch (Exception $e) {
        $sqlAudit = "CREATE TABLE IF NOT EXISTS audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            admin_user TEXT,
            action_type TEXT,
            target_record_id INTEGER,
            details TEXT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )";
        $pdo->exec($sqlAudit);
        $tableExists = true;
    }

    if ($tableExists) {
        $stmt = $pdo->query("SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 500");
        $logs = $stmt->fetchAll(PDO::FETCH_ASSOC);
        ob_end_clean();
        echo json_encode($logs);
    } else {
        ob_end_clean();
        echo json_encode([]);
    }
} catch (PDOException $e) {
    http_response_code(503);
    ob_end_clean();
    echo json_encode(["message" => "DB query failed: " . $e->getMessage()]);
}
?>
