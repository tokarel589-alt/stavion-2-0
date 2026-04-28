<?php
header('Content-Type: text/plain; charset=utf-8');
echo "PROBE OK\n";
echo "PHP: " . PHP_VERSION . "\n";
echo "METHOD: " . ($_SERVER['REQUEST_METHOD'] ?? '-') . "\n";
