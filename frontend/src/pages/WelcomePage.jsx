import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getT } from '../i18n/translations';
import InstallMedivo from '../components/InstallMedivo';

export default function WelcomePage() {
  const navigate = useNavigate();
  const { language, changeLanguage } = useAuth();
  const t = getT(language);

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      alignItems: 'center',
      background: 'linear-gradient(135deg, #e3f2fd 0%, #f0f4f8 100%)',
      padding: 24,
      textAlign: 'center',
    }}>
      <div style={{ maxWidth: 440, width: '100%' }}>
        <InstallMedivo compact />
        <div style={{ fontSize: 64, marginBottom: 12 }}>💊</div>
        <h1 style={{ fontSize: 36, fontWeight: 800, color: '#1a73e8', letterSpacing: 2, marginBottom: 8 }}>
          {t.appName}
        </h1>
        <p style={{ fontSize: 18, fontWeight: 600, color: '#1a1a2e', marginBottom: 8 }}>
          {t.welcomeTitle}
        </p>
        <p style={{ fontSize: 15, color: '#555', marginBottom: 28, lineHeight: 1.6 }}>
          {t.welcomeSubtitle}
        </p>

        {/* Language Picker */}
        <div className="card" style={{ marginBottom: 24, padding: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: '#666', marginBottom: 10 }}>
            🌐 Choose Language / भाषा / భాష
          </div>
          <div className="chip-row" style={{ justifyContent: 'center', marginBottom: 0 }}>
            <span className={`chip ${language === 'en' ? 'active' : ''}`} onClick={() => changeLanguage('en')}>
              English
            </span>
            <span className={`chip ${language === 'hi' ? 'active' : ''}`} onClick={() => changeLanguage('hi')}>
              हिन्दी
            </span>
            <span className={`chip ${language === 'te' ? 'active' : ''}`} onClick={() => changeLanguage('te')}>
              తెలుగు
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <button className="btn btn-primary" style={{ fontSize: 18, padding: 16 }}
                  onClick={() => navigate('/register')}>
            {t.getStarted}
          </button>
          <button className="btn btn-outline" style={{ fontSize: 18, padding: 14, background: 'white' }}
                  onClick={() => navigate('/login')}>
            {t.signIn}
          </button>
        </div>
      </div>
    </div>
  );
}
