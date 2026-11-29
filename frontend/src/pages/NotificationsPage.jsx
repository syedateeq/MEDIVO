import { useState, useEffect } from 'react';
import { notificationAPI } from '../api';
import { formatDateTime24 } from '../utils/time';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadNotifications(); }, []);

  const loadNotifications = async () => {
    try {
      const res = await notificationAPI.getAll();
      setNotifications(res.data);
    } catch (err) {
      console.error('Failed to load notifications', err);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await notificationAPI.markRead(id);
      loadNotifications();
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationAPI.markAllRead();
      loadNotifications();
    } catch (err) {
      console.error(err);
    }
  };

  const getIcon = (type) => {
    const map = {
      DOSE_REMINDER: '⏰',
      DOSE_MISSED: '⚠️',
      LOW_STOCK: '📦',
      CAREGIVER_ALERT: '👩‍⚕️',
      ESCALATION: '🚨',
    };
    return map[type] || '🔔';
  };

  if (loading) return <div className="empty-state"><p>Loading alerts...</p></div>;

  return (
    <div>
      <div className="section-header">
        <h1 className="page-title" style={{ marginBottom: 0 }}>Alerts 🔔</h1>
        {notifications.some(n => !n.isRead) && (
          <button className="btn btn-outline btn-sm" onClick={handleMarkAllRead}>
            Mark all read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">🔔</div>
          <p className="empty-state-text">No notifications yet</p>
        </div>
      ) : (
        notifications.map(n => (
          <div
            key={n.id}
            className="card"
            style={{
              borderLeft: n.isRead ? '4px solid #e0e0e0' : '4px solid #1a73e8',
              opacity: n.isRead ? 0.75 : 1,
            }}
          >
            <div className="flex-between">
              <div>
                <div className="card-title">{getIcon(n.notificationType)} {n.title}</div>
                <p style={{ fontSize: 14, color: '#444' }}>{n.message}</p>
                <p style={{ fontSize: 12, color: '#999', marginTop: 4 }}>
                  {formatDateTime24(n.createdAt)}
                </p>
              </div>
              {!n.isRead && (
                <button className="btn btn-outline btn-sm" onClick={() => handleMarkRead(n.id)}>
                  ✓
                </button>
              )}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
