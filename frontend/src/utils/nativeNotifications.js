/**
 * Capacitor Native Notifications for MEDIVO
 *
 * Uses @capacitor/local-notifications for immediate notifications and
 * scheduled background reminders on Android.
 * Falls back to browser Notification API when running in a web browser.
 */

let LocalNotifications = null;
let channelReadyPromise = null;
let actionsRegistered = false;

const CHANNEL_ID = 'medivo-reminders';

async function getPlugin() {
  if (LocalNotifications) return LocalNotifications;
  try {
    const mod = await import('@capacitor/local-notifications');
    LocalNotifications = mod.LocalNotifications;
    return LocalNotifications;
  } catch {
    return null;
  }
}

export function isNativePlatform() {
  return Boolean(window.Capacitor?.isNativePlatform());
}

/**
 * Ensure the high-importance Android notification channel and action types exist
 * before any notification is scheduled.
 */
async function ensureChannelAndActions() {
  if (!isNativePlatform()) return null;
  const plugin = await getPlugin();
  if (!plugin) return null;

  if (!channelReadyPromise) {
    channelReadyPromise = (async () => {
      try {
        await plugin.createChannel({
          id: CHANNEL_ID,
          name: 'Medicine Reminders',
          description: 'Reminders to take your medicines',
          importance: 4, // IMPORTANCE_HIGH for heads-up notifications
          visibility: 1, // VISIBILITY_PUBLIC
          vibration: true,
        });
      } catch (err) {
        console.warn('Failed to create notification channel:', err);
      }

      try {
        await plugin.registerActionTypes({
          types: [{
            id: 'DOSE_ACTIONS',
            actions: [
              { id: 'taken', title: '✅ Taken', foreground: true },
              { id: 'snooze', title: '⏰ Snooze', foreground: true },
            ],
          }],
        });
      } catch {
        // ignore if unsupported
      }
    })();
  }

  await channelReadyPromise;
  return plugin;
}

/**
 * Request notification permissions on Android 13+ (POST_NOTIFICATIONS).
 * Returns 'granted' | 'denied' | 'unsupported'.
 */
export async function requestNativeNotificationPermission() {
  if (!isNativePlatform()) return 'unsupported';
  const plugin = await getPlugin();
  if (!plugin) return 'unsupported';

  try {
    let perm = await plugin.checkPermissions();
    if (perm.display === 'granted') return 'granted';
    perm = await plugin.requestPermissions();
    return perm.display === 'granted' ? 'granted' : 'denied';
  } catch (err) {
    console.warn('Permission request failed:', err);
    return 'denied';
  }
}

export async function getNativeNotificationPermission() {
  if (!isNativePlatform()) return 'unsupported';
  const plugin = await getPlugin();
  if (!plugin) return 'unsupported';
  try {
    const perm = await plugin.checkPermissions();
    return perm.display || 'prompt';
  } catch {
    return 'denied';
  }
}

/**
 * Show an immediate native notification in the Android notification panel.
 * Passes `isExactNotification: false` and omits `schedule` so Android posts it
 * immediately via NotificationManager without blocking on SCHEDULE_EXACT_ALARM.
 */
export async function showNativeNotification({ id, title, body, doseId, notificationId }) {
  if (!isNativePlatform()) return false;
  const plugin = await ensureChannelAndActions();
  if (!plugin) return false;

  try {
    const perm = await plugin.checkPermissions();
    if (perm.display !== 'granted') {
      const req = await plugin.requestPermissions();
      if (req.display !== 'granted') return false;
    }

    const safeId = Math.abs(Number(id) || Math.floor(Math.random() * 90000)) % 2147483647;
    await plugin.schedule({
      notifications: [{
        id: safeId,
        title: title || 'MEDIVO',
        body: body || '',
        channelId: CHANNEL_ID,
        foreground: true,
        isExactNotification: false,
        extra: {
          doseId: doseId ? String(doseId) : null,
          notificationId: notificationId ? String(notificationId) : null,
        },
        actionTypeId: doseId ? 'DOSE_ACTIONS' : undefined,
      }],
    });
    return true;
  } catch (err) {
    console.warn('Native notification failed:', err);
    return false;
  }
}

// Capacitor Weekday enum: Sunday=1, Monday=2, Tuesday=3, Wednesday=4, Thursday=5, Friday=6, Saturday=7
const DAY_TO_CAPACITOR_WEEKDAY = {
  SUN: 1,
  MON: 2,
  TUE: 3,
  WED: 4,
  THU: 5,
  FRI: 6,
  SAT: 7,
};

