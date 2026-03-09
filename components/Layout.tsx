
import React from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { auth } from '../firebase';
import {
  LayoutDashboard,
  Calendar,
  Scissors,
  LogOut,
  Bot,
  Settings as SettingsIcon,
  Users as UsersIcon,
  ShieldAlert,
  Menu,
  X,
  PieChart,
  BarChart4,
  MessageSquare
} from 'lucide-react';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const handleLogout = () => auth.signOut().then(() => navigate('/login'));
  const isSuperAdmin = auth.currentUser?.email === 'admin@agendai.com';

  const navItems = isSuperAdmin ? [
    { path: '/superadmin', label: 'Empresas', icon: ShieldAlert },
    { path: '/reports', label: 'Relatórios Master', icon: PieChart },
  ] : [
    { path: '/', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/appointments', label: 'Agenda', icon: Calendar },
    { path: '/services', label: 'Serviços', icon: Scissors },
    { path: '/customers', label: 'Clientes (CRM)', icon: UsersIcon },
    { path: '/ai-chat', label: 'Chat IA', icon: Bot },
    { path: '/live-chat', label: 'Live Chat', icon: MessageSquare },
    { path: '/tenant-reports', label: 'Relatórios', icon: BarChart4 }, // Novo item
    { path: '/settings', label: 'Configurações', icon: SettingsIcon },
  ];

  const NavContent = () => (
    <>
      <div className="p-8 print:hidden">
        <h1 className="text-2xl font-black text-indigo-600 flex items-center gap-3 tracking-tight">
          <div className="bg-indigo-600 text-white p-2 rounded-xl">
            <Bot size={24} />
          </div>
          AgendAI
        </h1>
      </div>
      <nav className="flex-1 px-4 space-y-2 print:hidden">
        {isSuperAdmin && (
          <div className="px-4 py-2 text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Master Access</div>
        )}
        {navItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            onClick={() => setMobileMenuOpen(false)}
            className={`flex items-center gap-3 px-4 py-3.5 rounded-2xl transition-all group ${location.pathname === item.path
              ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100 font-bold'
              : 'text-slate-500 hover:bg-slate-50 hover:text-indigo-600'
              }`}
          >
            <item.icon size={20} className={location.pathname === item.path ? 'text-white' : 'group-hover:text-indigo-600'} />
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="p-4 border-t border-slate-100 print:hidden">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 w-full px-4 py-3.5 text-slate-500 hover:bg-red-50 hover:text-red-600 rounded-2xl transition-all font-bold"
        >
          <LogOut size={20} /> Sair do Sistema
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 font-sans selection:bg-indigo-100 selection:text-indigo-700">
      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 md:hidden print:hidden" onClick={() => setMobileMenuOpen(false)}>
          <div className="w-64 h-full bg-white flex flex-col animate-in slide-in-from-left duration-300" onClick={e => e.stopPropagation()}>
            <NavContent />
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="w-72 bg-white border-r border-slate-200 hidden md:flex flex-col shrink-0 print:hidden">
        <NavContent />
      </aside>

      {/* Main Area */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-20 bg-white border-b border-slate-200 flex items-center justify-between px-8 shrink-0 print:hidden">
          <button className="md:hidden p-2 text-slate-600" onClick={() => setMobileMenuOpen(true)}>
            <Menu size={24} />
          </button>

          <div className="hidden md:block">
            <h2 className="text-sm font-black text-slate-400 uppercase tracking-widest">
              {isSuperAdmin ? 'Master Dashboard' : 'Gestão do Estabelecimento'}
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-black text-slate-900 leading-none">{auth.currentUser?.displayName || 'Admin'}</p>
              <p className="text-[10px] text-slate-400 font-bold uppercase mt-1 tracking-tighter">
                {isSuperAdmin ? 'Plataforma Global' : (auth.currentUser?.email || 'Admin')}
              </p>
            </div>
            <div className="w-10 h-10 bg-indigo-50 border border-indigo-100 rounded-xl flex items-center justify-center text-indigo-600 font-black text-sm">
              {(auth.currentUser?.displayName || 'A').charAt(0)}
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 md:p-8 bg-[#F8FAFC] custom-scrollbar print:p-0 print:bg-white">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
};
