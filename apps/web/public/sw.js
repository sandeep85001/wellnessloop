// WellnessLoop Service Worker — enables instant hydration notifications and future Web Push delivery.
self.addEventListener('install', (_event) => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('push', (event) => {
  let payload = {
    title: 'WellnessLoop Hydration Reminder',
    body: 'Time for a 250 ml glass of water to keep energy and focus steady.',
  }
  try {
    if (event.data) payload = { ...payload, ...event.data.json() }
  } catch { /* fallback to default payload */ }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      tag: 'wellnessloop-hydration',
      renotify: true,
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      if (clientList.length > 0) return clientList[0].focus()
      return self.clients.openWindow('/')
    }),
  )
})
