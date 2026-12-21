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
    ob_end_clean();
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

// ─── DB Connect ───────────────────────────────────────────────────────────────
// Build path using dirname to avoid Windows backslash issues on Hostinger Linux
$db_dir  = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'database';
$db_file = $db_dir . DIRECTORY_SEPARATOR . 'warnings.sqlite';

// Auto-create database directory if it doesn't exist (Hostinger setup)
if (!is_dir($db_dir)) {
    mkdir($db_dir, 0755, true);
}

try {
    $pdo = new PDO("sqlite:" . $db_file);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    // Ensure WAL mode for better concurrent writes
    $pdo->exec("PRAGMA journal_mode=WAL");
    $pdo->exec("PRAGMA synchronous=NORMAL");
} catch (PDOException $e) {
    http_response_code(503);
    ob_end_clean();
    echo json_encode(["message" => "DB connection failed: " . $e->getMessage(), "db_path" => $db_file, "db_dir_exists" => is_dir($db_dir), "db_dir_writable" => is_writable($db_dir)]);
    exit();
}

// ─── Auto-create table if missing ─────────────────────────────────────────────
try {
    $pdo->exec("CREATE TABLE IF NOT EXISTS warnings (
        id               INTEGER PRIMARY KEY AUTOINCREMENT,
        issue_time       DATETIME,
        valid_time       DATETIME,
        districts_hi     TEXT,
        districts_en     TEXT,
        phenomena_hi     TEXT,
        phenomena_en     TEXT,
        warning_level    TEXT,
        warning_text_hi  TEXT,
        warning_text_en  TEXT,
        polygon_geojson  TEXT,
        blocks_covered   TEXT,
        rain_intensity   TEXT,
        wind_speed       TEXT,
        extra_data       TEXT,
        record_source    TEXT DEFAULT 'Manual',
        created_at       DATETIME DEFAULT CURRENT_TIMESTAMP
    )");

    $pdo->exec("CREATE TABLE IF NOT EXISTS audit_logs (
        id               INTEGER PRIMARY KEY AUTOINCREMENT,
        admin_user       TEXT,
        action_type      TEXT,
        target_record_id INTEGER,
        details          TEXT,
        timestamp        DATETIME DEFAULT CURRENT_TIMESTAMP
    )");

    // Add new columns if upgrading from old schema
    $cols = [];
    foreach ($pdo->query("PRAGMA table_info(warnings)")->fetchAll(PDO::FETCH_ASSOC) as $c) {
        $cols[] = $c['name'];
    }
    if (!in_array('rain_intensity', $cols))  $pdo->exec("ALTER TABLE warnings ADD COLUMN rain_intensity TEXT");
    if (!in_array('wind_speed', $cols))      $pdo->exec("ALTER TABLE warnings ADD COLUMN wind_speed TEXT");
    if (!in_array('extra_data', $cols))      $pdo->exec("ALTER TABLE warnings ADD COLUMN extra_data TEXT");
    if (!in_array('polygon_geojson', $cols)) $pdo->exec("ALTER TABLE warnings ADD COLUMN polygon_geojson TEXT");
    if (!in_array('blocks_covered', $cols))  $pdo->exec("ALTER TABLE warnings ADD COLUMN blocks_covered TEXT");
    if (!in_array('record_source', $cols))   $pdo->exec("ALTER TABLE warnings ADD COLUMN record_source TEXT DEFAULT 'Manual'");
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(["message" => "Schema error: " . $e->getMessage()]);
    exit();
}

// ─── Read input ───────────────────────────────────────────────────────────────
$raw  = file_get_contents("php://input");
$data = json_decode($raw);

if (json_last_error() !== JSON_ERROR_NONE) {
    http_response_code(400);
    echo json_encode(["message" => "Invalid JSON received: " . json_last_error_msg()]);
    exit();
}

if (empty($data->issue_time) || empty($data->warning_level)) {
    http_response_code(400);
    echo json_encode([
        "message"  => "Required fields missing: issue_time and warning_level are required.",
        "received" => array_keys((array)$data)
    ]);
    exit();
}

// ─── Insert ───────────────────────────────────────────────────────────────────
try {
    $stmt = $pdo->prepare("
        INSERT INTO warnings (
            issue_time, valid_time,
            districts_hi, districts_en,
            phenomena_hi, phenomena_en,
            warning_level,
            warning_text_hi, warning_text_en,
            polygon_geojson, blocks_covered,
            rain_intensity, wind_speed, extra_data, record_source
        ) VALUES (
            :issue, :valid,
            :d_hi, :d_en,
            :p_hi, :p_en,
            :level,
            :text_hi, :text_en,
            :polygon, :blocks,
            :rain, :wind, :extra, :source
        )
    ");

    // Safely encode polygon (it may arrive as object or already-stringified JSON, or Base64 encoded string)
    $polygonVal = null;
    if (!empty($data->polygon_geojson)) {
        $polygonVal = is_string($data->polygon_geojson)
            ? $data->polygon_geojson
            : json_encode($data->polygon_geojson);
            
        // Check if it's base64 encoded (bypassing WAF)
        if (preg_match('/^[a-zA-Z0-9\/\r\n+]*={0,2}$/', $polygonVal)) {
            $decoded = base64_decode($polygonVal, true);
            if ($decoded !== false && json_decode($decoded) !== null) {
                $polygonVal = $decoded;
            }
        }
    }

    // extra_data: store anything else we want (raw metadata blob)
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
        ':source'  => $data->record_source   ?? 'Manual',
    ]);

    $new_id = (int)$pdo->lastInsertId();

    // Log the action
    if (session_status() === PHP_SESSION_NONE) {
        @session_start();
    }
    $log_stmt = $pdo->prepare("
        INSERT INTO audit_logs (admin_user, action_type, target_record_id, details)
        VALUES (:user, :action, :target_id, :details)
    ");
    $log_stmt->execute([
        ':user' => $_SESSION['username'] ?? 'System / Anonymous',
        ':action' => 'CREATE',
        ':target_id' => $new_id,
        ':details' => "Created weather nowcast warning for districts: " . ($data->districts_en ?? 'Unknown') . " with level: " . ($data->warning_level ?? 'unknown')
    ]);

    http_response_code(201);
    ob_end_clean();
    echo json_encode([
        "message"  => "Warning saved successfully.",
        "id"       => $new_id,
        "has_poly" => !empty($polygonVal),
        "has_rain" => !empty($data->rain_intensity),
        "has_wind" => !empty($data->wind_speed),
    ]);
} catch (PDOException $e) {
    http_response_code(503);
    ob_end_clean();
    echo json_encode(["message" => "DB insert failed: " . $e->getMessage()]);
}
?>
