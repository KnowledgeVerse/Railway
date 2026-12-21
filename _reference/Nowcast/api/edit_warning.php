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

if (json_last_error() !== JSON_ERROR_NONE) {
    http_response_code(400);
    echo json_encode(["message" => "Invalid JSON received: " . json_last_error_msg()]);
    exit();
}

if (empty($data->id) || empty($data->issue_time) || empty($data->warning_level)) {
    http_response_code(400);
    echo json_encode(["message" => "Required fields missing: id, issue_time, and warning_level are required."]);
    exit();
}

try {
    $stmt = $pdo->prepare("
        UPDATE warnings SET
            issue_time = :issue,
            valid_time = :valid,
            districts_hi = :d_hi,
            districts_en = :d_en,
            phenomena_hi = :p_hi,
            phenomena_en = :p_en,
            warning_level = :level,
            warning_text_hi = :text_hi,
            warning_text_en = :text_en,
            polygon_geojson = :polygon,
            blocks_covered = :blocks,
            rain_intensity = :rain,
            wind_speed = :wind,
            extra_data = :extra
        WHERE id = :id
    ");

    $polygonVal = null;
    if (!empty($data->polygon_geojson)) {
        $polygonVal = is_string($data->polygon_geojson)
            ? $data->polygon_geojson
            : json_encode($data->polygon_geojson);
    }

    $extraVal = isset($data->extra_data)
        ? (is_string($data->extra_data) ? $data->extra_data : json_encode($data->extra_data))
        : null;

    $stmt->execute([
        ':issue'   => $data->issue_time,
        ':valid'   => $data->valid_time   ?? null,
        ':d_hi'    => $data->districts_hi ?? '',
        ':d_en'    => $data->districts_en ?? '',
        ':p_hi'    => $data->phenomena_hi ?? '',
        ':p_en'    => $data->phenomena_en ?? '',
        ':level'   => $data->warning_level,
        ':text_hi' => $data->warning_text_hi ?? '',
        ':text_en' => $data->warning_text_en ?? '',
        ':polygon' => $polygonVal,
        ':blocks'  => $data->blocks_covered  ?? null,
        ':rain'    => $data->rain_intensity  ?? null,
        ':wind'    => $data->wind_speed      ?? null,
        ':extra'   => $extraVal,
        ':id'      => $data->id
    ]);

    // Log the action
    $log_stmt = $pdo->prepare("
        INSERT INTO audit_logs (admin_user, action_type, target_record_id, details)
        VALUES (:user, :action, :target_id, :details)
    ");
    $log_stmt->execute([
        ':user' => $_SESSION['username'] ?? 'System / Anonymous',
        ':action' => 'UPDATE',
        ':target_id' => $data->id,
        ':details' => "Updated warning record. Districts: " . ($data->districts_en ?? 'Unknown') . ", Level: " . ($data->warning_level ?? 'unknown') . ", Phenomena: " . ($data->phenomena_en ?? 'unknown')
    ]);

    ob_end_clean();
    echo json_encode(["message" => "Warning updated successfully."]);
} catch (PDOException $e) {
    http_response_code(503);
    ob_end_clean();
    echo json_encode(["message" => "DB update failed: " . $e->getMessage()]);
}
?>