const LOCALIZED_REMINDER_TITLE = {
  en: (name) => `Medicine Reminder: ${name}`,
  hi: (name) => `दवा का समय: ${name}`,
  te: (name) => `మందు సమయం: ${name}`,
};

const LOCALIZED_REMINDER_BODY = {
  en: (name, dosage) => `Time to take ${name}${dosage ? ` (${dosage})` : ''}.`,
  hi: (name, dosage) => `${name}${dosage ? ` (${dosage})` : ''} लेने का समय हो गया है।`,
  te: (name, dosage) => `${name}${dosage ? ` (${dosage})` : ''} వేసుకునే సమయం అయింది.`,
};

/**
 * Sync active medicine schedules to Android's native AlarmManager via
 * @capacitor/local-notifications so reminders fire even when the app is
 * closed or in the background.
 * Uses IDs >= 100000 for schedule-based alarms so they don't collide with
 * server notification IDs.
 */
export async function syncNativeScheduledReminders(schedules = [], language = 'en') {
  if (!isNativePlatform()) return;
  const plugin = await ensureChannelAndActions();
  if (!plugin) return;

  try {
    const perm = await plugin.checkPermissions();
    if (perm.display !== 'granted') return;

    const pending = await plugin.getPending();
    const oldIds = (pending?.notifications || [])
      .filter((n) => n.id >= 100000)
      .map((n) => ({ id: n.id }));
    if (oldIds.length > 0) {
      await plugin.cancel({ notifications: oldIds });
    }

    const toSchedule = [];
    const titleFn = LOCALIZED_REMINDER_TITLE[language] || LOCALIZED_REMINDER_TITLE.en;
    const bodyFn = LOCALIZED_REMINDER_BODY[language] || LOCALIZED_REMINDER_BODY.en;

    for (const s of schedules) {
      if (!s.isActive || !s.timeOfDay) continue;
      const [hh, mm] = String(s.timeOfDay).split(':').map(Number);
      if (Number.isNaN(hh) || Number.isNaN(mm)) continue;

      const medName = s.medicineName || 'Medicine';
      const dosage = s.medicineDosage || '';
      const baseId = 100000 + (Number(s.id) * 10);

      if (s.scheduleType === 'SPECIFIC_DAYS' && s.daysOfWeek) {
        const days = s.daysOfWeek.split(',').map((d) => d.trim().toUpperCase()).filter(Boolean);
        days.forEach((day, idx) => {
          const weekday = DAY_TO_CAPACITOR_WEEKDAY[day];
          if (weekday) {
            toSchedule.push({
              id: baseId + idx,
              title: titleFn(medName),
              body: bodyFn(medName, dosage),
              schedule: {
                on: { weekday, hour: hh, minute: mm },
                repeats: true,
                allowWhileIdle: true,
              },
              channelId: CHANNEL_ID,
              foreground: true,
              isExactNotification: true,
              isExactMandatory: false,
              extra: { scheduleId: String(s.id), medicineId: String(s.medicineId) },
            });
          }
        });
      } else {
        toSchedule.push({
          id: baseId,
          title: titleFn(medName),
          body: bodyFn(medName, dosage),
          schedule: {
            on: { hour: hh, minute: mm },
            repeats: true,
            allowWhileIdle: true,
          },
          channelId: CHANNEL_ID,
          foreground: true,
          isExactNotification: true,
          isExactMandatory: false,
          extra: { scheduleId: String(s.id), medicineId: String(s.medicineId) },
        });
      }
    }

    if (toSchedule.length > 0) {
      await plugin.schedule({ notifications: toSchedule });
    }
  } catch (err) {
    console.warn('Failed to sync native scheduled reminders:', err);
  }
}

/**
 * Register notification channel, action types (Taken / Snooze), and listeners.
 * Call once at app startup.
 */
export async function registerNativeNotificationActions(onAction) {
  if (!isNativePlatform()) return;
  const plugin = await ensureChannelAndActions();
  if (!plugin || actionsRegistered) return;
  actionsRegistered = true;

  plugin.addListener('localNotificationActionPerformed', (notification) => {
    const actionId = notification.actionId;
    const extra = notification.notification?.extra || {};
    const doseId = extra.doseId ? Number(extra.doseId) : null;
    const notifId = extra.notificationId ? Number(extra.notificationId) : null;

    if (actionId === 'taken' && doseId) {
      onAction?.('taken', doseId, notifId);
    } else if (actionId === 'snooze' && doseId) {
      onAction?.('snooze', doseId, notifId);
    } else if (doseId) {
      onAction?.('open', doseId, notifId);
    }
  });
}
