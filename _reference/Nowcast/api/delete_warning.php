<?php
ob_start();
error_reporting(0);
ini_set('display_errors', 0);

// Handle CORS preflight
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    if (isset($_SERVER['HTTP_ORIGIN'])) {
        header("Access-Control-Allow-Origin: " . $_SERVER['HTTP_ORIGIN']);
        header("Access-Control-Allow-Credentials: true");
    } else {
        header("Access-Control-Allow-Origin: *");
    }
    header("Access-Control-Allow-Methods: POST, OPTIONS");
    header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
    http_response_code(200);
    exit();
}

if (isset($_SERVER['HTTP_ORIGIN'])) {
    header("Access-Control-Allow-Origin: " . $_SERVER['HTTP_ORIGIN']);
    header("Access-Control-Allow-Credentials: true");
} else {
    header("Access-Control-Allow-Origin: *");
}
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

if (session_status() === PHP_SESSION_NONE) {
    @session_start();
}

if (empty($_SESSION['logged_in']) || $_SESSION['logged_in'] !== true) {
    http_response_code(401);
    echo json_encode(["message" => "Unauthorized access. Please login first."]);
    exit();
}

$db_file = __DIR__ . '/../database/warnings.sqlite';
try {
    $pdo = new PDO("sqlite:" . $db_file);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    
    // Auto-create audit_logs if missing
    $pdo->exec("CREATE TABLE IF NOT EXISTS audit_logs (
        id               INTEGER PRIMARY KEY AUTOINCREMENT,
        admin_user       TEXT,
        action_type      TEXT,
        target_record_id INTEGER,
        details          TEXT,
        timestamp        DATETIME DEFAULT CURRENT_TIMESTAMP
    )");
} catch (PDOException $e) {
    http_response_code(503);
    echo json_encode(["message" => "DB connection failed: " . $e->getMessage()]);
    exit();
}

$raw  = file_get_contents("php://input");
$data = json_decode($raw);

if (empty($data->id)) {
    http_response_code(400);
    echo json_encode(["message" => "Required field missing: id is required."]);
    exit();
}

try {
    // Fetch details before deleting for audit log
    $fetchStmt = $pdo->prepare("SELECT districts_en, warning_level, phenomena_en FROM warnings WHERE id = :id");
    $fetchStmt->execute([':id' => $data->id]);
    $warning = $fetchStmt->fetch(PDO::FETCH_ASSOC);
    $details = "Deleted warning record. ";
    if ($warning) {
        $details .= "Districts: " . $warning['districts_en'] . ", Level: " . $warning['warning_level'] . ", Phenomena: " . $warning['phenomena_en'];
    }

    $stmt = $pdo->prepare("DELETE FROM warnings WHERE id = :id");
    $stmt->execute([':id' => $data->id]);

    // Log the action
    $log_stmt = $pdo->prepare("
        INSERT INTO audit_logs (admin_user, action_type, target_record_id, details)
        VALUES (:user, :action, :target_id, :details)
    ");
    $log_stmt->execute([
        ':user' => $_SESSION['username'] ?? 'System / Anonymous',
        ':action' => 'DELETE',
        ':target_id' => $data->id,
        ':details' => $details
    ]);

    ob_end_clean();
    echo json_encode(["message" => "Warning deleted successfully."]);
} catch (PDOException $e) {
    http_response_code(503);
    ob_end_clean();
    echo json_encode(["message" => "DB delete failed: " . $e->getMessage()]);
}
?>
