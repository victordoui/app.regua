// Service Worker for Push Notifications
// VIZZU - Gestão inteligente de agendamentos

const CACHE_NAME = 'vizzu-v3';

// Install event — skip waiting immediately
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

// Activate event — claim all clients immediately
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name.startsWith('vizzu-') && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// Listen for SKIP_WAITING message from client (legacy support)
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Push event - handle incoming push notifications
self.addEventListener('push', (event) => {

  let data = {
    title: 'VIZZU',
    body: 'Você tem uma nova notificação',
    icon: '/favicon.ico',
    badge: '/favicon.ico',
    url: '/',
    actions: [],
  };

  if (event.data) {
    try {
      const payload = event.data.json();
      data = { ...data, ...payload };
    } catch (e) {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: data.icon || '/favicon.ico',
    badge: data.badge || '/favicon.ico',
    vibrate: [100, 50, 100],
    data: {
      url: data.url || '/',
      dateOfArrival: Date.now(),
    },
    actions: data.actions || [],
    requireInteraction: data.requireInteraction || false,
    tag: data.tag || 'default',
    renotify: data.renotify || false,
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// Notification click event
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  let urlToOpen = '/';
  try {
    const target = new URL(event.notification.data?.url || '/', self.location.origin);
    if (target.origin === self.location.origin) urlToOpen = target.href;
  } catch { /* Use the app home for malformed links. */ }


  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (new URL(client.url).origin === self.location.origin && 'focus' in client) {
          client.navigate(urlToOpen);
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});

// Fetch event — network-first for navigation, pass-through for others
self.addEventListener('fetch', (event) => {
  // Don't cache navigation requests — always go to network
  if (event.request.mode === 'navigate' && event.request.method === 'GET' && new URL(event.request.url).origin === self.location.origin) {
    event.respondWith(
      fetch(event.request).catch(() => new Response(`<!doctype html>
<html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#111d43">
<title>VIZZU · Sem conexão</title>
<style>
body{box-sizing:border-box;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);margin:0;background:#f4f6fa;color:#142041;display:grid;place-items:center;min-height:100vh;min-height:100dvh;font-family:system-ui,-apple-system,sans-serif;font-size:16px;line-height:1.5}
main{margin:20px;max-width:22rem;padding:28px;background:white;border-radius:24px;box-shadow:0 10px 40px #12256612}
strong{color:#3455db}h1{font-size:24px;letter-spacing:-.04em}p{color:#506080}
a{display:block;background:#3455db;border-radius:14px;text-align:center;padding:14px;color:white;text-decoration:none;font-weight:600}
@media(prefers-color-scheme:dark){body{background:#0a1020;color:white}main{background:#15213a}strong{color:#a8bbff}p{color:#ced9ee}}
</style><main><strong>VIZZU</strong><h1>Sem conexão</h1><p>Confira sua internet e tente abrir a página novamente.</p>
<a href="">Tentar novamente</a></main></html>`, {
        status: 503,
        headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
      }))
    );
    return;
  }
  // Pass-through for everything else
});
