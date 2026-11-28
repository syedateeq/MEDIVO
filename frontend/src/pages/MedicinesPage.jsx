import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { medicineAPI, scheduleAPI } from '../api';
import { getT } from '../i18n/translations';

export default function MedicinesPage() {
  const { user, language } = useAuth();
  const t = getT(language);

  const [medicines, setMedicines] = useState([]);
  const [schedulesByMed, setSchedulesByMed] = useState({});
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editingMed, setEditingMed] = useState(null);
  const [showSchedule, setShowSchedule] = useState(null);

  const [form, setForm] = useState({ patientPhoneNumber: '', name: '', dosage: '', instructions: '' });
  const [scheduleForm, setScheduleForm] = useState({ scheduleType: 'DAILY', timeOfDay: '08:00', daysOfWeek: '' });
  const [error, setError] = useState('');

  useEffect(() => { loadMedicines(); }, []);

  const loadMedicines = async () => {
    try {
      const [medsRes, schedsRes] = await Promise.all([
        medicineAPI.list(),
        scheduleAPI.list().catch(() => ({ data: [] })),
      ]);
      setMedicines(medsRes.data);
      const grouped = {};
      for (const s of schedsRes.data) {
        if (!grouped[s.medicineId]) grouped[s.medicineId] = [];
        grouped[s.medicineId].push(s);
      }
      setSchedulesByMed(grouped);
    } catch (err) {
      console.error('Failed to load medicines', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const payload = { ...form };
      if (user.role === 'PATIENT') {
        payload.patientPhoneNumber = user.phoneNumber;
      }
      await medicineAPI.create(payload);
      setShowAdd(false);
      setForm({ patientPhoneNumber: '', name: '', dosage: '', instructions: '' });
      loadMedicines();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add medicine');
    }
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await medicineAPI.update(editingMed.id, {
        name: form.name,
        dosage: form.dosage,
        instructions: form.instructions,
      });
      setEditingMed(null);
      setForm({ patientPhoneNumber: '', name: '', dosage: '', instructions: '' });
      loadMedicines();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update medicine');
    }
  };

  const openEdit = (med) => {
    setError('');
    setForm({
      patientPhoneNumber: '',
      name: med.name || '',
      dosage: med.dosage || '',
      instructions: med.instructions || '',
    });
    setEditingMed(med);
  };

  const handleDeactivate = async (id) => {
    if (!confirm('Deactivate this medicine? It will no longer appear in your list.')) return;
    try {
      await medicineAPI.deactivate(id);
      loadMedicines();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to deactivate');
    }
  };

  const handleAddSchedule = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await scheduleAPI.create({
        medicineId: showSchedule,
        ...scheduleForm,
      });
      setShowSchedule(null);
      setScheduleForm({ scheduleType: 'DAILY', timeOfDay: '08:00', daysOfWeek: '' });
      loadMedicines();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add schedule');
    }
  };

  const handleDeleteSchedule = async (scheduleId) => {
    try {
      await scheduleAPI.deactivate(scheduleId);
      loadMedicines();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to remove schedule');
    }
  };

  if (loading) return <div className="empty-state"><p>Loading medicines...</p></div>;

  return (
    <div>
      <div className="section-header">
        <h1 className="page-title" style={{ marginBottom: 0 }}>{t.medicines} 💊</h1>
        <button className="btn btn-primary btn-sm" onClick={() => { setError(''); setShowAdd(true); }}>+ Add</button>
      </div>

      {medicines.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">💊</div>
          <p className="empty-state-text">No medicines added yet</p>
          <button className="btn btn-primary btn-sm" style={{ marginTop: 16, width: 'auto' }}
                  onClick={() => setShowAdd(true)}>Add your first medicine</button>
        </div>
      ) : (
        medicines.map(med => {
          const medSchedules = schedulesByMed[med.id] || [];
          return (
            <div key={med.id} className="card">
              <div className="flex-between">
                <div>
                  <div className="card-title" style={{ fontSize: 18 }}>{med.name}</div>
                  {med.dosage && <p style={{ fontSize: 14, color: '#666' }}>💉 {med.dosage}</p>}
                  {med.instructions && <p style={{ fontSize: 13, color: '#999' }}>📝 {med.instructions}</p>}
                  {med.patientName && user.role === 'CAREGIVER' && (
                    <p style={{ fontSize: 12, color: '#1a73e8', marginTop: 4 }}>Patient: {med.patientName}</p>
                  )}
                </div>
                <span className={`badge ${med.isActive ? 'badge-success' : 'badge-danger'}`}>
                  {med.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>

              {medSchedules.length > 0 && (
                <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid #f0f0f0' }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#666', marginBottom: 4 }}>Schedules:</div>
                  <div className="chip-row" style={{ marginBottom: 0 }}>
                    {medSchedules.map(s => (
                      <span key={s.id} className="badge badge-info" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        ⏰ {s.timeOfDay?.slice(0, 5)} ({s.scheduleType === 'DAILY' ? 'Daily' : s.daysOfWeek})
                        <button
                          onClick={() => handleDeleteSchedule(s.id)}
                          style={{ background: 'none', border: 'none', color: '#c62828', cursor: 'pointer', fontWeight: 700 }}
                          title="Remove schedule"
                        >×</button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="action-buttons">
                <button className="btn btn-outline btn-sm" onClick={() => { setError(''); setShowSchedule(med.id); }}>
                  ⏰ Schedule
                </button>
                <button className="btn btn-outline btn-sm" onClick={() => openEdit(med)}>
                  ✏️ Edit
                </button>
                <button className="btn btn-sm" style={{ background: '#ffebee', color: '#c62828' }}
                        onClick={() => handleDeactivate(med.id)}>Remove</button>
              </div>
            </div>
          );
        })
      )}

      {/* Add Medicine Modal */}
      {showAdd && (
        <div className="modal-overlay" onClick={() => setShowAdd(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h3 className="modal-title">{t.addMedicine}</h3>
            {error && <div className="error-msg">{error}</div>}
            <form onSubmit={handleAdd}>
              {user.role === 'CAREGIVER' && (
                <div className="form-group">
                  <label className="form-label">Patient Phone Number</label>
                  <input className="form-input" type="tel" placeholder="Patient's phone"
                    value={form.patientPhoneNumber} onChange={e => setForm({ ...form, patientPhoneNumber: e.target.value })} required />
                </div>
              )}
              <div className="form-group">
                <label className="form-label">Medicine Name *</label>
                <input className="form-input" placeholder="e.g., Paracetamol"
                  value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Dosage</label>
                <input className="form-input" placeholder="e.g., 500mg"
                  value={form.dosage} onChange={e => setForm({ ...form, dosage: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Instructions</label>
                <input className="form-input" placeholder="e.g., Take after food"
                  value={form.instructions} onChange={e => setForm({ ...form, instructions: e.target.value })} />
              </div>
              <div className="action-buttons">
                <button className="btn btn-outline" type="button" onClick={() => setShowAdd(false)}>Cancel</button>
                <button className="btn btn-primary" type="submit">{t.addMedicine}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Medicine Modal */}
      {editingMed && (
        <div className="modal-overlay" onClick={() => setEditingMed(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h3 className="modal-title">{t.editMedicine}</h3>
            {error && <div className="error-msg">{error}</div>}
            <form onSubmit={handleEdit}>
              <div className="form-group">
                <label className="form-label">Medicine Name *</label>
                <input className="form-input" value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Dosage</label>
                <input className="form-input" value={form.dosage}
                  onChange={e => setForm({ ...form, dosage: e.target.value })} />
              </div>
              <div className="form-group">
                <label className="form-label">Instructions</label>
                <input className="form-input" value={form.instructions}
                  onChange={e => setForm({ ...form, instructions: e.target.value })} />
              </div>
              <div className="action-buttons">
                <button className="btn btn-outline" type="button" onClick={() => setEditingMed(null)}>Cancel</button>
                <button className="btn btn-primary" type="submit">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Schedule Modal */}
      {showSchedule && (
        <div className="modal-overlay" onClick={() => setShowSchedule(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h3 className="modal-title">Add Schedule ⏰</h3>
            {error && <div className="error-msg">{error}</div>}
            <form onSubmit={handleAddSchedule}>
              <div className="form-group">
                <label className="form-label">Schedule Type</label>
                <div className="chip-row">
                  <span className={`chip ${scheduleForm.scheduleType === 'DAILY' ? 'active' : ''}`}
                    onClick={() => setScheduleForm({ ...scheduleForm, scheduleType: 'DAILY' })}>Daily</span>
                  <span className={`chip ${scheduleForm.scheduleType === 'SPECIFIC_DAYS' ? 'active' : ''}`}
                    onClick={() => setScheduleForm({ ...scheduleForm, scheduleType: 'SPECIFIC_DAYS' })}>Specific Days</span>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Time</label>
                <input className="form-input" type="time" value={scheduleForm.timeOfDay}
                  onChange={e => setScheduleForm({ ...scheduleForm, timeOfDay: e.target.value })} required />
              </div>
              {scheduleForm.scheduleType === 'SPECIFIC_DAYS' && (
                <div className="form-group">
                  <label className="form-label">Days (comma-separated: MON,TUE,WED,...)</label>
                  <input className="form-input" placeholder="MON,WED,FRI"
                    value={scheduleForm.daysOfWeek}
                    onChange={e => setScheduleForm({ ...scheduleForm, daysOfWeek: e.target.value })} required />
                </div>
              )}
              <div className="action-buttons">
                <button className="btn btn-outline" type="button" onClick={() => setShowSchedule(null)}>Cancel</button>
                <button className="btn btn-primary" type="submit">Save Schedule</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
