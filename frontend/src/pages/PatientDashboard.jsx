import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { doseAPI, stockAPI } from '../api';
import { getT } from '../i18n/translations';
import { speakReminder, listenForVoiceCommand, isSpeechRecognitionSupported } from '../utils/voice';

export default function PatientDashboard() {
  const { user, language } = useAuth();
  const navigate = useNavigate();
  const t = getT(language);

  const [doses, setDoses] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [loading, setLoading] = useState(true);
  const [voiceFeedback, setVoiceFeedback] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [dosesRes, stockRes] = await Promise.all([
        doseAPI.getToday(),
        stockAPI.getLowStock().catch(() => ({ data: [] })),
      ]);
      setDoses(dosesRes.data);
      setLowStock(stockRes.data);
      localStorage.setItem('medivo_cached_doses', JSON.stringify(dosesRes.data));
    } catch {
      const cached = localStorage.getItem('medivo_cached_doses');
      if (cached) {
        setDoses(JSON.parse(cached));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async (doseId) => {
    try {
      await doseAPI.confirm({ doseId });
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to confirm dose');
    }
  };

  const handleSnooze = async (doseId) => {
    try {
      await doseAPI.snooze({ doseId, snoozeDurationMinutes: 10 });
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to snooze');
    }
  };

  const handleVoiceReply = (doseId) => {
    setVoiceFeedback('🎤 Listening... Say "Taken" or "Snooze"');
    listenForVoiceCommand(
      language,
      async (cmd, transcript) => {
        setVoiceFeedback(`Heard: "${transcript}"`);
        if (cmd === 'CONFIRM') {
          await handleConfirm(doseId);
        } else if (cmd === 'SNOOZE') {
          await handleSnooze(doseId);
        }
        setTimeout(() => setVoiceFeedback(''), 3000);
      },
      (err) => {
        setVoiceFeedback(`Voice error: ${err}`);
        setTimeout(() => setVoiceFeedback(''), 3000);
      }
    );
  };

  const pending = doses.filter(d => d.status === 'PENDING' || d.status === 'SNOOZED');
  const confirmed = doses.filter(d => d.status === 'TAKEN_CONFIRMED');
  const missed = doses.filter(d => d.status === 'MISSED' || d.status === 'NOT_TAKEN_DECLARED' || d.status === 'UNCONFIRMED');

  if (loading) return <div className="empty-state"><p>Loading your dashboard...</p></div>;

  return (
    <div>
      <h1 className="page-title">{t.hello}, {user?.fullName} 👋</h1>
      <p className="page-subtitle">{t.todayOverview}</p>

      {voiceFeedback && (
        <div className="success-msg" style={{ fontWeight: 600 }}>{voiceFeedback}</div>
      )}

      <div className="stat-row">
        <div className="stat-card">
          <div className="stat-number">{pending.length}</div>
          <div className="stat-label">{t.pending}</div>
        </div>
        <div className="stat-card">
          <div className="stat-number" style={{ color: '#2e7d32' }}>{confirmed.length}</div>
          <div className="stat-label">{t.taken}</div>
        </div>
        <div className="stat-card">
          <div className="stat-number" style={{ color: '#c62828' }}>{missed.length}</div>
          <div className="stat-label">{t.missed}</div>
        </div>
      </div>

      {lowStock.length > 0 && (
        <div className="card" style={{ background: '#fff8e1', borderLeft: '4px solid #f57f17' }}>
          <div className="card-title">⚠️ {t.lowStockAlert}</div>
          {lowStock.map(s => (
            <p key={s.id} style={{ fontSize: 14, marginTop: 4 }}>
              {s.medicineName}: {s.currentQuantity} {s.unit} left
            </p>
          ))}
        </div>
      )}

      <div className="section-header">
        <h2 style={{ fontSize: 18, fontWeight: 600 }}>{t.todayDoses}</h2>
      </div>

      {pending.length === 0 && confirmed.length === 0 && doses.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📋</div>
          <p className="empty-state-text">{t.noDosesToday}</p>
          <button className="btn btn-primary btn-sm" style={{ marginTop: 16, width: 'auto' }}
                  onClick={() => navigate('/medicines')}>{t.addMedicine}</button>
        </div>
      ) : (
        <>
          {pending.map(dose => (
            <div key={dose.id} className="card">
              <div className="flex-between">
                <div>
                  <div className="card-title" style={{ fontSize: 19 }}>{dose.medicineName}</div>
                  <p style={{ fontSize: 15, color: '#666' }}>{dose.dosage}</p>
                  <p style={{ fontSize: 14, color: '#999' }}>
                    {new Date(dose.scheduledTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    {dose.status === 'SNOOZED' && <span className="badge badge-pending" style={{ marginLeft: 8 }}>Snoozed</span>}
                  </p>
                </div>
                <button
                  className="btn btn-outline btn-sm"
                  onClick={() => speakReminder(dose.medicineName, dose.dosage || '', language)}
                  title={t.speakReminder}
                >
                  🔊 {t.speakReminder}
                </button>
              </div>
              <div className="action-buttons">
                <button className="btn btn-success btn-sm" style={{ fontSize: 16, padding: '12px 16px' }}
                        onClick={() => handleConfirm(dose.id)}>
                  ✅ {t.markTaken}
                </button>
                <button className="btn btn-warning btn-sm" style={{ fontSize: 16, padding: '12px 16px' }}
                        onClick={() => handleSnooze(dose.id)}>
                  ⏰ {t.snooze}
                </button>
                {isSpeechRecognitionSupported() && (
                  <button className="btn btn-outline btn-sm" onClick={() => handleVoiceReply(dose.id)}>
                    🎤
                  </button>
                )}
              </div>
            </div>
          ))}

          {confirmed.map(dose => (
            <div key={dose.id} className="card" style={{ opacity: 0.75 }}>
              <div className="flex-between">
                <div>
                  <div className="card-title">{dose.medicineName}</div>
                  <p style={{ fontSize: 14, color: '#666' }}>{dose.dosage}</p>
                </div>
                <span className="badge badge-success">✅ {t.taken}</span>
              </div>
            </div>
          ))}
        </>
      )}

      <div style={{ marginTop: 20 }}>
        <button className="btn btn-outline" onClick={() => navigate('/medicines')}>
          💊 {t.manageMedicines}
        </button>
      </div>
    </div>
  );
}
