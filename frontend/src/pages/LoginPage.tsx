import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';

// Tipado para la respuesta de la API de Login
interface LoginResponse {
  success: boolean;
  message: string;
  data: {
    token: string;
    expira_en: string;
    usuario: {
      id_usuario: number;
      username: string;
      nombre_usuario: string;
      correo: string;
      id_perfil: number;
      nombre_perfil: string | null;
      permisos: string[];
    };
  };
}

const LoginPage = () => {
  const navigate = useNavigate();

  // Estados para el formulario
  const [identificador, setIdentificador] = useState('');
  const [password, setPassword] = useState('');

  // Estados para UI
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const response = await api.post<LoginResponse>('/auth/login', {
        identificador,
        password,
      });

      const data = response.data;

      if (data.success) {
        localStorage.setItem('token', data.data.token);
        localStorage.setItem('user', JSON.stringify(data.data.usuario));
        navigate('/', { replace: true });
      }
    } catch (error: any) {
      console.error('Error en login:', error);
      if (error.response && error.response.data && error.response.data.message) {
        setErrorMsg(error.response.data.message);
      } else {
        setErrorMsg('Error de conexión con el servidor. Intente nuevamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  // ── Acceso Demo (sin backend) ──────────────────────────────────────────
  const handleDemoAccess = () => {
    const mockUser = {
      id_usuario: 1,
      username: 'demo',
      nombre_usuario: 'Usuario Demo',
      correo: 'demo@puertasblindadas.cl',
      id_perfil: 1,
      nombre_perfil: 'Administrador',
      permisos: ['all'],
    };
    localStorage.setItem('token', 'DEMO_TOKEN_NO_BACKEND');
    localStorage.setItem('user', JSON.stringify(mockUser));
    window.location.href = '/';
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100">
      <div className="w-full max-w-md p-8 space-y-6 bg-white rounded-xl shadow-lg">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900">Puertas Blindadas</h1>
          <p className="mt-2 text-sm text-gray-600">Sistema ERP - Módulo Finanzas</p>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleLogin}>
          <div className="space-y-4">
            <div>
              <label htmlFor="identificador" className="block text-sm font-medium text-gray-700">Usuario o Correo</label>
              <input
                id="identificador"
                type="text"
                required
                value={identificador}
                onChange={(e) => setIdentificador(e.target.value)}
                className="w-full px-3 py-2 mt-1 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                placeholder="admin"
                disabled={loading}
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">Contraseña</label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 mt-1 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                placeholder="••••••••"
                disabled={loading}
              />
            </div>
          </div>

          {/* Mensaje de error dinámico */}
          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md">
              <p className="text-sm text-red-600 text-center font-medium">{errorMsg}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-blue-400 disabled:cursor-not-allowed flex justify-center items-center"
          >
            {loading ? (
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            ) : null}
            {loading ? 'Verificando...' : 'Iniciar Sesión'}
          </button>

          {/* ── Separador ── */}
          <div className="flex items-center gap-3 my-1">
            <hr className="flex-1 border-gray-200" />
            <span className="text-xs text-gray-400 font-medium">o</span>
            <hr className="flex-1 border-gray-200" />
          </div>

          {/* ── Botón Acceso Demo ── */}
          <button
            type="button"
            onClick={handleDemoAccess}
            className="w-full px-4 py-2.5 text-sm font-semibold text-[#ea580c] bg-orange-50 border border-orange-200 rounded-md hover:bg-orange-100 active:scale-95 transition-all flex items-center justify-center gap-2"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" /><polyline points="10 17 15 12 10 7" /><line x1="15" x2="3" y1="12" y2="12" /></svg>
            Entrar en modo Demo (sin backend)
          </button>
        </form>
      </div>
    </div>
  );
};

export default LoginPage;
