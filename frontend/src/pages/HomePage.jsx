import { useAuth } from '../context/AuthContext';
import PatientDashboard from './PatientDashboard';
import CaregiverDashboard from './CaregiverDashboard';

export default function HomePage() {
  const { user } = useAuth();
  if (user?.role === 'CAREGIVER') return <CaregiverDashboard />;
  return <PatientDashboard />;
}
