import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { doseAPI } from '../api';

export default function DosesPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState('today');
  const [doses, setDoses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadDoses(); }, [tab]);

  const loadDoses = async () => {
    setLoading(true);
    try {
      let res;
      if (tab === 'today') {
        res = await doseAPI.getToday();
      } else if (tab === 'pending') {
        res = await doseAPI.getPending();
      } else {
        const now = new Date();
        const start = new Date(now);
        start.setDate(start.getDate() - 7);
        res = await doseAPI.getHistory(user.userId, start.toISOString(), now.toISOString());
      }
      setDoses(res.data);
    } catch (err) {
      console.error('Failed to load doses', err);
      setDoses([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (action, doseId) => {
    try {
      if (action === 'confirm') await doseAPI.confirm({ doseId });
      else if (action === 'snooze') await doseAPI.snooze({ doseId, snoozeDurationMinutes: 10 });
      else if (action === 'not-taken') await doseAPI.declareNotTaken({ doseId, notes: 'Patient declared not taken' });
      loadDoses();
    } catch (err) {
      alert(err.response?.data?.message || 'Action failed');
    }
  };

  const getStatusStyle = (status) => {
    const map = {
      PENDING: { bg: '#fff8e1', color: '#f57f17', label: '⏳ Pending' },
      SNOOZED: { bg: '#fff3e0', color: '#e65100', label: '⏰ Snoozed' },
      TAKEN_CONFIRMED: { bg: '#e8f5e9', color: '#2e7d32', label: '✅ Taken' },
      NOT_TAKEN_DECLARED: { bg: '#ffebee', color: '#c62828', label: '❌ Not Taken' },
      MISSED: { bg: '#ffebee', color: '#c62828', label: '⚠️ Missed' },
      SKIPPED_BY_CAREGIVER: { bg: '#e3f2fd', color: '#1565c0', label: '⏭️ Skipped' },
      UNCONFIRMED: { bg: '#fce4ec', color: '#ad1457', label: '❓ Unconfirmed' },
    };
    return map[status] || { bg: '#f5f5f5', color: '#666', label: status };
  };

  return (
    <div>
      <h1 className="page-title">Dose Tracker ✅</h1>

      <div className="chip-row" style={{ marginBottom: 16 }}>
        {['today', 'pending', 'history'].map(t => (
          <span key={t} className={`chip ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            {t === 'today' ? '📅 Today' : t === 'pending' ? '⏳ Pending' : '📜 History'}
          </span>
        ))}
      </div>

      {loading ? (
        <div className="empty-state"><p>Loading...</p></div>
      ) : doses.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📋</div>
          <p className="empty-state-text">No doses to show</p>
        </div>
      ) : (
        doses.map(dose => {
          const style = getStatusStyle(dose.status);
          const isPending = dose.status === 'PENDING' || dose.status === 'SNOOZED';
          return (
            <div key={dose.id} className="card">
              <div className="flex-between">
                <div>
                  <div className="card-title">{dose.medicineName}</div>
                  {dose.dosage && <p style={{ fontSize: 14, color: '#666' }}>{dose.dosage}</p>}
                  <p style={{ fontSize: 13, color: '#999' }}>
                    {new Date(dose.scheduledTime).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </p>
                  {dose.snoozeCount > 0 && (
                    <p style={{ fontSize: 12, color: '#e65100' }}>Snoozed {dose.snoozeCount}x</p>
                  )}
                </div>
                <span className="badge" style={{ background: style.bg, color: style.color }}>{style.label}</span>
              </div>
              {isPending && (
                <div className="action-buttons">
                  <button className="btn btn-success btn-sm" onClick={() => handleAction('confirm', dose.id)}>✅ Taken</button>
                  <button className="btn btn-warning btn-sm" onClick={() => handleAction('snooze', dose.id)}>⏰ Snooze</button>
                  <button className="btn btn-sm" style={{ background: '#ffebee', color: '#c62828' }}
                    onClick={() => handleAction('not-taken', dose.id)}>❌ Skip</button>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
