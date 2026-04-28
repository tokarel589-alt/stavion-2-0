<?php
// ruian_proxy.php
// Proxy pro ČÚZK RÚIAN GeocodeSOE (suggest + find)
// Dokumentace: https://geoportal.cuzk.gov.cz/... GeocodeSOE (viz PDF)
//
// Použití:
//  - GET ?action=suggest&text=...
//  - GET ?action=find&text=...&magicKey=...

header('Content-Type: application/json; charset=utf-8');

$BASE = 'https://ags.cuzk.gov.cz/arcgis/rest/services/RUIAN/MapServer/exts/GeocodeSOE/';

function out($arr, $code = 200){
  http_response_code($code);
  echo json_encode($arr, JSON_UNESCAPED_UNICODE);
  exit;
}

function get($url){
  $ctx = stream_context_create([
    'http' => [
      'timeout' => 10,
      'header'  => "User-Agent: Mozilla/5.0\r\n"
    ]
  ]);
  $raw = @file_get_contents($url, false, $ctx);
  if ($raw === false) return [false, null];
  return [true, $raw];
}

$action = $_GET['action'] ?? '';
$text   = trim($_GET['text'] ?? '');
$magic  = trim($_GET['magicKey'] ?? '');

if ($action === 'suggest') {
  if ($text === '' || mb_strlen($text) < 3) out(['ok'=>true, 'suggestions'=>[]]);

  $url = $BASE . 'suggest?' . http_build_query([
    'text' => $text,
    'f' => 'json',
    'maxSuggestions' => 8
  ]);

  [$ok, $raw] = get($url);
  if (!$ok) out(['ok'=>false, 'error'=>'RÚIAN suggest nedostupný.'], 502);

  $j = json_decode($raw, true);
  if (!is_array($j)) out(['ok'=>false, 'error'=>'Neplatná odpověď RÚIAN suggest.'], 502);

  out(['ok'=>true, 'suggestions'=>$j['suggestions'] ?? []]);
}

if ($action === 'find') {
  if ($text === '') out(['ok'=>false, 'error'=>'Chybí text.'], 400);

  $params = [
    'text' => $text,
    'f' => 'json',
    'outFields' => '*',
    'maxLocations' => 5
  ];
  if ($magic !== '') $params['magicKey'] = $magic;

  $url = $BASE . 'find?' . http_build_query($params);

  [$ok, $raw] = get($url);
  if (!$ok) out(['ok'=>false, 'error'=>'RÚIAN find nedostupný.'], 502);

  $j = json_decode($raw, true);
  if (!is_array($j)) out(['ok'=>false, 'error'=>'Neplatná odpověď RÚIAN find.'], 502);

  out(['ok'=>true, 'candidates'=>$j['locations'] ?? $j['candidates'] ?? []]);
}

out(['ok'=>false, 'error'=>'Neznámá akce.'], 400);
