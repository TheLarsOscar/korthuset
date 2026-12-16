var VERSION = 'v6';
var SKAL = ['./', 'index.html', 'app.css', 'app.js', 'manifest.webmanifest', 'apple-touch-icon.png', 'ikon-192.png', 'ikon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SKAL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) {
    var kopia = r.clone(); caches.open(VERSION).then(function (c) { c.put(e.request, kopia); }); return r;
  }).catch(function () { return caches.match(e.request).then(function (r) { return r || caches.match('index.html'); }); }));
});

self.addEventListener('push', function (e) {
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { titel: e.data && e.data.text() }; }
  var jobb = [self.registration.showNotification(d.titel || 'Korthuset', { body: d.text || '', icon: 'ikon-192.png', badge: 'ikon-192.png', tag: d.tag || 'kh', data: { url: d.url || './' } })];
  if (typeof d.antal === 'number' && self.navigator && 'setAppBadge' in self.navigator) jobb.push(d.antal ? self.navigator.setAppBadge(d.antal) : self.navigator.clearAppBadge());
  e.waitUntil(Promise.all(jobb));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) if ('focus' in cs[i]) return cs[i].focus();
    return self.clients.openWindow(e.notification.data && e.notification.data.url || './');
  }));
});
