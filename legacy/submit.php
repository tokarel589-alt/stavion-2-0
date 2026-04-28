<?php
header('Content-Type: application/json; charset=utf-8');
error_reporting(E_ALL);
ini_set('display_errors', 0);

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Not POST']);
    exit;
}

// základní pole
$jmeno   = trim($_POST['jmeno'] ?? '');
$telefon = trim($_POST['telefon'] ?? '');
$email   = trim($_POST['email'] ?? '');
$castka  = trim($_POST['castka'] ?? '');
$ucel    = trim($_POST['ucel'] ?? '');

if (!$jmeno || !$telefon || !$email) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Missing fields']);
    exit;
}

// LOG
$log =
date('Y-m-d H:i:s') . "\n" .
"Jméno: $jmeno\n" .
"Telefon: $telefon\n" .
"Email: $email\n" .
"Částka: $castka\n" .
"Účel: $ucel\n" .
"---------------------\n";

file_put_contents(__DIR__.'/leads.txt', $log, FILE_APPEND);

// MAIL
$headers = "From: stavion.cz <info@stavion.cz>\r\n";
@mail("info@stavion.cz", "Nová žádost o úvěr", $log, $headers);

echo json_encode(['ok'=>true]);
