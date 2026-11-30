import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { userAPI, reminderAPI, caregiverAPI, getServerUrl, setServerUrl } from '../api';
import { getT } from '../i18n/translations';
import { speakReminder } from '../utils/voice';
import { isHandsFreeSupported } from '../utils/handsFreeVoice';
import {
  getNotificationPermission,
  requestNotificationPermission,
  showBrowserNotification,
} from '../utils/notifications';
import {
  isNativePlatform,
  getNativeNotificationPermission,
  requestNativeNotificationPermission,
  showNativeNotification,
} from '../utils/nativeNotifications';

export default function SettingsPage() {
  const { user, language, changeLanguage, logout } = useAuth();
  const isPatient = user?.role === 'PATIENT';
  const t = getT(language);

  const [profile, setProfile] = useState(null);
  const [preferences, setPreferences] = useState(null);
  const [links, setLinks] = useState([]);
  const [pendingInvites, setPendingInvites] = useState([]);
  const [invitePhone, setInvitePhone] = useState('');
  const [editName, setEditName] = useState('');
  const [editLang, setEditLang] = useState(language || 'en');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [notifPermission, setNotifPermission] = useState(
    isNativePlatform() ? 'prompt' : getNotificationPermission()
  );
  const [serverUrlInput, setServerUrlInput] = useState(getServerUrl());
  const [serverMsg, setServerMsg] = useState('');

  useEffect(() => {
    loadAll();
    if (isNativePlatform()) {
      getNativeNotificationPermission().then(setNotifPermission);
    }
  }, []);

  const loadAll = async () => {
    try {
      const [profileRes, linksRes] = await Promise.all([
        userAPI.getProfile(),
        caregiverAPI.getLinks().catch(() => ({ data: [] })),
      ]);
      setProfile(profileRes.data);
      setEditName(profileRes.data.fullName || '');
      const lang = profileRes.data.preferredLanguage || 'en';
      setEditLang(lang);
      changeLanguage(lang);
      setLinks(linksRes.data);

      if (isPatient) {
        const [prefsRes, pendingRes] = await Promise.all([
          reminderAPI.getPreferences().catch(() => null),
          caregiverAPI.getPending().catch(() => ({ data: [] })),
        ]);
        if (prefsRes) setPreferences(prefsRes.data);
        setPendingInvites(pendingRes.data || []);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async () => {
    setMsg(''); setError('');
    try {
      await userAPI.updateProfile({ fullName: editName, preferredLanguage: editLang });
      changeLanguage(editLang);
      setMsg('Profile updated!');
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Update failed');
    }
  };

  const handleUpdatePreferences = async (field, value) => {
    try {
      const res = await reminderAPI.updatePreferences({ [field]: value });
      setPreferences(res.data);
      window.dispatchEvent(new CustomEvent('medivo-prefs-updated', { detail: res.data }));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update preference');
    }
  };

  const handleInvite = async () => {
    if (!invitePhone) return;
    setMsg(''); setError('');
    try {
      await caregiverAPI.invite({ patientPhoneNumber: invitePhone });
      setInvitePhone('');
      setMsg('Invite sent!');
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send invite');
    }
  };

  const handleAccept = async (linkId) => {
    try {
      await caregiverAPI.accept(linkId);
      setMsg('Caregiver link accepted!');
      loadAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed');
    }
  };

  const handleReject = async (linkId) => {
    try {
      await caregiverAPI.reject(linkId);
      loadAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed');
    }
  };

  const handleRevoke = async (linkId) => {
    if (!confirm('Remove this caregiver/patient link?')) return;
    try {
      await caregiverAPI.revoke(linkId);
      loadAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed');
    }
  };

  if (loading) return <div className="empty-state"><p>Loading settings...</p></div>;

  return (
    <div>
      <h1 className="page-title">{t.settings} ⚙️</h1>

      {msg && <div className="success-msg">{msg}</div>}
      {error && <div className="error-msg">{error}</div>}

      {/* Profile */}
      <div className="card">
        <div className="card-title">👤 Profile</div>
        <div className="form-group">
          <label className="form-label">Full Name</label>
          <input className="form-input" value={editName} onChange={e => setEditName(e.target.value)} />
        </div>
        <div className="form-group">
          <label className="form-label">Language</label>
          <select className="form-select" value={editLang} onChange={e => setEditLang(e.target.value)}>
            <option value="en">English</option>
            <option value="hi">हिन्दी (Hindi)</option>
            <option value="te">తెలుగు (Telugu)</option>
          </select>
        </div>
        <p style={{ fontSize: 13, color: '#999', marginBottom: 8 }}>Phone: {profile?.phoneNumber} | Role: {profile?.role}</p>
        <button className="btn btn-primary btn-sm" onClick={handleUpdateProfile}>Save Profile</button>
      </div>

      {/* Reminder Preferences (Patient only) */}
      {isPatient && preferences && (
        <div className="card">
          <div className="card-title">🔔 Reminder Settings</div>
          <div className="form-group">
            <label className="form-label">Reminder Mode</label>
            <div className="chip-row">
              {['NOTIFICATION', 'VOICE', 'BOTH'].map(mode => (
                <span key={mode} className={`chip ${preferences.reminderMode === mode ? 'active' : ''}`}
                  onClick={() => handleUpdatePreferences('reminderMode', mode)}>
                  {mode === 'NOTIFICATION' ? '🔔' : mode === 'VOICE' ? '🎤' : '🔔🎤'} {mode}
                </span>
              ))}
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Voice Reminders</label>
            <div className="chip-row">
              <span className={`chip ${preferences.voiceEnabled ? 'active' : ''}`}
                onClick={() => handleUpdatePreferences('voiceEnabled', true)}>Enabled</span>
              <span className={`chip ${!preferences.voiceEnabled ? 'active' : ''}`}
                onClick={() => handleUpdatePreferences('voiceEnabled', false)}>Disabled</span>
            </div>
          </div>
          <div className="form-group">
            <label className="form-label">Hands-Free Voice Mode</label>
            <div className="chip-row">
              <span className={`chip ${preferences.handsFreeModeEnabled ? 'active' : ''}`}
                onClick={() => handleUpdatePreferences('handsFreeModeEnabled', true)}>ON</span>
              <span className={`chip ${!preferences.handsFreeModeEnabled ? 'active' : ''}`}
                onClick={() => handleUpdatePreferences('handsFreeModeEnabled', false)}>OFF</span>
            </div>
            <p style={{ fontSize: 12, color: '#666', marginTop: 6 }}>
              {isHandsFreeSupported()
                ? 'Automatically listens after a spoken reminder so you can say "I have taken it", "Snooze for 10 minutes", "I haven\'t taken it", or "Repeat reminder".'
                : '⚠️ Voice recognition is not supported in this browser.'}
            </p>
          </div>
          <button
            className="btn btn-outline btn-sm"
            onClick={() => speakReminder('Paracetamol', '500mg', editLang)}
          >
            🔊 {t.testVoice}
          </button>

          <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid #f0f0f0' }}>
            <label className="form-label">
              {isNativePlatform() ? 'Android Notifications' : 'Browser Notifications'}
            </label>
            <p style={{ fontSize: 13, color: '#666', marginBottom: 8 }}>
              Status:{' '}
              <strong>
                {notifPermission === 'granted'
                  ? (isNativePlatform()
                    ? '✅ Enabled (scheduled alarms & background reminders active)'
                    : '✅ Enabled (works in active & background tabs)')
                  : notifPermission === 'denied'
                  ? '⚠️ Blocked — Allow notifications in app settings to receive reminders.'
                  : notifPermission === 'unsupported'
                  ? 'Not supported in this browser — In-app fallback active'
                  : 'Not yet enabled'}
              </strong>
            </p>
            {isNativePlatform() && (
              <p style={{ fontSize: 12, color: '#666', marginBottom: 8 }}>
                💡 Tip: For reliable background reminders when the app is closed, set Battery Usage to <strong>Unrestricted</strong> for MEDIVO in Android App Info.
              </p>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
                <button
                  className="btn btn-primary btn-sm"
                  style={{ width: 'auto' }}
                  onClick={async () => {
                    const perm = isNativePlatform()
                      ? await requestNativeNotificationPermission()
                      : await requestNotificationPermission();
                    setNotifPermission(perm);
                    if (isNativePlatform() && perm === 'granted') {
                      window.dispatchEvent(new CustomEvent('medivo-native-notif-granted'));
                    }
                  }}
                >
                  🔔 Enable Notifications
                </button>
              )}
              {notifPermission === 'granted' && (
                <button
                  className="btn btn-outline btn-sm"
                  style={{ width: 'auto' }}
                  onClick={() =>
                    isNativePlatform()
                      ? showNativeNotification({
                          id: Date.now() % 90000,
                          title: 'MEDIVO Test Reminder',
                          body: 'Native Android notifications are working!',
                        })
                      : showBrowserNotification(
                          {
                            id: Date.now(),
                            title: 'MEDIVO Test Reminder',
                            message: 'Reminders are working! Tap Taken or Snooze.',
                            notificationType: 'DOSE_REMINDER',
                            referenceId: null,
                          },
                          editLang
                        )
                  }
                >
                  🔔 Test Notification
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Pending Invites (Patient only) */}
      {isPatient && pendingInvites.length > 0 && (
        <div className="card" style={{ borderLeft: '4px solid #1a73e8' }}>
          <div className="card-title">📩 {t.pendingInvites}</div>
          {pendingInvites.map(inv => (
            <div key={inv.linkId} style={{ padding: '8px 0', borderBottom: '1px solid #f0f0f0' }}>
              <p style={{ fontWeight: 600 }}>{inv.caregiverName}</p>
              <p style={{ fontSize: 13, color: '#666' }}>{inv.caregiverPhone}</p>
              <div className="action-buttons" style={{ marginTop: 8 }}>
                <button className="btn btn-success btn-sm" onClick={() => handleAccept(inv.linkId)}>
                  ✅ {t.accept}
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => handleReject(inv.linkId)}>
                  ❌ {t.reject}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Caregiver Links */}
      <div className="card">
        <div className="card-title">🤝 {isPatient ? 'My Caregivers' : 'My Patients'}</div>

        {!isPatient && (
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <input className="form-input" placeholder="Patient phone number" value={invitePhone}
              onChange={e => setInvitePhone(e.target.value)} style={{ flex: 1 }} />
            <button className="btn btn-primary btn-sm" style={{ width: 'auto' }} onClick={handleInvite}>Invite</button>
          </div>
        )}

        {links.length === 0 ? (
          <p style={{ color: '#999', fontSize: 14 }}>No active links</p>
        ) : (
          links.map(link => (
            <div key={link.linkId} style={{ padding: '8px 0', borderBottom: '1px solid #f0f0f0' }}>
              <div className="flex-between">
                <div>
                  <p style={{ fontWeight: 600 }}>{isPatient ? link.caregiverName : link.patientName}</p>
                  <p style={{ fontSize: 13, color: '#999' }}>{isPatient ? link.caregiverPhone : link.patientPhone}</p>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className={`badge ${link.status === 'ACTIVE' ? 'badge-success' : 'badge-pending'}`}>{link.status}</span>
                  <button className="btn btn-sm" style={{ background: '#ffebee', color: '#c62828' }}
                    onClick={() => handleRevoke(link.linkId)}>{t.revoke}</button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {isNativePlatform() && (
        <div className="card">
          <div className="card-title">🌐 Backend Server Connection</div>
          <div className="form-group">
            <label className="form-label">Server URL (Computer LAN IP)</label>
            <input
              className="form-input"
              value={serverUrlInput}
              onChange={(e) => setServerUrlInput(e.target.value)}
              placeholder="https://medivo-kgvp.onrender.com"
            />
          </div>
          {serverMsg && <p style={{ fontSize: 13, color: '#2e7d32', marginBottom: 8 }}>{serverMsg}</p>}
          <button
            className="btn btn-primary btn-sm"
            onClick={() => {
              setServerUrl(serverUrlInput);
              setServerMsg(`Saved: ${getServerUrl()}`);
            }}
          >
            Save Server URL
          </button>
        </div>
      )}

      <button className="btn btn-danger" style={{ marginTop: 16 }} onClick={logout}>
        🚪 {t.logout}
      </button>
    </div>
  );
}
