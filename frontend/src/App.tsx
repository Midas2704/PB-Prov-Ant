import { BrowserRouter, Routes, Route, Outlet, useNavigate } from 'react-router-dom';
import api from './api/axios';
import ProtectedRoute from './components/ProtectedRoute';

import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import BillingPage from './pages/BillingPage';
import PaymentsPage from './pages/PaymentsPage';
import TreasuryPage from './pages/TreasuryPage';
import ClientsPage from './pages/ClientsPage';
import EmployeesPage from './pages/EmployeesPage';
import TasksPage from './pages/TasksPage';
import ProductivityPage from './pages/ProductivityPage';
import PayrollPage from './pages/PayrollPage';
import SuppliersPage from './pages/SuppliersPage';

// ─── SVG icon strings ─────────────────────────────────────────────────────────
const SVG = {
  home: `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>`,
  file: `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/></svg>`,
  chart: `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>`,
  vault: `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M12 9v2m0 2v2M9 12H7m10 0h-2"/></svg>`,
  users: `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  clip: `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect width="8" height="4" x="8" y="2" rx="1"/><path d="M12 11h4M12 16h4M8 11h.01M8 16h.01"/></svg>`,
  hammer: `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m15 12-8.5 8.5c-.83.83-2.17.83-3 0a2.12 2.12 0 0 1 0-3L12 9"/><path d="M17.64 15 22 10.64"/><path d="m20.91 11.7-1.25-1.25c-.6-.6-.93-1.4-.93-2.25v-.86L16 4.61v-.86c0-.84-.33-1.65-.93-2.25L13.82.25"/><path d="m10.6 7.36 4.4 4.4"/></svg>`,
  wallet: `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/></svg>`,
  truck: `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>`,
  logout: `<svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg>`,
  search: `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
  card: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/></svg>`,
};

// ─── NavLink Component ────────────────────────────────────────────────────────
const NavItem = ({ to, icon, label, navigate }: { to: string; icon: string; label: string; navigate: (p: string) => void }) => {
  const isActive = window.location.pathname === to;
  return (
    <a
      href={to}
      onClick={e => { e.preventDefault(); navigate(to); }}
      className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150
        ${isActive
          ? 'bg-[#ea580c] text-white shadow-sm shadow-orange-900/30'
          : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-100'}`}
    >
      <span className="shrink-0" dangerouslySetInnerHTML={{ __html: icon }} />
      <span className="truncate">{label}</span>
    </a>
  );
};

// ─── Section Divider ─────────────────────────────────────────────────────────
const SideSection = ({ label }: { label: string }) => (
  <p className="sidebar-section">{label}</p>
);

// ─── Main Layout ──────────────────────────────────────────────────────────────
const MainLayout = () => {
  const navigate = useNavigate();

  const userString = localStorage.getItem('user');
  const user = userString
    ? JSON.parse(userString)
    : { nombre_usuario: 'Usuario', nombre_perfil: 'Perfil' };
  const initials = (user.nombre_usuario || user.username || 'US').substring(0, 2).toUpperCase();

  const handleLogout = async () => {
    try { await api.post('/auth/logout'); } catch { /* ignore */ }
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex h-screen bg-slate-50 text-slate-800">
      {/* ─── Sidebar ─────────────────────────────────────────────── */}
      <aside className="w-[264px] bg-[#111111] flex flex-col fixed h-full z-20 border-r border-white/5">

        {/* Brand */}
        <div className="px-5 py-5 flex items-center gap-3 border-b border-white/8">
          <div className="w-8 h-8 rounded-lg bg-[#ea580c] flex items-center justify-center shrink-0"
            dangerouslySetInnerHTML={{ __html: SVG.card }} />
          <div>
            <p className="text-sm font-bold text-white leading-tight">Puertas Blindadas</p>
            <p className="text-[10px] text-white/30 leading-tight tracking-wide">ERP Financiero</p>
          </div>
        </div>

        {/* Nav links */}
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          <NavItem to="/" icon={SVG.home} label="Dashboard" navigate={navigate} />

          <SideSection label="Finanzas" />
          <NavItem to="/billing" icon={SVG.file} label="Ventas y Facturación" navigate={navigate} />
          <NavItem to="/payments" icon={SVG.chart} label="Pagos y Cobranzas" navigate={navigate} />
          <NavItem to="/treasury" icon={SVG.vault} label="Tesorería" navigate={navigate} />
          <NavItem to="/clients" icon={SVG.users} label="Clientes" navigate={navigate} />

          <SideSection label="Recursos Humanos" />
          <NavItem to="/employees" icon={SVG.users} label="Directorio de Personal" navigate={navigate} />
          <NavItem to="/tasks" icon={SVG.clip} label="Catálogo de Tarifas" navigate={navigate} />
          <NavItem to="/productivity" icon={SVG.hammer} label="Productividad Diaria" navigate={navigate} />
          <NavItem to="/payroll" icon={SVG.wallet} label="Nómina y Remuneraciones" navigate={navigate} />

          <SideSection label="Compras" />
          <NavItem to="/suppliers" icon={SVG.truck} label="Directorio de Proveedores" navigate={navigate} />
        </nav>

        {/* User footer */}
        <div className="p-3 border-t border-white/8">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="w-8 h-8 rounded-full bg-orange-500/15 text-orange-400 flex items-center justify-center text-xs font-bold shrink-0">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-zinc-300 truncate">{user.nombre_usuario || user.username}</p>
              <p className="text-[10px] text-zinc-500 truncate">{user.nombre_perfil || 'Usuario'}</p>
            </div>
            <button
              onClick={handleLogout}
              title="Cerrar sesión"
              className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-200 hover:bg-white/5 transition-colors"
              dangerouslySetInnerHTML={{ __html: SVG.logout }}
            />
          </div>
        </div>
      </aside>

      {/* ─── Content area ────────────────────────────────────────── */}
      <div className="flex-1 ml-[264px] flex flex-col h-full overflow-hidden">
        {/* Topbar */}
        <header className="h-14 flex items-center justify-between px-8 bg-white border-b border-slate-200 shrink-0">
          <div />
          <div className="flex items-center gap-3">
            {/* Search */}
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                dangerouslySetInnerHTML={{ __html: SVG.search }} />
              <input
                type="text"
                placeholder="Buscar…"
                className="h-8 w-52 pl-8 pr-3 rounded-lg border border-gray-200 bg-gray-50 text-xs text-gray-700 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-orange-400 transition-shadow"
              />
            </div>
            {/* Avatar */}
            <div className="w-8 h-8 rounded-full bg-orange-50 text-[#ea580c] flex items-center justify-center font-bold text-xs border border-orange-100 shrink-0">
              {initials}
            </div>
          </div>
        </header>

        {/* Page outlet */}
        <main className="flex-1 overflow-auto bg-slate-50 p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

// ─── App ──────────────────────────────────────────────────────────────────────
function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<MainLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/billing" element={<BillingPage />} />
            <Route path="/payments" element={<PaymentsPage />} />
            <Route path="/treasury" element={<TreasuryPage />} />
            <Route path="/clients" element={<ClientsPage />} />
            <Route path="/employees" element={<EmployeesPage />} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/productivity" element={<ProductivityPage />} />
            <Route path="/payroll" element={<PayrollPage />} />
            <Route path="/suppliers" element={<SuppliersPage />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
