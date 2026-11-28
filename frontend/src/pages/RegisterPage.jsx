import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function RegisterPage() {
  const [form, setForm] = useState({
    phoneNumber: '', password: '', fullName: '', role: 'PATIENT', preferredLanguage: 'en'
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const update = (field, value) => setForm(prev => ({ ...prev, [field]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register(form);
      navigate('/');
    } catch (err) {
      const data = err.response?.data;
      if (data?.errors) {
        setError(Object.values(data.errors).join('. '));
      } else {
        setError(data?.message || 'Registration failed');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #e3f2fd 0%, #f0f4f8 100%)', padding: 20 }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>💊</div>
          <h1 style={{ fontSize: 32, fontWeight: 800, color: '#1a73e8' }}>MEDIVO</h1>
        </div>

        <div className="card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: 22, marginBottom: 20, textAlign: 'center' }}>Create Account</h2>

          {error && <div className="error-msg">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input className="form-input" placeholder="Enter your full name"
                value={form.fullName} onChange={(e) => update('fullName', e.target.value)} required />
            </div>

            <div className="form-group">
              <label className="form-label">Phone Number</label>
              <input className="form-input" type="tel" placeholder="10-digit phone number"
                value={form.phoneNumber} onChange={(e) => update('phoneNumber', e.target.value)}
                required maxLength={10} />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input className="form-input" type="password" placeholder="Minimum 6 characters"
                value={form.password} onChange={(e) => update('password', e.target.value)} required />
            </div>

            <div className="form-group">
              <label className="form-label">I am a</label>
              <div className="chip-row">
                <span className={`chip ${form.role === 'PATIENT' ? 'active' : ''}`}
                      onClick={() => update('role', 'PATIENT')}>🧑 Patient</span>
                <span className={`chip ${form.role === 'CAREGIVER' ? 'active' : ''}`}
                      onClick={() => update('role', 'CAREGIVER')}>👩‍⚕️ Caregiver</span>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Preferred Language</label>
              <select className="form-select" value={form.preferredLanguage}
                      onChange={(e) => update('preferredLanguage', e.target.value)}>
                <option value="en">English</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="te">తెలుగు (Telugu)</option>
              </select>
            </div>

            <button className="btn btn-primary" type="submit" disabled={loading}
                    style={{ marginTop: 8, fontSize: 18, padding: 14 }}>
              {loading ? 'Creating account...' : 'Register'}
            </button>
          </form>

          <p style={{ textAlign: 'center', marginTop: 20, fontSize: 14, color: '#666' }}>
            Already have an account? <Link to="/login" style={{ color: '#1a73e8', fontWeight: 600 }}>Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
