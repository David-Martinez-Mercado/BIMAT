import React, { useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Sidebar, { TopBar } from './Sidebar';

const Layout: React.FC = () => {
  const { isAuthenticated, loading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // La sesión vive en cookie httpOnly — me() tarda un round-trip al backend al montar la
  // app, así que hay que esperar a que resuelva antes de decidir si redirige a /login
  // (si no, cada refresh mostraría un flash a /login incluso con sesión válida).
  if (loading) {
    return <div className="flex items-center justify-center h-screen text-slate-500">Cargando...</div>;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex h-screen bg-surface-canvas">
      <Sidebar isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopBar onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-[1600px] mx-auto p-4 md:p-5 lg:p-6 fade-up">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default Layout;
