<?php
// ares_proxy.php – jednoduchý proxy skript pro volání ARES REST API
// ULOŽ do kořene webu (tam kde máš index.html) a zavolej např.:
// https://stavion.cz/ares_proxy.php?ico=87603306

header('Content-Type: application/json; charset=utf-8');

// 1) Získání a základní kontrola IČO
$ico = isset($_GET['ico']) ? preg_replace('/\D+/', '', $_GET['ico']) : '';

if ($ico === '' || strlen($ico) < 7 || strlen($ico) > 8) {
    echo json_encode([
        'ok'     => false,
        'error'  => 'bad_ico',
        'detail' => 'Zadej platné IČO (7–8 číslic).'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

// 2) Nové ARES REST API – oficiální endpoint
$aresUrl = 'https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty/' . $ico;

// 3) Volání přes cURL
$ch = curl_init($aresUrl);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_CONNECTTIMEOUT => 5,
    CURLOPT_TIMEOUT        => 10,
    CURLOPT_FOLLOWLOCATION => true,
    CURLOPT_HTTPHEADER     => [
        'Accept: application/json'
    ],
]);

$response = curl_exec($ch);

if ($response === false) {
    $err = curl_error($ch);
    curl_close($ch);

    echo json_encode([
        'ok'     => false,
        'error'  => 'curl_failed',
        'detail' => $err
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

// 4) Kontrola HTTP kódu
if ($httpCode !== 200) {
    echo json_encode([
        'ok'     => false,
        'error'  => 'http_' . $httpCode,
        'detail' => 'ARES vrátil HTTP ' . $httpCode
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

// 5) Pokus o dekódování JSONu
$data = json_decode($response, true);

if (!is_array($data)) {
    echo json_encode([
        'ok'     => false,
        'error'  => 'parse_error',
        'detail' => 'Nepodařilo se zpracovat data z ARESu.'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

// 6) Vrátíme JSON dál na frontend
echo json_encode([
    'ok'   => true,
    'ico'  => $ico,
    'ares' => $data
], JSON_UNESCAPED_UNICODE);
