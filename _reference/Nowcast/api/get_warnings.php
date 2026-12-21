<?php
// Prevent any stray output from corrupting JSON
ob_start();
error_reporting(0);
ini_set('display_errors', 0);

if (session_status() === PHP_SESSION_NONE) {
    @session_start();
    session_write_close(); // Prevent session locking for concurrent requests
}

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    if (isset($_SERVER['HTTP_ORIGIN'])) {
        header("Access-Control-Allow-Origin: " . $_SERVER['HTTP_ORIGIN']);
        header("Access-Control-Allow-Credentials: true");
    }
    header("Access-Control-Allow-Methods: GET, OPTIONS");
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
header("Content-Type: application/json; charset=UTF-8");

require 'db_config.php';

// Parameters
$date_from  = isset($_GET['date_from'])  ? trim($_GET['date_from'])  : '';
$date_to    = isset($_GET['date_to'])    ? trim($_GET['date_to'])    : '';
$date       = isset($_GET['date'])       ? trim($_GET['date'])       : '';   // legacy single date
$districts  = isset($_GET['districts'])  ? trim($_GET['districts'])  : '';   // comma-separated
$district   = isset($_GET['district'])   ? trim($_GET['district'])   : '';   // legacy single
$phenomena  = isset($_GET['phenomena'])  ? trim($_GET['phenomena'])  : '';
$level      = isset($_GET['level'])      ? trim($_GET['level'])      : '';
$q          = isset($_GET['q'])          ? trim($_GET['q'])          : '';   // universal search
$limit      = isset($_GET['limit'])      ? intval($_GET['limit'])    : 500;
$offset     = isset($_GET['offset'])     ? intval($_GET['offset'])   : 0;
$exclude_polygon = isset($_GET['exclude_polygon']) ? intval($_GET['exclude_polygon']) : 0;

$id         = isset($_GET['id'])         ? intval($_GET['id'])       : 0;

if ($exclude_polygon === 1) {
    // Dynamically select all columns except polygon_geojson and extra_data to save memory and avoid crashes on outdated schemas
    try {
        $columns = $pdo->query("SHOW COLUMNS FROM warnings")->fetchAll(PDO::FETCH_COLUMN);
        $selectCols = array_diff($columns, ['polygon_geojson', 'extra_data']);
        $selectColsStr = implode(", ", $selectCols);
        $sql = "SELECT $selectColsStr, CASE WHEN polygon_geojson IS NOT NULL AND polygon_geojson != '' AND polygon_geojson != 'null' THEN 1 ELSE 0 END AS has_polygon FROM warnings WHERE 1=1";
    } catch (Exception $e) {
        // Fallback if SHOW COLUMNS fails
        $sql = "SELECT id, issue_time, valid_time, districts_hi, districts_en, phenomena_hi, phenomena_en, warning_level, warning_text_hi, warning_text_en, blocks_covered, created_at, CASE WHEN polygon_geojson IS NOT NULL AND polygon_geojson != '' AND polygon_geojson != 'null' THEN 1 ELSE 0 END AS has_polygon FROM warnings WHERE 1=1";
    }
} else {
    $sql = "SELECT * FROM warnings WHERE 1=1";
}
$params = [];

if ($id > 0) {
    $sql .= " AND id = :id";
    $params[':id'] = $id;
}

// Date range filter
if ($date_from !== '' && $date_to !== '') {
    $sql .= " AND DATE(issue_time) >= :date_from AND DATE(issue_time) <= :date_to";
    $params[':date_from'] = $date_from;
    $params[':date_to']   = $date_to;
} elseif ($date_from !== '') {
    $sql .= " AND DATE(issue_time) >= :date_from";
    $params[':date_from'] = $date_from;
} elseif ($date_to !== '') {
    $sql .= " AND DATE(issue_time) <= :date_to";
    $params[':date_to'] = $date_to;
} elseif ($date !== '') {
    // Legacy single date support
    $sql .= " AND DATE(issue_time) = :date";
    $params[':date'] = $date;
}

