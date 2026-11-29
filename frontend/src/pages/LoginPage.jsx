import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getServerUrl, setServerUrl } from '../api';
import { isNativePlatform } from '../utils/nativeNotifications';

export default function LoginPage() {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverInput, setServerInput] = useState(getServerUrl());
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await login(phone, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #e3f2fd 0%, #f0f4f8 100%)', padding: 20 }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>💊</div>
          <h1 style={{ fontSize: 32, fontWeight: 800, color: '#1a73e8', letterSpacing: 2 }}>MEDIVO</h1>
          <p style={{ color: '#666', fontSize: 14 }}>Your smart medicine reminder</p>
        </div>

        <div className="card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: 22, marginBottom: 20, textAlign: 'center' }}>Welcome Back</h2>

          {error && <div className="error-msg">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Phone Number</label>
              <input
                className="form-input"
                type="tel"
                placeholder="Enter 10-digit phone number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                maxLength={10}
                style={{ fontSize: 18 }}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <input
                className="form-input"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                style={{ fontSize: 18 }}
              />
            </div>

            <button className="btn btn-primary" type="submit" disabled={loading}
                    style={{ marginTop: 8, fontSize: 18, padding: 14 }}>
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p style={{ textAlign: 'center', marginTop: 20, fontSize: 14, color: '#666' }}>
            Don't have an account? <Link to="/register" style={{ color: '#1a73e8', fontWeight: 600 }}>Register here</Link>
          </p>

          {isNativePlatform() && (
            <div style={{ marginTop: 14, textAlign: 'center' }}>
              <button
                type="button"
                onClick={() => setShowServerConfig((s) => !s)}
                style={{ background: 'none', border: 'none', color: '#666', fontSize: 12, textDecoration: 'underline', cursor: 'pointer' }}
              >
                {showServerConfig ? 'Hide Server URL' : `Backend: ${getServerUrl()}`}
              </button>
              {showServerConfig && (
                <div style={{ marginTop: 8, display: 'flex', gap: 6 }}>
                  <input
                    className="form-input"
                    value={serverInput}
                    onChange={(e) => setServerInput(e.target.value)}
                    placeholder="https://medivo-kgvp.onrender.com"
                    style={{ fontSize: 13, padding: '8px 10px' }}
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ width: 'auto' }}
                    onClick={() => {
                      setServerUrl(serverInput);
                      setShowServerConfig(false);
                    }}
                  >
                    Save
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
