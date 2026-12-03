self.addEventListener('push', (event) => {
  const { title, body, questId } = event.data.json()
  event.waitUntil(self.registration.showNotification(title, {
    body,
    icon: '/favicon.png',
    tag: `fam-new-${questId}`,
    data: { questId },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL('/', self.location.origin)
  url.searchParams.set('quest', event.notification.data.questId)
  event.waitUntil(self.clients.openWindow(url.href))
})
