// Green POS Offline-First Service Worker
// Caches the app shell, JS/CSS bundles, fonts, product images, and audio so the POS
// keeps working even after a full browser refresh (F5) while completely offline.
// API requests (/api/*) ALWAYS bypass the cache so online/offline detection stays exact.

const CACHE_NAME = 'green-pos-shell-v1'
const CORE_PRECACHE = ['/', '/pos', '/sounds/payment-success.m4a']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_PRECACHE).catch(() => {}))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  // Only handle same-origin HTTP(S) requests; NEVER intercept API calls or Vite HMR sockets
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return
  if (url.pathname.startsWith('/@vite') || url.pathname.startsWith('/__vite')) return

  // Navigation requests (HTML shell): Network-first, fallback to cached route or '/'
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {})
          }
          return res
        })
        .catch(async () => {
          const cached = (await caches.match(req)) || (await caches.match('/pos')) || (await caches.match('/'))
          return cached || Response.error()
        })
    )
    return
  }

  // Static assets (JS, CSS, images, fonts, sounds): Network-first with fast cache fallback
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {})
        }
        return res
      })
      .catch(async () => {
        const cached = await caches.match(req)
        return cached || Response.error()
      })
  )
})
