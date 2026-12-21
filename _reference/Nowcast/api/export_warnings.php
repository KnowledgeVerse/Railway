<?php
if (isset($_SERVER['HTTP_ORIGIN'])) {
    header("Access-Control-Allow-Origin: " . $_SERVER['HTTP_ORIGIN']);
    header("Access-Control-Allow-Credentials: true");
} else {
    header("Access-Control-Allow-Origin: *");
}
header('Content-Type: text/csv; charset=utf-8');
header('Content-Disposition: attachment; filename=warning_records_' . date("Y-m-d_H-i") . '.csv');

require 'db_config.php';

$sql = "SELECT issue_time, valid_time, districts_hi, districts_en, phenomena_hi, phenomena_en, warning_level, warning_text_hi, warning_text_en FROM warnings ORDER BY issue_time DESC";
$stmt = $pdo->query($sql);

$output = fopen('php://output', 'w');
fputs($output, $bom = (chr(0xEF) . chr(0xBB) . chr(0xBF)));
fputcsv($output, array('Issue Time', 'Valid Time', 'Districts (Hindi)', 'Districts (English)', 'Phenomena (Hindi)', 'Phenomena (English)', 'Warning Level', 'Warning Text (Hindi)', 'Warning Text (English)'));

while($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
    fputcsv($output, $row);
}

fclose($output);
?>
