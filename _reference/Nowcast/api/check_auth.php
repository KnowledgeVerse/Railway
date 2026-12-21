<?php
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

if (!empty($_SESSION['logged_in']) && $_SESSION['logged_in'] === true) {
    echo json_encode([
        "logged_in" => true,
        "username" => $_SESSION['username'] ?? "Admin",
        "display_name" => $_SESSION['display_name'] ?? "Admin",
        "role" => $_SESSION['role'] ?? "admin"
    ]);
} else {
    echo json_encode([
        "logged_in" => false
    ]);
}
?>
