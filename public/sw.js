const CACHE_NAME = 'gt-reunions-v3.2'
const ASSETS_CORE = ['/', '/index.html', '/manifest.json', '/icon-gt.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_CORE)).catch(() => {}),
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
    ),
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_/')) return

  // Assets statiques hashés Vite : Cache-First pour un chargement instantané en entrepôt
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copie = res.clone()
              caches.open(CACHE_NAME).then((c) => c.put(request, copie)).catch(() => {})
            }
            return res
          }),
      ),
    )
    return
  }

  // Navigation & autres ressources : Network-First avec fallback cache hors-ligne
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok && request.mode === 'navigate') {
          const copie = res.clone()
          caches.open(CACHE_NAME).then((c) => c.put('/index.html', copie)).catch(() => {})
        }
        return res
      })
      .catch(() => caches.match(request).then((m) => m || caches.match('/index.html'))),
  )
})
