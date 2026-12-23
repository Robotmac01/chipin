// Shows bill updates and opens the bill when one is tapped. It stores nothing.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const to = String(e.notification.data);
  const url = new URL(/^((bill|plan|pot)-\d+|activity)$/.test(to) ? `/#${to}` : '/#activity', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(async (all) => {
    const tab = all.find((c) => new URL(c.url).pathname === '/');
    if (!tab) return self.clients.openWindow(url);
    await tab.focus();
    return tab.navigate(url).catch(() => self.clients.openWindow(url));
  }));
});
