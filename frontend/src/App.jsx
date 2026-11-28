import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import WelcomePage from './pages/WelcomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import HomePage from './pages/HomePage';
import MedicinesPage from './pages/MedicinesPage';
import DosesPage from './pages/DosesPage';
import CaregiverDashboard from './pages/CaregiverDashboard';
import StockPage from './pages/StockPage';
import SettingsPage from './pages/SettingsPage';
import NotificationsPage from './pages/NotificationsPage';

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/welcome" element={user ? <Navigate to="/" replace /> : <WelcomePage />} />
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route path="/register" element={user ? <Navigate to="/" replace /> : <RegisterPage />} />

      <Route path="/" element={user ? <ProtectedRoute><Layout><HomePage /></Layout></ProtectedRoute> : <Navigate to="/welcome" replace />} />
      <Route path="/medicines" element={<ProtectedRoute><Layout><MedicinesPage /></Layout></ProtectedRoute>} />
      <Route path="/doses" element={<ProtectedRoute><Layout><DosesPage /></Layout></ProtectedRoute>} />
      <Route path="/dashboard" element={<ProtectedRoute><Layout><CaregiverDashboard /></Layout></ProtectedRoute>} />
      <Route path="/stock" element={<ProtectedRoute><Layout><StockPage /></Layout></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><Layout><SettingsPage /></Layout></ProtectedRoute>} />
      <Route path="/notifications" element={<ProtectedRoute><Layout><NotificationsPage /></Layout></ProtectedRoute>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
