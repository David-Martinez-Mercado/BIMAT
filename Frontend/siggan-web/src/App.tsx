import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { UppProvider } from './context/UppContext';
import ToastContainer from './components/ui/ToastContainer';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import RegistroPage from './pages/RegistroPage';
import DashboardPage from './pages/DashboardPage';
import AnimalesPage from './pages/AnimalesPage';
import AnimalDetallePage from './pages/AnimalDetallePage';
import AnimalNuevoPage from './pages/AnimalNuevoPage';
import PropietariosPage from './pages/PropietariosPage';
import UPPsPage from './pages/UPPsPage';
import EventosPage from './pages/EventosPage';
import AretesPage from './pages/AretesPage';
import MarketplacePage from './pages/MarketplacePage';
import FormulariosPage from './pages/FormulariosPage';
import IoTPage from './pages/IoTPage';
import RedLoraPage from './pages/RedLoraPage';
import NotificacionesPage from './pages/NotificacionesPage';
import BiometriaPage from './pages/BiometriaPage';
import TrazabilidadPage from './pages/TrazabilidadPage';
import BusquedaPage from './pages/BusquedaPage';
import AdminUsuariosPage from './pages/AdminUsuariosPage';
import CuarentenaPage from './pages/CuarentenaPage';
import BlockchainAdminPage from './pages/BlockchainAdminPage';
import VerificarVacaPage from './pages/VerificarVacaPage';
import ControlGanaderoPage from './pages/ControlGanaderoPage';

const App: React.FC = () => (
  <AuthProvider>
    <ToastProvider>
      <UppProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/registro" element={<RegistroPage />} />
            <Route path="/trazabilidad/:arete" element={<TrazabilidadPage />} />
            <Route path="/verificar" element={<VerificarVacaPage />} />
            <Route path="/" element={<Layout />}>
              <Route index element={<DashboardPage />} />
              <Route path="admin/usuarios" element={<AdminUsuariosPage />} />
              <Route path="admin/blockchain" element={<BlockchainAdminPage />} />
              <Route path="animales" element={<AnimalesPage />} />
              <Route path="animales/nuevo" element={<AnimalNuevoPage />} />
              <Route path="animales/:id" element={<AnimalDetallePage />} />
              <Route path="propietarios" element={<PropietariosPage />} />
              <Route path="upps" element={<UPPsPage />} />
              <Route path="eventos" element={<EventosPage />} />
              <Route path="aretes" element={<AretesPage />} />
              <Route path="marketplace" element={<MarketplacePage />} />
              <Route path="formularios" element={<FormulariosPage />} />
              <Route path="iot" element={<IoTPage />} />
              <Route path="red-lora" element={<RedLoraPage />} />
              <Route path="notificaciones" element={<NotificacionesPage />} />
              <Route path="biometria" element={<BiometriaPage />} />
              <Route path="busqueda" element={<BusquedaPage />} />
              <Route path="cuarentena" element={<CuarentenaPage />} />
              <Route path="control-ganadero" element={<ControlGanaderoPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
        <ToastContainer />
      </UppProvider>
    </ToastProvider>
  </AuthProvider>
);

export default App;