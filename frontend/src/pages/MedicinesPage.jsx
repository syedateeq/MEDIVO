import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { medicineAPI, scheduleAPI } from '../api';
import { getT } from '../i18n/translations';
import { formatTime24 } from '../utils/time';

const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const SUGGESTED_TIMES = ['08:00', '14:00', '20:00', '22:00', '12:00', '06:00'];

function TimePicker24({ value, onChange }) {
  const [hr, min] = (value || '08:00').split(':');
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1 }}>
      <select
        className="form-input"
        aria-label="Hour"
        value={hr || '08'}
        onChange={e => onChange(`${e.target.value}:${min || '00'}`)}
      >
        {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map(h => (
          <option key={h} value={h}>{h}</option>
        ))}
      </select>
      <span style={{ fontWeight: 700, fontSize: 18 }}>:</span>
      <select
        className="form-input"
        aria-label="Minute"
        value={min || '00'}
        onChange={e => onChange(`${hr || '08'}:${e.target.value}`)}
      >
        {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')).map(m => (
          <option key={m} value={m}>{m}</option>
        ))}
      </select>
    </div>
  );
}

export default function MedicinesPage() {
  const { user, language } = useAuth();
  const t = getT(language);

  const [medicines, setMedicines] = useState([]);
  const [schedulesByMed, setSchedulesByMed] = useState({});
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editingMed, setEditingMed] = useState(null);
  const [showSchedule, setShowSchedule] = useState(null);
  const [editingSchedule, setEditingSchedule] = useState(null);

  const [form, setForm] = useState({ patientPhoneNumber: '', name: '', dosage: '', instructions: '' });
  const [scheduleForm, setScheduleForm] = useState({
    scheduleType: 'DAILY',
    timesOfDay: ['08:00'],
    selectedDays: [],
  });
  const [editScheduleForm, setEditScheduleForm] = useState({
    scheduleType: 'DAILY',
    timeOfDay: '08:00',
    selectedDays: [],
  });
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
      for (const medId of Object.keys(grouped)) {
        grouped[medId].sort((a, b) => (a.timeOfDay || '').localeCompare(b.timeOfDay || ''));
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

  const openAddSchedule = (medicineId) => {
    setError('');
    setScheduleForm({
      scheduleType: 'DAILY',
      timesOfDay: ['08:00'],
      selectedDays: [],
    });
    setShowSchedule(medicineId);
  };

  const handleAddTimeSlot = () => {
    const next = SUGGESTED_TIMES.find(t => !scheduleForm.timesOfDay.includes(t)) || '12:00';
    setScheduleForm({
      ...scheduleForm,
      timesOfDay: [...scheduleForm.timesOfDay, next],
    });
  };

  const handleRemoveTimeSlot = (index) => {
    if (scheduleForm.timesOfDay.length <= 1) return;
    setScheduleForm({
      ...scheduleForm,
      timesOfDay: scheduleForm.timesOfDay.filter((_, idx) => idx !== index),
    });
  };

  const handleTimeSlotChange = (index, newTime) => {
    const updated = [...scheduleForm.timesOfDay];
    updated[index] = newTime;
    setScheduleForm({ ...scheduleForm, timesOfDay: updated });
  };

  const toggleDay = (day, isEdit = false) => {
    if (isEdit) {
      const exists = editScheduleForm.selectedDays.includes(day);
      const nextDays = exists
        ? editScheduleForm.selectedDays.filter(d => d !== day)
        : WEEKDAYS.filter(d => d === day || editScheduleForm.selectedDays.includes(d));
      setEditScheduleForm({ ...editScheduleForm, selectedDays: nextDays });
    } else {
      const exists = scheduleForm.selectedDays.includes(day);
      const nextDays = exists
        ? scheduleForm.selectedDays.filter(d => d !== day)
        : WEEKDAYS.filter(d => d === day || scheduleForm.selectedDays.includes(d));
      setScheduleForm({ ...scheduleForm, selectedDays: nextDays });
    }
  };

  const handleAddSchedule = async (e) => {
    e.preventDefault();
    setError('');

    const uniqueTimes = new Set(scheduleForm.timesOfDay);
    if (uniqueTimes.size !== scheduleForm.timesOfDay.length) {
      setError('Duplicate times selected. Please choose distinct times.');
      return;
    }

    if (scheduleForm.scheduleType === 'SPECIFIC_DAYS' && scheduleForm.selectedDays.length === 0) {
      setError('Please select at least one day of the week.');
      return;
    }

    try {
      await scheduleAPI.createBatch({
        medicineId: showSchedule,
        scheduleType: scheduleForm.scheduleType,
        timesOfDay: scheduleForm.timesOfDay,
        daysOfWeek: scheduleForm.scheduleType === 'SPECIFIC_DAYS'
          ? scheduleForm.selectedDays.join(',')
          : null,
      });
      setShowSchedule(null);
      setScheduleForm({ scheduleType: 'DAILY', timesOfDay: ['08:00'], selectedDays: [] });
      loadMedicines();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add schedule');
    }
  };

  const openEditSchedule = (schedule) => {
    setError('');
    setEditScheduleForm({
      scheduleType: schedule.scheduleType,
      timeOfDay: formatTime24(schedule.timeOfDay) || '08:00',
      selectedDays: schedule.daysOfWeek
        ? schedule.daysOfWeek.split(',').map(d => d.trim().toUpperCase()).filter(Boolean)
        : [],
    });
    setEditingSchedule(schedule);
  };

  const handleUpdateSchedule = async (e) => {
    e.preventDefault();
    setError('');

    if (editScheduleForm.scheduleType === 'SPECIFIC_DAYS' && editScheduleForm.selectedDays.length === 0) {
      setError('Please select at least one day of the week.');
      return;
    }

    try {
      await scheduleAPI.update(editingSchedule.id, {
        scheduleType: editScheduleForm.scheduleType,
        timeOfDay: editScheduleForm.timeOfDay,
        daysOfWeek: editScheduleForm.scheduleType === 'SPECIFIC_DAYS'
          ? editScheduleForm.selectedDays.join(',')
          : null,
      });
      setEditingSchedule(null);
      loadMedicines();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update schedule');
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
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#666', marginBottom: 4 }}>
                    Schedules ({medSchedules.length}):
                  </div>
                  <div className="chip-row" style={{ marginBottom: 0 }}>
                    {medSchedules.map(s => (
                      <span key={s.id} className="badge badge-info" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        ⏰ {formatTime24(s.timeOfDay)} ({s.scheduleType === 'DAILY' ? 'Daily' : s.daysOfWeek})
                        <button
                          type="button"
                          onClick={() => openEditSchedule(s)}
                          style={{ background: 'none', border: 'none', color: '#1565c0', cursor: 'pointer', fontSize: 12, padding: 0 }}
                          title="Edit schedule"
                        >✏️</button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSchedule(s.id)}
                          style={{ background: 'none', border: 'none', color: '#c62828', cursor: 'pointer', fontWeight: 700, padding: 0 }}
                          title="Remove schedule"
                        >×</button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="action-buttons">
                <button className="btn btn-outline btn-sm" onClick={() => openAddSchedule(med.id)}>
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

      {/* Add Multiple Schedules Modal */}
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

              {scheduleForm.scheduleType === 'SPECIFIC_DAYS' && (
                <div className="form-group">
                  <label className="form-label">Select Days</label>
                  <div className="chip-row">
                    {WEEKDAYS.map(day => (
                      <span
                        key={day}
                        className={`chip ${scheduleForm.selectedDays.includes(day) ? 'active' : ''}`}
                        onClick={() => toggleDay(day, false)}
                      >
                        {day}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Intake Times (24-hour HH:mm)</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {scheduleForm.timesOfDay.map((timeVal, idx) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <TimePicker24
                        value={timeVal}
                        onChange={(newVal) => handleTimeSlotChange(idx, newVal)}
                      />
                      {scheduleForm.timesOfDay.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ background: '#ffebee', color: '#c62828', width: 'auto', padding: '8px 12px' }}
                          onClick={() => handleRemoveTimeSlot(idx)}
                          title="Remove time"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ marginTop: 10 }}
                  onClick={handleAddTimeSlot}
                >
                  + Add Another Time
                </button>
              </div>

              <div className="action-buttons">
                <button className="btn btn-outline" type="button" onClick={() => setShowSchedule(null)}>Cancel</button>
                <button className="btn btn-primary" type="submit">
                  Save {scheduleForm.timesOfDay.length > 1 ? `${scheduleForm.timesOfDay.length} Schedules` : 'Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Individual Schedule Modal */}
      {editingSchedule && (
        <div className="modal-overlay" onClick={() => setEditingSchedule(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h3 className="modal-title">Edit Schedule ⏰</h3>
            {error && <div className="error-msg">{error}</div>}
            <form onSubmit={handleUpdateSchedule}>
              <div className="form-group">
                <label className="form-label">Schedule Type</label>
                <div className="chip-row">
                  <span className={`chip ${editScheduleForm.scheduleType === 'DAILY' ? 'active' : ''}`}
                    onClick={() => setEditScheduleForm({ ...editScheduleForm, scheduleType: 'DAILY' })}>Daily</span>
                  <span className={`chip ${editScheduleForm.scheduleType === 'SPECIFIC_DAYS' ? 'active' : ''}`}
                    onClick={() => setEditScheduleForm({ ...editScheduleForm, scheduleType: 'SPECIFIC_DAYS' })}>Specific Days</span>
                </div>
              </div>

              {editScheduleForm.scheduleType === 'SPECIFIC_DAYS' && (
                <div className="form-group">
                  <label className="form-label">Select Days</label>
                  <div className="chip-row">
                    {WEEKDAYS.map(day => (
                      <span
                        key={day}
                        className={`chip ${editScheduleForm.selectedDays.includes(day) ? 'active' : ''}`}
                        onClick={() => toggleDay(day, true)}
                      >
                        {day}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Time (24-hour HH:mm)</label>
                <TimePicker24
                  value={editScheduleForm.timeOfDay}
                  onChange={(newVal) => setEditScheduleForm({ ...editScheduleForm, timeOfDay: newVal })}
                />
              </div>

              <div className="action-buttons">
                <button className="btn btn-outline" type="button" onClick={() => setEditingSchedule(null)}>Cancel</button>
                <button className="btn btn-primary" type="submit">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
