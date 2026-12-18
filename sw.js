/* حاسبة الري - service worker
   Bump VERSION on every deploy so the new app shell replaces the old one. */
var VERSION = 'irr-v3';
var CACHE = 'irr-shell-' + VERSION;
var SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon-180.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (k) {
          return k === CACHE ? null : caches.delete(k);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  /* page loads: cache-first app shell, refreshed in the background */
  if (req.mode === 'navigate') {
    e.respondWith(
      caches.open(CACHE).then(function (c) {
        return c.match('./index.html').then(function (hit) {
          var net = fetch(req).then(function (res) {
            if (res && res.ok) c.put('./index.html', res.clone());
            return res;
          }).catch(function () { return null; });
          if (hit) { e.waitUntil(net); return hit; }
          return net.then(function (res) { return res || c.match('./'); });
        });
      })
    );
    return;
  }

  /* everything else: cache-first, fill the cache on a miss */
  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
