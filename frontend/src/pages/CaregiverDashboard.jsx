import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { doseAPI, caregiverAPI } from '../api';

export default function CaregiverDashboard() {
  const { user } = useAuth();
  const [doses, setDoses] = useState([]);
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const [dosesRes, linksRes] = await Promise.all([
        doseAPI.getDashboard().catch(() => ({ data: [] })),
        caregiverAPI.getLinks().catch(() => ({ data: [] })),
      ]);
      setDoses(dosesRes.data);
      setLinks(linksRes.data);
    } finally {
      setLoading(false);
    }
  };

  const handleSkip = async (doseId) => {
    if (!confirm('Are you sure you want to skip this dose?')) return;
    try {
      await doseAPI.skip({ doseId, notes: 'Skipped by caregiver' });
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to skip dose');
    }
  };

  const getStatusBadge = (status) => {
    const map = {
      PENDING: 'badge-pending',
      SNOOZED: 'badge-pending',
      TAKEN_CONFIRMED: 'badge-success',
      MISSED: 'badge-danger',
      NOT_TAKEN_DECLARED: 'badge-danger',
      SKIPPED_BY_CAREGIVER: 'badge-info',
      UNCONFIRMED: 'badge-pending',
    };
    return map[status] || 'badge-info';
  };

  // Group doses by patient
  const dosesByPatient = doses.reduce((acc, dose) => {
    const pid = dose.patientId;
    if (!acc[pid]) acc[pid] = [];
    acc[pid].push(dose);
    return acc;
  }, {});

  if (loading) return <div className="empty-state"><p>Loading dashboard...</p></div>;

  return (
    <div>
      <h1 className="page-title">Caregiver Dashboard 📊</h1>
      <p className="page-subtitle">Monitoring {links.length} patient(s)</p>

      <div className="stat-row">
        <div className="stat-card">
          <div className="stat-number">{links.length}</div>
          <div className="stat-label">Patients</div>
        </div>
        <div className="stat-card">
          <div className="stat-number">{doses.filter(d => d.status === 'TAKEN_CONFIRMED').length}</div>
          <div className="stat-label">Taken Today</div>
        </div>
        <div className="stat-card">
          <div className="stat-number" style={{ color: '#c62828' }}>{doses.filter(d => d.status === 'PENDING' || d.status === 'SNOOZED').length}</div>
          <div className="stat-label">Pending</div>
        </div>
      </div>

      {Object.entries(dosesByPatient).map(([patientId, patientDoses]) => {
        const link = links.find(l => l.patientId === parseInt(patientId));
        return (
          <div key={patientId} style={{ marginBottom: 20 }}>
            <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 8 }}>
              🧑 {link?.patientName || `Patient #${patientId}`}
            </h3>
            {patientDoses.map(dose => (
              <div key={dose.id} className="card">
                <div className="flex-between">
                  <div>
                    <div className="card-title">{dose.medicineName}</div>
                    <p style={{ fontSize: 14, color: '#666' }}>{dose.dosage}</p>
                    <p style={{ fontSize: 13, color: '#999' }}>
                      {new Date(dose.scheduledTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  <span className={`badge ${getStatusBadge(dose.status)}`}>{dose.status.replace(/_/g, ' ')}</span>
                </div>
                {(dose.status === 'PENDING' || dose.status === 'SNOOZED') && (
                  <div className="action-buttons" style={{ marginTop: 8 }}>
                    <button className="btn btn-outline btn-sm" onClick={() => handleSkip(dose.id)}>
                      Skip dose
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        );
      })}

      {doses.length === 0 && (
        <div className="empty-state">
          <div className="empty-state-icon">📊</div>
          <p className="empty-state-text">No dose data for today yet.</p>
          <p style={{ fontSize: 13, color: '#999', marginTop: 8 }}>
            Doses are generated when patients have active schedules.
          </p>
        </div>
      )}
    </div>
  );
}
