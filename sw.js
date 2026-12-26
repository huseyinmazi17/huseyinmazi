/* İstihbarat Masası — çevrimdışı okuma için servis çalışanı.
   Strateji: önce ağ (en güncel bülten), ağ yoksa son indirilen kopya. Yalnızca kendi sitesindeki dosyalar. */
var ONBELLEK = 'im-v1';
var TEMEL = ['./', 'index.html', 'stil.css', 'uygulama.js', 'manifest.webmanifest', 'simge-180.png', 'simge-192.png', 'veri/endeks.js'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(ONBELLEK).then(function (c) { return c.addAll(TEMEL); }).catch(function () {}));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (adlar) {
    return Promise.all(adlar.filter(function (a) { return a !== ONBELLEK; }).map(function (a) { return caches.delete(a); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var istek = e.request;
  if (istek.method !== 'GET' || new URL(istek.url).origin !== self.location.origin) return;
  // Sayfa gezinme isteklerine ek seçenek verilemez; diğerlerinde tarayıcı önbelleğini atlayıp sunucuya sor.
  var secenek = istek.mode === 'navigate' ? undefined : { cache: 'no-cache' };
  e.respondWith(
    fetch(istek, secenek).then(function (yanit) {
      if (yanit && yanit.ok) {
        var kopya = yanit.clone();
        caches.open(ONBELLEK).then(function (c) { c.put(istek, kopya); });
      }
      return yanit;
    }).catch(function () {
      return caches.match(istek, { ignoreSearch: true }).then(function (k) { return k || caches.match('index.html'); });
    })
  );
});
