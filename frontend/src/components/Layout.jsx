import { useState, useEffect, useCallback, useRef } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { notificationAPI, doseAPI, reminderAPI, scheduleAPI } from '../api';
import { getT } from '../i18n/translations';
import {
  registerServiceWorker,
  getNotificationPermission,
  requestNotificationPermission,
  hasBeenDelivered,
  markDelivered,
  showBrowserNotification,
} from '../utils/notifications';
import { speakReminder } from '../utils/voice';
import { runHandsFreeFlow, stopHandsFreeListen } from '../utils/handsFreeVoice';
import {
  isNativePlatform,
  showNativeNotification,
  registerNativeNotificationActions,
  requestNativeNotificationPermission,
  syncNativeScheduledReminders,
} from '../utils/nativeNotifications';
import InstallMedivo from './InstallMedivo';
import './Layout.css';

export default function Layout({ children }) {
  const { user, language, logout } = useAuth();
  const navigate = useNavigate();
  const isPatient = user?.role === 'PATIENT';
  const t = getT(language);

  const [unreadCount, setUnreadCount] = useState(0);
  const [activeReminder, setActiveReminder] = useState(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [notifPerm, setNotifPerm] = useState(getNotificationPermission());
  const [dismissedPermPrompt, setDismissedPermPrompt] = useState(false);
  const [handsFreeStatus, setHandsFreeStatus] = useState(null); // null | { status, detail }
  const voicePrefsRef = useRef({ voiceEnabled: false, reminderMode: 'NOTIFICATION', handsFreeModeEnabled: false });

  const handleDoseAction = useCallback(async (action, doseId, notificationId) => {
    stopHandsFreeListen();
    setHandsFreeStatus(null);
    try {
      if (action === 'taken' && doseId) {
        await doseAPI.confirm({ doseId: Number(doseId) });
      } else if (action === 'snooze' && doseId) {
        await doseAPI.snooze({ doseId: Number(doseId), snoozeDurationMinutes: 5 });
      } else if (action === 'not_taken' && doseId) {
        await doseAPI.declareNotTaken({ doseId: Number(doseId) });
      }
      if (notificationId) {
        await notificationAPI.markRead(Number(notificationId)).catch(() => {});
      }
      setActiveReminder(null);
      setUnreadCount(c => Math.max(0, c - 1));
    } catch (err) {
      console.error('Failed to process reminder action', err);
    }
  }, []);

  const pollNotifications = useCallback(async () => {
    if (!navigator.onLine) return;
    try {
      const res = await notificationAPI.getUnread();
      const unread = res.data || [];
      setUnreadCount(unread.length);

      // Show latest unread DOSE_REMINDER in the in-app banner (works even if browser permission is denied)
      const dueReminder = unread.find(n => n.notificationType === 'DOSE_REMINDER');
      setActiveReminder(dueReminder || null);

      // Deliver notification (native or browser) & voice once per notification ID
      for (const n of unread) {
        if (!hasBeenDelivered(n.id)) {
          markDelivered(n.id);
          if (isNativePlatform()) {
            await showNativeNotification({
              id: n.id,
              title: n.title,
              body: n.message,
              doseId: n.referenceId,
              notificationId: n.id,
            });
          } else if (getNotificationPermission() === 'granted') {
            await showBrowserNotification(n, language);
          }
          if (
            n.notificationType === 'DOSE_REMINDER' &&
            isPatient &&
            (voicePrefsRef.current.voiceEnabled ||
              voicePrefsRef.current.reminderMode === 'VOICE' ||
              voicePrefsRef.current.reminderMode === 'BOTH')
          ) {
            speakReminder(n.title || 'Medicine', n.message || '', language);
            if (voicePrefsRef.current.handsFreeModeEnabled && n.referenceId) {
              runHandsFreeFlow({
                medicineName: n.title || 'Medicine',
                dosage: n.message || '',
                language,
                doseId: n.referenceId,
                notificationId: n.id,
                onAction: handleDoseAction,
                onStatusChange: (status, detail) => {
                  if (status === 'DONE') {
                    setHandsFreeStatus(null);
                  } else {
                    setHandsFreeStatus({ status, detail });
                  }
                },
                speakReminderFn: speakReminder,
              });
            }
          }
        }
      }
    } catch {
      // ignore transient network errors
    }
  }, [language, isPatient]);

  useEffect(() => {
    if (!isNativePlatform()) {
      registerServiceWorker();
    }

    // Register native notification actions, scheduled alarms, and Android back button
    let backHandler = null;
    const initNative = async () => {
      if (!isNativePlatform()) return;
      await registerNativeNotificationActions((action, doseId, notifId) => {
        handleDoseAction(action, doseId, notifId);
      });
      const perm = await requestNativeNotificationPermission();
      if (perm === 'granted' && isPatient) {
        scheduleAPI.list()
          .then((res) => syncNativeScheduledReminders(res.data || [], language))
          .catch(() => {});
      }

      import('@capacitor/status-bar').then(({ StatusBar, Style }) => {
        StatusBar.setBackgroundColor({ color: '#1a73e8' }).catch(() => {});
        StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
      }).catch(() => {});

      import('@capacitor/app').then(({ App }) => {
        App.addListener('backButton', ({ canGoBack }) => {
          if (canGoBack) {
            window.history.back();
          } else {
            App.exitApp();
          }
        }).then((h) => { backHandler = h; });
      }).catch(() => {});
    };

    const onNativePermGranted = () => {
      if (isNativePlatform() && isPatient) {
        scheduleAPI.list()
          .then((res) => syncNativeScheduledReminders(res.data || [], language))
          .catch(() => {});
      }
    };
    window.addEventListener('medivo-native-notif-granted', onNativePermGranted);

    initNative().then(() => {
      pollNotifications();
    });

    if (isPatient) {
      reminderAPI.getPreferences()
        .then((res) => {
          if (res.data) {
            voicePrefsRef.current = {
              voiceEnabled: Boolean(res.data.voiceEnabled),
              reminderMode: res.data.reminderMode || 'NOTIFICATION',
              handsFreeModeEnabled: Boolean(res.data.handsFreeModeEnabled),
            };
          }
        })
        .catch(() => {});
    }

    const onPrefsUpdated = (event) => {
      if (event.detail) {
        voicePrefsRef.current = {
          voiceEnabled: Boolean(event.detail.voiceEnabled),
          reminderMode: event.detail.reminderMode || 'NOTIFICATION',
          handsFreeModeEnabled: Boolean(event.detail.handsFreeModeEnabled),
        };
      }
    };
    window.addEventListener('medivo-prefs-updated', onPrefsUpdated);

    // Handle action from notification click if opened via URL
    const params = new URLSearchParams(window.location.search);
    const urlAction = params.get('action');
    const urlDoseId = params.get('doseId');
    const urlNotifId = params.get('notifId');
    if ((urlAction === 'taken' || urlAction === 'snooze') && urlDoseId) {
      handleDoseAction(urlAction, urlDoseId, urlNotifId);
      window.history.replaceState({}, '', window.location.pathname);
    }

    // Listen for Service Worker notification action messages
    const onSwMessage = (event) => {
      if (event.data?.type === 'DOSE_ACTION') {
        handleDoseAction(event.data.action, event.data.doseId, event.data.notificationId);
      }
    };
    navigator.serviceWorker?.addEventListener('message', onSwMessage);

    const goOnline = () => { setIsOffline(false); pollNotifications(); };
    const goOffline = () => setIsOffline(true);
    const onFocus = () => {
      setNotifPerm(getNotificationPermission());
      pollNotifications();
    };

    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    window.addEventListener('focus', onFocus);

    const interval = setInterval(pollNotifications, 15000);

    return () => {
      clearInterval(interval);
      stopHandsFreeListen();
      backHandler?.remove?.();
      window.removeEventListener('medivo-native-notif-granted', onNativePermGranted);
      window.removeEventListener('medivo-prefs-updated', onPrefsUpdated);
      navigator.serviceWorker?.removeEventListener('message', onSwMessage);
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('focus', onFocus);
    };
  }, [isPatient, pollNotifications, handleDoseAction]);

  const handleEnableNotifications = async () => {
    const result = await requestNotificationPermission();
    setNotifPerm(result);
    if (result === 'denied') {
      setDismissedPermPrompt(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/welcome');
  };

  return (
    <div className="app-layout">
      <header className="app-header">
        <div className="header-brand" onClick={() => navigate('/')}>
          <span className="brand-icon">💊</span>
          <span className="brand-name">MEDIVO</span>
        </div>
        <div className="header-user">
          <button
            className="btn-logout"
            onClick={() => navigate('/notifications')}
            title={t.notifications}
            style={{ position: 'relative' }}
          >
            🔔{unreadCount > 0 ? ` ${unreadCount}` : ''}
          </button>
          <span className="user-name">{user?.fullName}</span>
          <span className="user-role">{user?.role}</span>
          <button className="btn-logout" onClick={handleLogout}>{t.logout}</button>
        </div>
      </header>

      <InstallMedivo dismissible />

      {isOffline && (
        <div style={{
          background: '#fff3e0',
          color: '#e65100',
          padding: '8px 16px',
          textAlign: 'center',
          fontSize: 13,
          fontWeight: 600,
          borderBottom: '1px solid #ffe0b2',
        }}>
          📡 {t.offlineBanner}
        </div>
      )}

      {!isNativePlatform() && notifPerm === 'default' && !dismissedPermPrompt && (
        <div style={{
          background: '#e3f2fd',
          color: '#0d47a1',
          padding: '8px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          fontSize: 13,
          borderBottom: '1px solid #bbdefb',
        }}>
          <span>🔔 Enable browser notifications to receive medicine reminders even in background tabs.</span>
          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            <button className="btn btn-primary btn-sm" style={{ width: 'auto', padding: '4px 10px' }} onClick={handleEnableNotifications}>
              Enable
            </button>
            <button className="btn btn-outline btn-sm" style={{ width: 'auto', padding: '4px 8px' }} onClick={() => setDismissedPermPrompt(true)}>
              ✕
            </button>
          </div>
        </div>
      )}

      {activeReminder && (
        <div style={{
          background: '#e8f5e9',
          color: '#1b5e20',
          padding: '12px 16px',
          borderBottom: '2px solid #66bb6a',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>⏰ {activeReminder.title}</div>
            <div style={{ fontSize: 13 }}>{activeReminder.message}</div>
            {handsFreeStatus && (
              <div style={{ fontSize: 12, marginTop: 4, fontWeight: 600, color: handsFreeStatus.status === 'ERROR' || handsFreeStatus.status === 'UNSUPPORTED' ? '#c62828' : '#0d47a1' }}>
                {handsFreeStatus.status === 'LISTENING' && '🎤 Hands-free listening... Say "I have taken it", "Snooze", "I haven\'t taken it", or "Repeat"'}
                {handsFreeStatus.status === 'PROCESSING' && `🗣️ Heard: "${handsFreeStatus.detail || '...'}"`}
                {(handsFreeStatus.status === 'ERROR' || handsFreeStatus.status === 'UNSUPPORTED') && `⚠️ ${handsFreeStatus.detail || 'Voice recognition unavailable'}`}
              </div>
            )}
          </div>
          {isPatient && activeReminder.referenceId && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="btn btn-success btn-sm"
                style={{ width: 'auto', padding: '6px 12px' }}
                onClick={() => handleDoseAction('taken', activeReminder.referenceId, activeReminder.id)}
              >
                ✅ {t.markTaken}
              </button>
              <button
                className="btn btn-warning btn-sm"
                style={{ width: 'auto', padding: '6px 12px' }}
                onClick={() => handleDoseAction('snooze', activeReminder.referenceId, activeReminder.id)}
              >
                ⏰ {t.snooze}
              </button>
            </div>
          )}
        </div>
      )}

      <main className="app-main">{children}</main>

      <nav className="app-nav">
        <NavLink to="/" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">🏠</span>
          <span className="nav-label">{t.home}</span>
        </NavLink>
        <NavLink to="/medicines" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">💊</span>
          <span className="nav-label">{t.medicines}</span>
        </NavLink>
        {isPatient && (
          <NavLink to="/doses" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="nav-icon">✅</span>
            <span className="nav-label">{t.doses}</span>
          </NavLink>
        )}
        {!isPatient && (
          <NavLink to="/dashboard" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
            <span className="nav-icon">📊</span>
            <span className="nav-label">{t.dashboard}</span>
          </NavLink>
        )}
        <NavLink to="/stock" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">📦</span>
          <span className="nav-label">{t.stock}</span>
        </NavLink>
        <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
          <span className="nav-icon">⚙️</span>
          <span className="nav-label">{t.settings}</span>
        </NavLink>
      </nav>
    </div>
  );
}
