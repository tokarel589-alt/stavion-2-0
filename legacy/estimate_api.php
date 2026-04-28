<?php
// estimate_api.php
// Demo odhad ceny: (cena_m2 dle kraje) * plocha * koeficient_stavu
// + výpočet zajištění: 60 % ze součtu
//
// POZOR: je to PoC (orientační). Cenové mapy si později nahradíme lepšími zdroji.

header('Content-Type: application/json; charset=utf-8');

function out($arr, $code=200){
  http_response_code($code);
  echo json_encode($arr, JSON_UNESCAPED_UNICODE);
  exit;
}

$body = file_get_contents('php://input');
$data = json_decode($body, true);
if (!is_array($data)) out(['ok'=>false,'error'=>'Neplatný JSON.'], 400);

$props = $data['properties'] ?? [];
if (!is_array($props) || !count($props)) out(['ok'=>false,'error'=>'Chybí properties.'], 400);

// Demo tabulka Kč/m² dle kraje (VÚSC) – pro rychlé otestování.
// Klidně uprav podle své logiky. Klíč je název kraje (VÚSC).
$PRICE_M2 = [
  'Hlavní město Praha' => ['byt'=>120000, 'dum'=>80000, 'pozemek'=>6500],
  'Středočeský kraj'   => ['byt'=>85000,  'dum'=>65000, 'pozemek'=>4500],
  'Jihomoravský kraj'  => ['byt'=>78000,  'dum'=>60000, 'pozemek'=>3500],
  'Jihočeský kraj'     => ['byt'=>65000,  'dum'=>52000, 'pozemek'=>2500],
  'Plzeňský kraj'      => ['byt'=>62000,  'dum'=>50000, 'pozemek'=>2400],
  'Karlovarský kraj'   => ['byt'=>42000,  'dum'=>38000, 'pozemek'=>1600],
  'Ústecký kraj'       => ['byt'=>38000,  'dum'=>36000, 'pozemek'=>1400],
  'Liberecký kraj'     => ['byt'=>60000,  'dum'=>48000, 'pozemek'=>2300],
  'Královéhradecký kraj'=>['byt'=>58000,  'dum'=>47000, 'pozemek'=>2200],
  'Pardubický kraj'    => ['byt'=>56000,  'dum'=>46000, 'pozemek'=>2100],
  'Vysočina'           => ['byt'=>50000,  'dum'=>42000, 'pozemek'=>1800],
  'Olomoucký kraj'     => ['byt'=>52000,  'dum'=>43000, 'pozemek'=>1900],
  'Zlínský kraj'       => ['byt'=>54000,  'dum'=>44000, 'pozemek'=>2000],
  'Moravskoslezský kraj'=>['byt'=>45000,  'dum'=>39000, 'pozemek'=>1700],
];

// Koeficienty stavu – PoC
$COND = [
  'novostavba' => 1.10,
  'po_rekonstrukci' => 1.05,
  'standard' => 1.00,
  'puvodni' => 0.90
];

$results = [];
$sum = 0;

foreach ($props as $i => $p) {
  $addr = trim((string)($p['address'] ?? ''));
  $vusc = trim((string)($p['vusc'] ?? ''));   // název kraje
  $okres = trim((string)($p['okres'] ?? '')); // pro debug
  $type = (string)($p['type'] ?? 'byt');
  $cond = (string)($p['condition'] ?? 'standard');
  $area = floatval($p['area'] ?? 0);

  if ($addr === '' || $area <= 0) {
    $results[] = [
      'index'=>$i,
      'ok'=>false,
      'error'=>'Chybí adresa nebo plocha.',
      'address'=>$addr
    ];
    continue;
  }

  $type = in_array($type, ['byt','dum','pozemek'], true) ? $type : 'byt';
  $cond = array_key_exists($cond, $COND) ? $cond : 'standard';

  // fallback, pokud kraj neznáme
  if ($vusc === '' || !array_key_exists($vusc, $PRICE_M2)) {
    $vuscUsed = 'fallback';
    $m2 = ($type === 'byt') ? 55000 : (($type === 'dum') ? 45000 : 2000);
  } else {
    $vuscUsed = $vusc;
    $m2 = $PRICE_M2[$vusc][$type] ?? 55000;
  }

  $k = $COND[$cond];
  $est = round($area * $m2 * $k);

  $sum += $est;

  $results[] = [
    'index'=>$i,
    'ok'=>true,
    'address'=>$addr,
    'vusc'=>$vusc,
    'okres'=>$okres,
    'type'=>$type,
    'area'=>$area,
    'condition'=>$cond,
    'price_m2'=>$m2,
    'coef'=>$k,
    'estimate'=>$est,
    'vuscUsed'=>$vuscUsed
  ];
}

$ltv = 0.60;
$maxLoan = round($sum * $ltv);

out([
  'ok'=>true,
  'ltv'=>$ltv,
  'sum_estimates'=>$sum,
  'max_loan'=>$maxLoan,
  'properties'=>$results
]);
