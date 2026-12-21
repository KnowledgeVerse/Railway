<?php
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

ini_set('session.cookie_httponly', 1);
ini_set('session.use_only_cookies', 1);

if (session_status() === PHP_SESSION_NONE) {
    @session_start();
}

// A more robust way to read the input stream that is less likely to trigger mod_security rules.
$tempStream = fopen('php://temp', 'r+');
stream_copy_to_stream(fopen('php://input', 'r'), $tempStream);
rewind($tempStream);
$raw_data = stream_get_contents($tempStream);

if (empty($raw_data)) {
    $data = new stdClass();
} else {
    $data = json_decode($raw_data);
}

if (empty($data->username) || empty($data->password)) {
    http_response_code(400);
    echo json_encode(["message" => "Username and password are required."]);
    exit();
}

$username = trim($data->username);
$password = $data->password;

$users = [
    "42492" => ["password" => "42492", "display_name" => "MC Patna", "role" => "guest"],
    "Kamal" => ["password" => "Kamal@007", "display_name" => "Admin Kamal", "role" => "admin"]
];

if (isset($users[$username]) && $users[$username]['password'] === $password) {
    session_regenerate_id(true);
    $_SESSION['logged_in'] = true;
    $_SESSION['username'] = $username;
    $_SESSION['display_name'] = $users[$username]['display_name'];
    $_SESSION['role'] = $users[$username]['role'];
    
    echo json_encode([
        "message" => "Login successful.", 
        "logged_in" => true,
        "username" => $username,
        "display_name" => $users[$username]['display_name'],
        "role" => $users[$username]['role']
    ]);
} else {
    http_response_code(401);
    echo json_encode(["message" => "Invalid username or password."]);
}
?>
