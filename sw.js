// Minimal service worker: lets staff pages show notifications (mirrored to a paired watch)
// and brings the page to the front when a notification is tapped.
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].url.indexOf('staff.html') !== -1 || list[i].url.indexOf('kitchen.html') !== -1) return list[i].focus();
    }
    return self.clients.openWindow('staff.html');
  }));
});
