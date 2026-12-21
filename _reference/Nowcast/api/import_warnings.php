<?php
if (isset($_SERVER['HTTP_ORIGIN'])) {
    header("Access-Control-Allow-Origin: " . $_SERVER['HTTP_ORIGIN']);
    header("Access-Control-Allow-Credentials: true");
} else {
    header("Access-Control-Allow-Origin: *");
}
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Methods: POST");

require 'db_config.php';

if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_FILES['file'])) {
    $fileTmpPath = $_FILES['file']['tmp_name'];
    $fileName = $_FILES['file']['name'];
    
    $fileExtension = strtolower(pathinfo($fileName, PATHINFO_EXTENSION));
    if ($fileExtension != 'csv') {
        http_response_code(400);
        echo json_encode(["message" => "Please upload a valid CSV file."]);
        exit;
    }

    if (($handle = fopen($fileTmpPath, "r")) !== FALSE) {
        $header = fgetcsv($handle, 1000, ","); // Skip header
        $successCount = 0;
        $errorCount = 0;

        $sql = "INSERT INTO warnings (issue_time, valid_time, districts_hi, districts_en, phenomena_hi, phenomena_en, warning_level, warning_text_hi, warning_text_en) 
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)";
        $stmt = $pdo->prepare($sql);

        while (($data = fgetcsv($handle, 1000, ",")) !== FALSE) {
            if (count($data) >= 9) {
                try {
                    $stmt->execute([
                        $data[0], $data[1], $data[2], $data[3], 
                        $data[4], $data[5], $data[6], $data[7], $data[8]
                    ]);
                    $successCount++;
                } catch(PDOException $e) {
                    $errorCount++;
                }
            }
        }
        fclose($handle);
        echo json_encode(["message" => "Import completed.", "success" => $successCount, "errors" => $errorCount]);
    } else {
        http_response_code(500);
        echo json_encode(["message" => "Error reading the file."]);
    }
} else {
    http_response_code(400);
    echo json_encode(["message" => "No file uploaded."]);
}
?>
