import { createContext, useContext, useState, useEffect } from 'react';
import { authAPI, userAPI } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [language, setLanguage] = useState(() => localStorage.getItem('medivo_lang') || 'en');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedToken = localStorage.getItem('medivo_token');
    const savedUser = localStorage.getItem('medivo_user');
    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(JSON.parse(savedUser));
      userAPI.getProfile()
        .then((res) => {
          if (res.data?.preferredLanguage) {
            setLanguage(res.data.preferredLanguage);
            localStorage.setItem('medivo_lang', res.data.preferredLanguage);
          }
        })
        .catch(() => {});
    }
    setLoading(false);
  }, []);

  const changeLanguage = (lang) => {
    setLanguage(lang);
    localStorage.setItem('medivo_lang', lang);
  };

  const login = async (phoneNumber, password) => {
    const res = await authAPI.login({ phoneNumber, password });
    const data = res.data;
    localStorage.setItem('medivo_token', data.token);
    localStorage.setItem('medivo_user', JSON.stringify(data));
    setToken(data.token);
    setUser(data);
    try {
      const profileRes = await userAPI.getProfile();
      if (profileRes.data?.preferredLanguage) {
        changeLanguage(profileRes.data.preferredLanguage);
      }
    } catch {}
    return data;
  };

  const register = async (formData) => {
    const res = await authAPI.register(formData);
    const data = res.data;
    localStorage.setItem('medivo_token', data.token);
    localStorage.setItem('medivo_user', JSON.stringify(data));
    if (formData.preferredLanguage) {
      changeLanguage(formData.preferredLanguage);
    }
    setToken(data.token);
    setUser(data);
    return data;
  };

  const logout = () => {
    localStorage.removeItem('medivo_token');
    localStorage.removeItem('medivo_user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, language, changeLanguage, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
