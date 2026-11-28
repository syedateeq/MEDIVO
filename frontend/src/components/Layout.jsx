import { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { notificationAPI } from '../api';
import { getT } from '../i18n/translations';
import './Layout.css';

export default function Layout({ children }) {
  const { user, language, logout } = useAuth();
  const navigate = useNavigate();
  const isPatient = user?.role === 'PATIENT';
  const t = getT(language);

  const [unreadCount, setUnreadCount] = useState(0);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);

    notificationAPI.getUnreadCount()
      .then((res) => setUnreadCount(res.data?.unreadCount || 0))
      .catch(() => {});

    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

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
