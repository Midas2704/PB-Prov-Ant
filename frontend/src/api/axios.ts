import axios from 'axios';
import { setupMockAdapter } from './mockAdapter';
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});
if (localStorage.getItem('token') === 'DEMO_TOKEN_NO_BACKEND') {
  setupMockAdapter(api);
}
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    const status = error.response?.status;
    if (status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login?session_expired=true';
      }
    }
    if (status === 403) {
      console.warn('[axios] 403 Forbidden:', error.config?.url);
    }
    return Promise.reject(error);
  }
);
export default api;
