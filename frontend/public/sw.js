self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'SHOW_NOTIFICATION') return;

  const { title, body, notificationId, doseId, takenLabel, snoozeLabel } = data.payload || {};
  const options = {
    body: body || '',
    tag: `medivo-notif-${notificationId || doseId || Date.now()}`,
    renotify: false,
    requireInteraction: true,
    data: {
      notificationId,
      doseId,
    },
  };

  if (doseId) {
    options.actions = [
      { action: 'taken', title: takenLabel || '✅ Taken' },
      { action: 'snooze', title: snoozeLabel || '⏰ Snooze' },
    ];
  }

  event.waitUntil(self.registration.showNotification(title || 'MEDIVO Reminder', options));
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: 'MEDIVO Reminder', body: event.data ? event.data.text() : '' };
  }
  const options = {
    body: payload.body || 'Time to take your medicine.',
    tag: `medivo-push-${payload.doseId || Date.now()}`,
    requireInteraction: true,
    data: {
      notificationId: payload.notificationId,
      doseId: payload.doseId,
    },
  };
  if (payload.doseId) {
    options.actions = [
      { action: 'taken', title: '✅ Taken' },
      { action: 'snooze', title: '⏰ Snooze' },
    ];
  }
  event.waitUntil(self.registration.showNotification(payload.title || 'MEDIVO Reminder', options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const action = event.action; // 'taken', 'snooze', or ''
  const data = event.notification.data || {};
  const doseId = data.doseId;
  const notificationId = data.notificationId;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      if (clients.length > 0) {
        const client = clients[0];
        if (action === 'taken' || action === 'snooze') {
          client.postMessage({
            type: 'DOSE_ACTION',
            action,
            doseId,
            notificationId,
          });
        }
        if ('focus' in client) {
          return client.focus();
        }
      } else if (self.clients.openWindow) {
        const query = action && doseId
          ? `/doses?action=${encodeURIComponent(action)}&doseId=${encodeURIComponent(doseId)}&notifId=${encodeURIComponent(notificationId || '')}`
          : '/doses';
        return self.clients.openWindow(query);
      }
    })
  );
});
