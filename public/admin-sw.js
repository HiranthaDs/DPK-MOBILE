// No API responses, credentials or product records are cached.
self.addEventListener('message', (event) => {
  if (event.data?.type === 'ACTIVATE_UPDATE') self.skipWaiting();
});
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate' || new URL(event.request.url).pathname !== '/admin-key.html') return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DPK Admin — Offline</title><body style="font:18px system-ui;background:#f6f6fc;color:#16164b;padding:32px"><h1>You’re offline</h1><p>Connect to the internet to securely load your products and visitor analytics.</p><a href="/admin-key.html">Try again</a></body></html>',
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
  )));
});
