import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useUpp } from '../context/UppContext';
import { getNotificaciones } from '../services/api';
import { LayoutDashboard, Bug, Users, MapPin, Syringe, Tags, Search, ShoppingCart, FileText, Radio, Bell, Fingerprint, LogOut, Menu, X, AlertTriangle, Shield, ClipboardList, ScanEye, Waypoints } from 'lucide-react';
import { cn } from '../utils/cn';

const Sidebar: React.FC<{ isOpen: boolean; setIsOpen: (o: boolean) => void }> = ({ isOpen, setIsOpen }) => {
  const { user, logout } = useAuth();
  const { selectedUpp } = useUpp();
  const navigate = useNavigate();
  const [noLeidas, setNoLeidas] = useState(0);

  useEffect(() => {
    const fetchNotifs = async () => {
      try { const res = await getNotificaciones(); setNoLeidas(res.data.noLeidas || 0); } catch { /* */ }
    };
    fetchNotifs();
    const interval = setInterval(fetchNotifs, 30000);
    return () => clearInterval(interval);
  }, []);

  const navItems = [
    ...(user?.rol === 'ADMIN' || user?.rol === 'SUPER_ADMIN' ? [
      { to: '/admin/usuarios',    icon: Users,  label: 'Admin Usuarios' },
      { to: '/admin/blockchain',  icon: Shield, label: 'Blockchain' },
    ] : []),
    { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/animales', icon: Bug, label: 'Animales' },
    ...(user?.rol === 'ADMIN' ? [{ to: '/propietarios', icon: Users, label: 'Propietarios' }] : []),
    { to: '/upps', icon: MapPin, label: 'UPPs' },
    { to: '/eventos', icon: Syringe, label: 'Eventos Sanitarios' },
    { to: '/control-ganadero', icon: ClipboardList, label: 'Control Ganadero' },
    { to: '/aretes', icon: Tags, label: 'Aretes' },
    { to: '/marketplace', icon: ShoppingCart, label: 'Marketplace' },
    { to: '/formularios', icon: FileText, label: 'SENASICA' },
    { to: '/iot', icon: Radio, label: 'IoT & Sensores' },
    { to: '/red-lora', icon: Waypoints, label: 'Red LoRa' },
    { to: '/biometria', icon: Fingerprint, label: 'Biometría & QR' },
    { to: '/notificaciones', icon: Bell, label: 'Notificaciones', badge: noLeidas },
    { to: '/busqueda', icon: Search, label: 'Búsqueda' },
    { to: '/cuarentena', icon: AlertTriangle, label: 'Cuarentenas' },
  ];

  const handleLogout = async () => { await logout(); navigate('/login'); };

  return (
    <>
      <div className={`fixed inset-0 bg-black/60 z-20 lg:hidden transition-opacity duration-300 ${isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`} onClick={() => setIsOpen(false)} />
      <aside className={`fixed top-0 left-0 z-30 h-full w-[280px] bg-stage text-white border-r border-white/5 transform transition-all duration-300 ease-in-out ${isOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'} lg:translate-x-0 lg:static lg:z-0 flex flex-col`}>
        {/* Logo */}
        <div className="p-5 border-b border-white/10">
          <div className="flex items-center justify-between">
            {user?.rol === 'PRODUCTOR' && selectedUpp ? (
              <NavLink to="/upps" onClick={() => setIsOpen(false)} className="flex items-center gap-2.5 min-w-0 glass-hover rounded-lg -m-1 p-1">
                <div className="w-9 h-9 rounded-xl bg-action text-white flex items-center justify-center shrink-0"><ScanEye size={19} /></div>
                <div className="min-w-0">
                  <h1 className="text-base font-bold text-white leading-none truncate">{selectedUpp.nombre}</h1>
                  <p className="text-[10px] text-slate-500 mt-0.5 font-mono truncate">{selectedUpp.claveUPP}</p>
                </div>
              </NavLink>
            ) : (
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-action text-white flex items-center justify-center"><ScanEye size={19} /></div>
                <div>
                  <h1 className="text-[15px] font-bold tracking-[0.16em] text-white leading-none">BIMAT</h1>
                  <p className="text-[10px] text-slate-500 mt-1">Unión Ganadera de Durango</p>
                </div>
              </div>
            )}
            <button onClick={() => setIsOpen(false)} className="lg:hidden text-slate-400 hover:text-white transition-colors p-1 shrink-0">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-2.5 py-3 space-y-0.5 overflow-y-auto">
          {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setIsOpen(false)}
              end={item.to === '/'}
              className={({ isActive }) => cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium glass-hover',
                isActive ? 'is-active text-white' : 'text-slate-400 hover:text-white'
              )}>
              <item.icon size={17} className="shrink-0" />
              <span className="flex-1 truncate">{item.label}</span>
              {'badge' in item && (item as any).badge > 0 && (
                <span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center pulse-glow">
                  {(item as any).badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* User */}
        <div className="p-3 border-t border-white/10">
          <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 transition-colors group">
            <div className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center text-sm font-semibold shrink-0">
              {user?.nombre?.[0]?.toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user?.nombre} {user?.apellidos}</p>
              <p className="text-[10px] text-slate-500 uppercase tracking-wide">{user?.rol}</p>
            </div>
            <button
              onClick={handleLogout}
              className="text-slate-500 hover:text-red-400 transition-colors p-1"
              title="Cerrar sesión">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export const TopBar: React.FC<{ onMenuClick: () => void }> = ({ onMenuClick }) => (
  <header className="bg-white/80 backdrop-blur-sm border-b border-slate-200 px-4 py-3 flex items-center gap-3 lg:hidden">
    <button onClick={onMenuClick} className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors">
      <Menu size={22} />
    </button>
    <div className="flex items-center gap-2">
      <div className="w-7 h-7 rounded-lg bg-action text-white flex items-center justify-center"><ScanEye size={16} /></div>
      <h1 className="text-sm font-bold tracking-[0.16em] text-slate-900">BIMAT</h1>
    </div>
  </header>
);

export default Sidebar;
