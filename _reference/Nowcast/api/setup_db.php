<?php
require 'db_config.php';

$messages = [];
$errors = [];

try {
    // 1. Create main warnings table (if not exists)
    $sql = "CREATE TABLE IF NOT EXISTS warnings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        issue_time DATETIME,
        valid_time DATETIME,
        districts_hi TEXT,
        districts_en TEXT,
        phenomena_hi TEXT,
        phenomena_en TEXT,
        warning_level TEXT,
        warning_text_hi TEXT,
        warning_text_en TEXT,
        polygon_geojson TEXT,
        blocks_covered TEXT,
        rain_intensity TEXT,
        wind_speed TEXT,
        extra_data TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )";
    $pdo->exec($sql);
    $messages[] = "✅ Main 'warnings' table ready.";

    // 1.2 Create audit_logs table (if not exists)
    $sqlAudit = "CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        admin_user TEXT,
        action_type TEXT,
        target_record_id INTEGER,
        details TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    )";
    $pdo->exec($sqlAudit);
    $messages[] = "✅ Audit logs table ready.";

    // 2. Safely add new columns if they don't exist (for users upgrading)
    $existingColumns = [];
    try {
        $colResult = $pdo->query("PRAGMA table_info(warnings)");
        if ($colResult) {
            foreach ($colResult->fetchAll(PDO::FETCH_ASSOC) as $col) {
                $existingColumns[] = $col['name'];
            }
        }
    } catch (Exception $e) {
        // MySQL fallback
        try {
            $colResult = $pdo->query("SHOW COLUMNS FROM warnings");
            if ($colResult) {
                foreach ($colResult->fetchAll(PDO::FETCH_ASSOC) as $col) {
                    $existingColumns[] = $col['Field'];
                }
            }
        } catch (Exception $e2) { /* ignore */ }
    }

    if (!in_array('polygon_geojson', $existingColumns)) {
        $pdo->exec("ALTER TABLE warnings ADD COLUMN polygon_geojson TEXT");
        $messages[] = "✅ Added 'polygon_geojson' column (stores drawn map polygon).";
    } else {
        $messages[] = "ℹ️ Column 'polygon_geojson' already exists.";
    }

    if (!in_array('blocks_covered', $existingColumns)) {
        $pdo->exec("ALTER TABLE warnings ADD COLUMN blocks_covered TEXT");
        $messages[] = "✅ Added 'blocks_covered' column (stores blocks/prakhands covered).";
    } else {
        $messages[] = "ℹ️ Column 'blocks_covered' already exists.";
    }

    if (!in_array('rain_intensity', $existingColumns)) {
        $pdo->exec("ALTER TABLE warnings ADD COLUMN rain_intensity TEXT");
        $messages[] = "✅ Added 'rain_intensity' column (stores rain intensity value).";
    } else {
        $messages[] = "ℹ️ Column 'rain_intensity' already exists.";
    }

    if (!in_array('wind_speed', $existingColumns)) {
        $pdo->exec("ALTER TABLE warnings ADD COLUMN wind_speed TEXT");
        $messages[] = "✅ Added 'wind_speed' column (stores wind speed value).";
    } else {
        $messages[] = "ℹ️ Column 'wind_speed' already exists.";
    }

    if (!in_array('extra_data', $existingColumns)) {
        $pdo->exec("ALTER TABLE warnings ADD COLUMN extra_data TEXT");
        $messages[] = "✅ Added 'extra_data' column (stores extra state JSON).";
    } else {
        $messages[] = "ℹ️ Column 'extra_data' already exists.";
    }

    $dbPath = "";
    try { $dbPath = realpath(__DIR__ . '/../database/warnings.sqlite'); } catch(Exception $e) { $dbPath = "Database on server"; }

} catch (PDOException $e) {
    $errors[] = "❌ Error: " . $e->getMessage();
}

// HTML Output
echo "<!DOCTYPE html><html lang='hi'><head><meta charset='UTF-8'><title>DB Setup</title>";
echo "<style>
    body { font-family: Arial, sans-serif; background: #f0f4f8; display: flex; justify-content: center; padding: 40px; }
    .card { background: #fff; border-radius: 12px; padding: 30px; max-width: 600px; width: 100%; box-shadow: 0 4px 20px rgba(0,0,0,0.1); }
    h2 { color: #2c3e50; border-bottom: 2px solid #667eea; padding-bottom: 10px; }
    .msg { padding: 10px; margin: 8px 0; border-radius: 6px; background: #e8f5e9; color: #2e7d32; font-size: 14px; }
    .err { background: #ffebee; color: #c62828; }
    .db-path { font-size: 12px; color: #666; background: #f5f5f5; padding: 8px; border-radius: 4px; word-break: break-all; margin-top: 15px; }
    .btn { display: inline-block; margin-top: 20px; padding: 12px 24px; background: #667eea; color: white; text-decoration: none; border-radius: 8px; font-weight: bold; margin-right: 10px; }
    .btn-green { background: #27ae60; }
</style></head><body><div class='card'>";
echo "<h2>🗄️ Database Setup / अपग्रेड</h2>";
foreach ($messages as $m) echo "<div class='msg'>$m</div>";
foreach ($errors as $e) echo "<div class='msg err'>$e</div>";
if ($dbPath) echo "<div class='db-path'>📁 DB File: $dbPath</div>";
echo "<br><a href='../index.html' class='btn'>🗺️ Map पर वापस जाएँ</a>";
echo "<a href='../warning_records.html' class='btn btn-green'>📋 Warning Records</a>";
echo "</div></body></html>";
?>
