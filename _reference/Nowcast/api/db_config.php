<?php
// db_config.php
// Using SQLite — database path auto-created if missing (Hostinger compatible)
$db_dir  = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'database';
$db_file = $db_dir . DIRECTORY_SEPARATOR . 'warnings.sqlite';

// Auto-create database directory if missing
if (!is_dir($db_dir)) {
    mkdir($db_dir, 0755, true);
}

try {
    $pdo = new PDO("sqlite:" . $db_file);
    // Set errormode to exceptions
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    // Set SQLite journal mode for better concurrency on shared hosting
    $pdo->exec("PRAGMA journal_mode=WAL");
    $pdo->exec("PRAGMA synchronous=NORMAL");
    $pdo->exec("PRAGMA busy_timeout=5000"); // Wait up to 5 seconds if DB is locked
} catch (PDOException $e) {
    // Return JSON error instead of HTML (which breaks frontend JSON parsing)
    header("Content-Type: application/json; charset=UTF-8");
    http_response_code(500);
    echo json_encode(["message" => "Database connection failed: " . $e->getMessage()]);
    exit();
}
?>
