self.addEventListener('install', function(e) {
  console.log('Service Worker nainstalován');
});

self.addEventListener('fetch', function(event) {
  // zatím nic — jen aby prohlížeč povolil instalaci aplikace
});