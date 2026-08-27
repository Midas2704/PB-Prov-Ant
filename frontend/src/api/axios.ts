// src/api/axios.ts
// ============================================================
// Instancia Axios global del Frontend
// baseURL apunta al backend PB-Finanzas (pb_finanzas_rrhh)
// ============================================================
import axios from 'axios';
import { setupMockAdapter } from './mockAdapter';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Inicializar Modo Demo si el token es DEMO_TOKEN_NO_BACKEND
if (localStorage.getItem('token') === 'DEMO_TOKEN_NO_BACKEND') {
  setupMockAdapter(api);
}

// Interceptor de Peticiones (Request)
// Inyecta el token JWT en cada petición saliente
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

// Interceptor de Respuestas (Response)
// Maneja errores globales, específicamente el 401 (No Autorizado)
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    const status = error.response?.status;

    if (status === 401) {
      // Token expirado o inválido — limpiar sesión y redirigir
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login?session_expired=true';
      }
    }

    if (status === 403) {
      // Sin permisos — no redirigir, el componente manejará el error
      console.warn('[axios] 403 Forbidden:', error.config?.url);
    }

    return Promise.reject(error);
  }
);

export default api;
