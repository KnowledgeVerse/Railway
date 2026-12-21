<?php
// db_config_lightning.php — SQLite connection for Lightning Database
$db_dir  = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'database';
$db_file = $db_dir . DIRECTORY_SEPARATOR . 'lightning.sqlite';

// Auto-create database directory if missing
if (!is_dir($db_dir)) {
    @mkdir($db_dir, 0755, true);
}

try {
    $pdo_lightning = new PDO("sqlite:" . $db_file);
    $pdo_lightning->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo_lightning->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo_lightning->exec("PRAGMA journal_mode=WAL");
    $pdo_lightning->exec("PRAGMA synchronous=NORMAL");
    $pdo_lightning->exec("PRAGMA busy_timeout=5000");
} catch (PDOException $e) {
    header("Content-Type: application/json; charset=UTF-8");
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => "Lightning Database connection failed: " . $e->getMessage()]);
    exit();
}
?>
