import { Navigate, Outlet } from 'react-router-dom';

const ProtectedRoute = () => {
  // Validación básica: verificamos si existe un token en el localStorage.
  // En una app real más robusta, aquí podríamos usar un AuthContext.
  const token = localStorage.getItem('token');

  if (!token) {
    // Si no hay token, redirigimos al Login de forma silenciosa
    return <Navigate to="/login" replace />;
  }

  // Si hay token, renderizamos las rutas hijas (Outlet)
  return <Outlet />;
};

export default ProtectedRoute;
