// Writes dist/sw.js, which keeps a copy of the app on the phone so it opens offline.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const dist = path.join(__dirname, '..', 'dist');
const files = fs
  .readdirSync(dist, { recursive: true })
  .map((f) => f.split(path.sep).join('/'))
  .filter((f) => fs.statSync(path.join(dist, f)).isFile() && f !== 'sw.js' && f !== 'metadata.json');

const hash = crypto.createHash('sha1');
for (const f of files) hash.update(f).update(fs.readFileSync(path.join(dist, f)));
const version = `app-${hash.digest('hex').slice(0, 12)}`;
const urls = ['/', ...files.filter((f) => f !== 'index.html').map((f) => `/${f}`)];

fs.writeFileSync(
  path.join(dist, 'sw.js'),
  `const CACHE = ${JSON.stringify(version)};
const FILES = ${JSON.stringify(urls)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((url) => new Request(url, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Newest version when online, saved copy when not.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith(
    // 'no-cache' asks the server whether the file changed, instead of reusing a recent download.
    fetch(request, { cache: 'no-cache' })
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((c) => c.put(request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(request).then((hit) => hit || (request.mode === 'navigate' ? caches.match('/') : Response.error())),
      ),
  );
});
`,
);
console.log(`Offline support written for ${urls.length} files.`);
