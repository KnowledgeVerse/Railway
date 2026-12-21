<?php
// api/save_login_history.php
error_reporting(0);
ini_set('display_errors', 0);

if (isset($_SERVER['HTTP_ORIGIN'])) {
    header("Access-Control-Allow-Origin: " . $_SERVER['HTTP_ORIGIN']);
    header("Access-Control-Allow-Credentials: true");
} else {
    header("Access-Control-Allow-Origin: *");
}
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

require 'db_config.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed"]);
    exit();
}

$data = json_decode(file_get_contents('php://input'), true);

if (!$data) {
    http_response_code(400);
    echo json_encode(["error" => "Invalid JSON data"]);
    exit();
}

try {
    // Create table if not exists
    $pdo->exec("CREATE TABLE IF NOT EXISTS login_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        role TEXT,
        timestamp TEXT,
        location TEXT,
        ip TEXT,
        isp TEXT
    )");

    $stmt = $pdo->prepare("INSERT INTO login_history (name, role, timestamp, location, ip, isp) VALUES (?, ?, ?, ?, ?, ?)");
    $stmt->execute([
        $data['name'] ?? 'Unknown',
        $data['role'] ?? 'guest',
        $data['timestamp'] ?? date('Y-m-d H:i:s'),
        $data['location'] ?? 'Unknown',
        $data['ip'] ?? 'Unknown',
        $data['isp'] ?? 'Unknown'
    ]);

    echo json_encode(["success" => true, "id" => $pdo->lastInsertId()]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["error" => "Database error: " . $e->getMessage()]);
}
?>
