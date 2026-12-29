// Lets the apps start without a network: the page, its code, the map, the menu and the photos that were seen before. What
// is live never comes from here.
const SHELL = 'luqma-shell-1';
const CODE = 'luqma-code-1';
const PHOTOS = 'luqma-photos-1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(SHELL).then((cache) => cache.add('/')));
});

self.addEventListener('activate', (event) => {
  const old = async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => ![SHELL, CODE, PHOTOS].includes(name)).map((name) => caches.delete(name)));
    await self.clients.claim();
  };
  event.waitUntil(old());
});

/** What is new comes from the server, and from here when that takes too long. */
async function fresh(request, name = request) {
  const cache = await caches.open(SHELL);
  const known = await cache.match(name);
  const asked = fetch(request).then((answer) => {
    if (answer.ok) void cache.put(name, answer.clone());
    return answer;
  });
  if (!known) return asked;
  const patience = new Promise((done) => setTimeout(() => done(known), 2500));
  return Promise.race([asked.catch(() => known), patience]);
}

/** What never changes under its name. The oldest go when there are too many. */
async function kept(request, name, most) {
  const cache = await caches.open(name);
  const known = await cache.match(request);
  if (known) return known;
  const answer = await fetch(request);
  if (answer.ok) {
    await cache.put(request, answer.clone());
    const all = await cache.keys();
    for (const old of all.slice(0, Math.max(0, all.length - most))) void cache.delete(old);
  }
  return answer;
}

const serve = (request) => {
  const { pathname } = new URL(request.url ?? request, location.origin);
  if (/^\/api\/(city|menu|shops)$/.test(pathname)) return fresh(request);
  if (pathname.startsWith('/assets/')) return kept(request, CODE, 60);
  if (/^\/(food|api\/photos)\//.test(pathname)) return kept(request, PHOTOS, 200);
};

self.addEventListener('message', (event) => {
  event.waitUntil(Promise.allSettled(event.data.map(serve)));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  const said = request.mode === 'navigate' ? fresh(request, '/') : serve(request);
  if (said) event.respondWith(said);
});