// Multi-district filter (comma-separated list)
if ($districts !== '') {
    $distList = array_filter(array_map('trim', explode(',', $districts)));
    if (count($distList) > 0) {
        $distClauses = [];
        foreach ($distList as $idx => $d) {
            $key = ":dist_$idx";
            $distClauses[] = "(districts_en LIKE $key OR districts_hi LIKE $key)";
            $params[$key] = "%" . $d . "%";
        }
        $sql .= " AND (" . implode(" OR ", $distClauses) . ")";
    }
} elseif ($district !== '') {
    // Legacy single district support
    $sql .= " AND (districts_en LIKE :dist OR districts_hi LIKE :dist)";
    $params[':dist'] = "%$district%";
}

// Phenomena filter
if ($phenomena !== '') {
    $sql .= " AND (phenomena_en LIKE :phenom OR phenomena_hi LIKE :phenom)";
    $params[':phenom'] = "%$phenomena%";
}

// Warning level filter
if ($level !== '') {
    $sql .= " AND LOWER(warning_level) = :level";
    $params[':level'] = strtolower($level);
}

$q_mode     = isset($_GET['q_mode'])     ? strtoupper(trim($_GET['q_mode'])) : 'AND';
if ($q_mode !== 'OR') { $q_mode = 'AND'; }

// Universal search (searches across districts, phenomena, warning text, blocks)
if ($q !== '') {
    $words = array_filter(explode(' ', trim($q)));
    if (count($words) > 0) {
        if ($q_mode === 'OR') {
            // Smart OR logic categorization
            $knownDistricts = ['araria','arwal','aurangabad','banka','begusarai','bhagalpur','bhojpur','buxar','darbhanga','east champaran','gaya','gopalganj','jamui','jehanabad','kaimur','katihar','khagaria','kishanganj','lakhisarai','madhepura','madhubani','munger','muzaffarpur','nalanda','nawada','patna','purnia','rohtas','saharsa','samastipur','saran','sheikhpura','sheohar','sitamarhi','siwan','supaul','vaishali','west champaran','purvi champaran','paschimi champaran'];
            $knownLevels = ['red','orange','yellow','green','lal','laal','narangi','pila','peela','hara'];
            $knownPhenomena = ['rain','wind','thunderstorm','lightning','hailstorm','squall','barish','baarish','hawa','toofan','bijli','ola','vristi'];
            
            $catDists = []; $catLevels = []; $catPhenom = []; $catOthers = [];
            foreach ($words as $w) {
                $lw = strtolower($w);
                $foundD = false; foreach($knownDistricts as $d) { if (strpos($d, $lw) !== false || strpos($lw, $d) !== false) { $foundD = true; break; } }
                if ($foundD) { $catDists[] = $lw; continue; }
                
                $foundL = false; foreach($knownLevels as $l) { if (strpos($l, $lw) !== false || strpos($lw, $l) !== false) { $foundL = true; break; } }
                if ($foundL) { $catLevels[] = $lw; continue; }
                
                $foundP = false; foreach($knownPhenomena as $p) { if (strpos($p, $lw) !== false || strpos($lw, $p) !== false) { $foundP = true; break; } }
                if ($foundP) { $catPhenom[] = $lw; continue; }
                
                $catOthers[] = $lw;
            }
            
            $smart_clauses = [];
            $w_idx = 0;
            
            if (count($catDists) > 0) {
                $d_clauses = [];
                foreach ($catDists as $w) {
                    $w_idx++; $key = ":qw_$w_idx"; $params[$key] = "%$w%";
                    $d_clauses[] = "(districts_en LIKE $key OR districts_hi LIKE $key OR blocks_covered LIKE $key)";
                }
                $smart_clauses[] = "(" . implode(" OR ", $d_clauses) . ")";
            }
            if (count($catLevels) > 0) {
                $l_clauses = [];
                foreach ($catLevels as $w) {
                    $w_idx++; $key = ":qw_$w_idx"; $params[$key] = "%$w%";
                    $l_clauses[] = "(warning_level LIKE $key OR severity_level LIKE $key)";
                }
                $smart_clauses[] = "(" . implode(" OR ", $l_clauses) . ")";
            }
            if (count($catPhenom) > 0) {
                $p_clauses = [];
                foreach ($catPhenom as $w) {
                    $w_idx++; $key = ":qw_$w_idx"; $params[$key] = "%$w%";
                    $p_clauses[] = "(phenomena_en LIKE $key OR phenomena_hi LIKE $key)";
                }
                $smart_clauses[] = "(" . implode(" OR ", $p_clauses) . ")";
            }
            if (count($catOthers) > 0) {
                foreach ($catOthers as $w) {
                    $w_idx++; $key = ":qw_$w_idx"; $params[$key] = "%$w%";
                    $smart_clauses[] = "(
                        districts_en LIKE $key OR districts_hi LIKE $key OR
                        phenomena_en LIKE $key OR phenomena_hi LIKE $key OR
                        warning_text_en LIKE $key OR warning_text_hi LIKE $key OR
                        blocks_covered LIKE $key OR warning_level LIKE $key OR
                        DATE(issue_time) LIKE $key
                    )";
                }
            }
            
            if (count($smart_clauses) > 0) {
                $sql .= " AND (" . implode(" AND ", $smart_clauses) . ")";
            }
            
        } else {
            // Standard AND mode
            $q_clauses = [];
            $w_idx = 0;
            foreach ($words as $word) {
                $w_idx++;
                $key = ":qw_$w_idx";
                $params[$key] = "%" . $word . "%";
                $q_clauses[] = "(
                    districts_en    LIKE $key OR
                    districts_hi    LIKE $key OR
                    phenomena_en    LIKE $key OR
                    phenomena_hi    LIKE $key OR
                    warning_text_en LIKE $key OR
                    warning_text_hi LIKE $key OR
                    blocks_covered  LIKE $key OR
                    warning_level   LIKE $key OR
                    DATE(issue_time) LIKE $key
                )";
            }
            $sql .= " AND (" . implode(" AND ", $q_clauses) . ")";
        }
    }
}

