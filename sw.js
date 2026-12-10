const cachePrefix = 'ansul-estimates-';
const version = '6263600b52026e7e2bc1';
const cacheName = cachePrefix + version;
const scope = new URL(self.registration.scope);
const files = [
  'index.html', 'app.js', 'styles.css', 'ansul.png', 'icon.png',
  'inter-latin.woff2', 'catalogo.enc', 'partes.enc'
];
const assets = new Map(files.map(file => {
  const url = new URL(file, scope);
  return [url.pathname, url.href];
}));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([...assets.values()].map(url => new Request(url, {cache: 'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name.startsWith(cachePrefix) && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== scope.origin) return;
  const asset = url.pathname === scope.pathname
    ? assets.get(new URL('index.html', scope).pathname)
    : assets.get(url.pathname);
  if (!asset) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(asset)) || fetch(event.request);
  })());
});
