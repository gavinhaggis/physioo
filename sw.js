const CACHE_NAME = 'physio-v5';

// Install: cache core assets
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll([
        'index.html', 'manifest.json', 'style.css', 'app.js',
        'src/pip.mp3', 'src/tick.mp3', 'src/check.mp3', 'src/celebrate.mp3'
      ]).catch(() => {});
    })
  );
  self.skipWaiting();
});

// Activate: clean old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch: audio is cache-first (large, stable); everything else is network-first
// so new deployments are always picked up when online, with cache fallback offline.
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  if (url.pathname.endsWith('.mp3')) {
    event.respondWith(
      caches.match(event.request).then(r =>
        r || fetch(event.request).then(res => {
          caches.open(CACHE_NAME).then(c => c.put(event.request, res.clone()));
          return res;
        })
      )
    );
    return;
  }

  event.respondWith(
    fetch(event.request).then(response => {
      caches.open(CACHE_NAME).then(cache => cache.put(event.request, response.clone()));
      return response;
    }).catch(() =>
      caches.match(event.request).then(cached => cached || caches.match('index.html'))
    )
  );
});

// ─── NOTIFICATION SCHEDULING ───
let notificationTimers = [];

function clearScheduled() {
  notificationTimers.forEach(t => clearTimeout(t));
  notificationTimers = [];
}

function msUntilTime(timeStr) {
  const [hours, minutes] = timeStr.split(':').map(Number);
  const now = new Date();
  const target = new Date();
  target.setHours(hours, minutes, 0, 0);
  if (target <= now) target.setDate(target.getDate() + 1);
  return target - now;
}

function scheduleNotification(timeStr, title, body) {
  const ms = msUntilTime(timeStr);
  const t = setTimeout(() => {
    self.registration.showNotification(title, {
      body,
      icon: self.registration.scope + 'icon-192.png',
      badge: self.registration.scope + 'icon-192.png',
      tag: 'physio-reminder-' + timeStr,
      renotify: true,
      requireInteraction: false,
      vibrate: [100, 50, 100],
      actions: [
        { action: 'open', title: '💪 Open App' },
        { action: 'dismiss', title: 'Later' }
      ]
    });
    // Reschedule for next day
    scheduleNotification(timeStr, title, body);
  }, ms);
  notificationTimers.push(t);
}

self.addEventListener('message', event => {
  if (event.data?.type === 'SCHEDULE_NOTIFICATIONS') {
    clearScheduled();
    const { morning, midday, evening } = event.data;
    if (morning) {
      scheduleNotification(
        morning,
        '🌅 Morning physio time',
        'Start your Physioo program — your knees will thank you!'
      );
    }
    if (midday) {
      scheduleNotification(
        midday,
        '☀️ Midday check-in',
        'Time for your next physio session — keep the momentum going!'
      );
    }
    if (evening) {
      scheduleNotification(
        evening,
        '🌙 Evening reminder',
        'Have you done your physio today? A few minutes now makes a big difference.'
      );
    }
  }
});

// Notification click: open app
self.addEventListener('notificationclick', event => {
  event.notification.close();
  if (event.action === 'dismiss') return;
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windowClients => {
      for (const client of windowClients) {
        if (client.url.includes(self.registration.scope) && 'focus' in client) {
          return client.focus();
        }
      }
      return clients.openWindow(self.registration.scope);
    })
  );
});