// Sanitize limit and offset to ensure they are integers before adding to the query string
$limit = max(1, intval($limit));
$offset = max(0, intval($offset));

// Build the count query more robustly
$whereClause = '';
if (strpos($sql, 'WHERE') !== false) {
    $whereClause = 'WHERE ' . explode("WHERE", $sql, 2)[1];
}
$countSql = "SELECT COUNT(*) as total FROM warnings " . $whereClause;
$paginatedSql = $sql . " ORDER BY issue_time DESC LIMIT $limit OFFSET $offset";

try {
    $stmt = $pdo->prepare($paginatedSql);
    // Bind all other parameters
    foreach ($params as $key => $val) {
        $stmt->bindValue($key, $val);
    }
    $stmt->execute();
    $results = $stmt->fetchAll(PDO::FETCH_ASSOC);

    // Count total (for pagination info)
    $countStmt = $pdo->prepare($countSql);
    foreach ($params as $key => $val) {
        $countStmt->bindValue($key, $val);
    }
    $countStmt->execute();
    $totalRow = $countStmt->fetch(PDO::FETCH_ASSOC);
    $total = $totalRow ? (int)$totalRow['total'] : count($results);

    ob_end_clean();
    echo json_encode([
        "total"   => $total,
        "count"   => count($results),
        "records" => $results
    ]);
} catch (PDOException $e) {
    ob_end_clean();
    http_response_code(500);
    echo json_encode(["message" => "Error: " . $e->getMessage()]);
}
?>
