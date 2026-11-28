import axios from 'axios';

const API_BASE_URL = 'http://localhost:8080/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('medivo_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 responses globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('medivo_token');
      localStorage.removeItem('medivo_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// --- Auth ---
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
};

// --- User ---
export const userAPI = {
  getProfile: () => api.get('/users/me'),
  updateProfile: (data) => api.put('/users/me', data),
};

// --- Medicine ---
export const medicineAPI = {
  create: (data) => api.post('/medicines', data),
  list: () => api.get('/medicines'),
  get: (id) => api.get(`/medicines/${id}`),
  update: (id, data) => api.put(`/medicines/${id}`, data),
  deactivate: (id) => api.delete(`/medicines/${id}`),
};

// --- Schedule ---
export const scheduleAPI = {
  create: (data) => api.post('/schedules', data),
  list: () => api.get('/schedules'),
  listByMedicine: (medicineId) => api.get(`/schedules/medicine/${medicineId}`),
  deactivate: (id) => api.delete(`/schedules/${id}`),
};

// --- Dose ---
export const doseAPI = {
  getToday: () => api.get('/doses/today'),
  getPending: () => api.get('/doses/pending'),
  getHistory: (patientId, start, end) =>
    api.get('/doses/history', { params: { patientId, start, end } }),
  getDashboard: () => api.get('/doses/dashboard'),
  confirm: (data) => api.post('/doses/confirm', data),
  snooze: (data) => api.post('/doses/snooze', data),
  declareNotTaken: (data) => api.post('/doses/not-taken', data),
  skip: (data) => api.post('/doses/skip', data),
};

// --- Stock ---
export const stockAPI = {
  set: (data) => api.post('/stocks', data),
  list: () => api.get('/stocks'),
  getLowStock: () => api.get('/stocks/low-stock'),
};

// --- Caregiver ---
export const caregiverAPI = {
  invite: (data) => api.post('/caregivers/invite', data),
  getPending: () => api.get('/caregivers/pending'),
  accept: (linkId) => api.post(`/caregivers/${linkId}/accept`),
  reject: (linkId) => api.post(`/caregivers/${linkId}/reject`),
  revoke: (linkId) => api.delete(`/caregivers/${linkId}`),
  getLinks: () => api.get('/caregivers/links'),
};

// --- Reminder ---
export const reminderAPI = {
  getPreferences: () => api.get('/reminders/preferences'),
  updatePreferences: (data) => api.put('/reminders/preferences', data),
};

// --- Notification ---
export const notificationAPI = {
  getAll: () => api.get('/notifications'),
  getUnread: () => api.get('/notifications/unread'),
  getUnreadCount: () => api.get('/notifications/unread-count'),
  markRead: (id) => api.post(`/notifications/${id}/read`),
  markAllRead: () => api.post('/notifications/read-all'),
};

export default api;
