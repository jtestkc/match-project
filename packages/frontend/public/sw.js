self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(clients.claim()));

self.addEventListener('push', (e) => {
  let data = { title: 'BEAT-Match', body: 'Something happened', icon: '/favicon.ico' };
  try { data = { ...data, ...e.data.json() }; } catch {}
  self.registration.showNotification(data.title, { body: data.body, icon: data.icon, badge: data.icon, vibrate: [200, 100, 200] });
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow(e.data?.url || '/'));
});
