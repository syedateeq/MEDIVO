const DELIVERED_KEY = 'medivo_delivered_notif_ids';
const MAX_DELIVERED_IDS = 200;

let swRegistration = null;

export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) {
    return null;
  }
  try {
    swRegistration = await navigator.serviceWorker.register('/sw.js');
    return swRegistration;
  } catch (err) {
    console.warn('Service worker registration failed:', err);
    return null;
  }
}

export function getNotificationPermission() {
  if (!('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission; // 'default' | 'granted' | 'denied'
}

export async function requestNotificationPermission() {
  if (!('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function getDeliveredIds() {
  try {
    const raw = localStorage.getItem(DELIVERED_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function hasBeenDelivered(notificationId) {
  if (!notificationId) return false;
  return getDeliveredIds().includes(notificationId);
}

export function markDelivered(notificationId) {
  if (!notificationId) return;
  const ids = getDeliveredIds();
  if (!ids.includes(notificationId)) {
    ids.push(notificationId);
    const trimmed = ids.slice(-MAX_DELIVERED_IDS);
    localStorage.setItem(DELIVERED_KEY, JSON.stringify(trimmed));
  }
}

const ACTION_LABELS = {
  en: { taken: '✅ Taken', snooze: '⏰ Snooze' },
  hi: { taken: '✅ दवा ली', snooze: '⏰ बाद में' },
  te: { taken: '✅ వేసుకున్నాను', snooze: '⏰ తర్వాత' },
};

export async function showBrowserNotification(notification, language = 'en') {
  if (getNotificationPermission() !== 'granted') {
    return false;
  }

  const labels = ACTION_LABELS[language] || ACTION_LABELS.en;
  const doseId = notification.notificationType === 'DOSE_REMINDER' ? notification.referenceId : null;

  try {
    const reg = swRegistration || (await navigator.serviceWorker?.getRegistration?.());
    if (reg && reg.active) {
      reg.active.postMessage({
        type: 'SHOW_NOTIFICATION',
        payload: {
          title: notification.title,
          body: notification.message,
          notificationId: notification.id,
          doseId,
          takenLabel: labels.taken,
          snoozeLabel: labels.snooze,
        },
      });
      return true;
    }

    if (reg && typeof reg.showNotification === 'function') {
      await reg.showNotification(notification.title, {
        body: notification.message,
        tag: `medivo-notif-${notification.id}`,
        requireInteraction: true,
        data: { notificationId: notification.id, doseId },
        ...(doseId ? { actions: [{ action: 'taken', title: labels.taken }, { action: 'snooze', title: labels.snooze }] } : {}),
      });
      return true;
    }

    // Fallback to standard Notification API
    new Notification(notification.title, {
      body: notification.message,
      tag: `medivo-notif-${notification.id}`,
    });
    return true;
  } catch (err) {
    console.warn('Failed to show browser notification:', err);
    return false;
  }
}
