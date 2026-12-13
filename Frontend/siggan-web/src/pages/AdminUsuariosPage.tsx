import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  getUsuariosPendientes, getUsuarios, aprobarUsuario, suspenderUsuario, reactivarUsuario,
  crearAdmin as crearAdminApi, eliminarAdmin as eliminarAdminApi, verDocumentoUrl,
  getUppsPendientes, aprobarUpp as aprobarUppApi, rechazarUpp as rechazarUppApi,
} from '../services/api';
import { UserCheck, UserX, Users, Clock, ShieldAlert, Search, RefreshCw, FileText, ChevronDown, ChevronUp, MapPin, XCircle } from 'lucide-react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge, { BadgeVariant } from '../components/ui/Badge';
import Alert from '../components/ui/Alert';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Tabs from '../components/ui/Tabs';
import KPIWidget, { KPIAccent } from '../components/ui/KPIWidget';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { cn } from '../utils/cn';

const ESTATUS_VARIANT: Record<string, BadgeVariant> = {
  PENDIENTE: 'warning',
  ACTIVO: 'success',
  SUSPENDIDO_TEMPORAL: 'danger',
  SUSPENDIDO_DEFINITIVO: 'danger',
};
const ROL_VARIANT: Record<string, BadgeVariant> = {
  SUPER_ADMIN: 'primary',
  ADMIN: 'info',
  MVZ: 'success',
  PRODUCTOR: 'neutral',
  SINIIGA: 'accent',
  UNION_GANADERA: 'accent',
  JUEZ: 'accent',
};

const AdminUsuariosPage: React.FC = () => {
  const { user } = useAuth();
  const [tab, setTab] = useState<'pendientes' | 'todos' | 'upps' | 'crear'>('pendientes');
  const [usuarios, setUsuarios] = useState<any[]>([]);
  const [pendientes, setPendientes] = useState<any[]>([]);
  const [uppsPendientes, setUppsPendientes] = useState<any[]>([]);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [filtroRol, setFiltroRol] = useState('');
  const [filtroEstatus, setFiltroEstatus] = useState('');
  const [buscar, setBuscar] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  // Crear admin
  const [newEmail, setNewEmail] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newNombre, setNewNombre] = useState('');
  const [newApellidos, setNewApellidos] = useState('');
  const [newTel, setNewTel] = useState('');

  // Suspender modal
  const [suspendModal, setSuspendModal] = useState<{ id: string; nombre: string } | null>(null);
  const [motivo, setMotivo] = useState('');
  const [tipoSusp, setTipoSusp] = useState<'TEMPORAL' | 'DEFINITIVO'>('TEMPORAL');

  // Eliminar admin
  const [eliminarTarget, setEliminarTarget] = useState<{ id: string; nombre: string } | null>(null);

  // Rechazar UPP
  const [rechazarUppModal, setRechazarUppModal] = useState<{ id: string; nombre: string } | null>(null);
  const [motivoRechazoUpp, setMotivoRechazoUpp] = useState('');

  const fetchPendientes = async () => {
    try { const r = await getUsuariosPendientes(); setPendientes(r.data.pendientes || []); } catch {}
  };
  const fetchUppsPendientes = async () => {
    try { const r = await getUppsPendientes(); setUppsPendientes(r.data || []); } catch {}
  };
  const fetchUsuarios = async () => {
    try {
      const params: any = {};
      if (filtroRol) params.rol = filtroRol;
      if (filtroEstatus) params.estatus = filtroEstatus;
      if (buscar) params.buscar = buscar;
      const r = await getUsuarios(params);
      setUsuarios(r.data.usuarios || []);
    } catch {}
  };

  useEffect(() => { fetchPendientes(); fetchUsuarios(); fetchUppsPendientes(); }, []);
  useEffect(() => { fetchUsuarios(); }, [filtroRol, filtroEstatus]);

  const aprobar = async (id: string) => {
    setMsg(''); setError('');
    try {
      const r = await aprobarUsuario(id);
      setMsg(r.data.mensaje);
      fetchPendientes(); fetchUsuarios();
    } catch (e: any) { setError(e.response?.data?.error || 'Error'); }
  };

  const suspender = async () => {
    if (!suspendModal) return;
    if (motivo.length < 10) { setError('Motivo mínimo 10 caracteres'); return; }
    setMsg(''); setError('');
    try {
      const r = await suspenderUsuario(suspendModal.id, motivo, tipoSusp);
      setMsg(r.data.mensaje);
      setSuspendModal(null); setMotivo(''); setTipoSusp('TEMPORAL');
      fetchPendientes(); fetchUsuarios();
    } catch (e: any) { setError(e.response?.data?.error || 'Error'); }
  };

  const reactivar = async (id: string) => {
    setMsg(''); setError('');
    try {
      const r = await reactivarUsuario(id);
      setMsg(r.data.mensaje);
      fetchUsuarios();
    } catch (e: any) { setError(e.response?.data?.error || 'Error'); }
  };

  const crearAdmin = async () => {
    if (!newEmail || !newPass || !newNombre || !newApellidos) { setError('Todos los campos obligatorios'); return; }
    setMsg(''); setError('');
    try {
      const r = await crearAdminApi({ email: newEmail, password: newPass, nombre: newNombre, apellidos: newApellidos, telefono: newTel });
      setMsg(r.data.mensaje);
      setNewEmail(''); setNewPass(''); setNewNombre(''); setNewApellidos(''); setNewTel('');
      fetchUsuarios();
    } catch (e: any) { setError(e.response?.data?.error || 'Error'); }
  };

  const eliminarAdmin = async () => {
    if (!eliminarTarget) return;
    try {
      const r = await eliminarAdminApi(eliminarTarget.id);
      setMsg(r.data.mensaje);
      setEliminarTarget(null);
      fetchUsuarios();
    } catch (e: any) { setError(e.response?.data?.error || 'Error'); }
  };

  const aprobarUpp = async (id: string) => {
    setMsg(''); setError('');
    try {
      const r = await aprobarUppApi(id);
      setMsg(r.data.mensaje);
      fetchUppsPendientes();
    } catch (e: any) { setError(e.response?.data?.error || 'Error'); }
  };

  const rechazarUpp = async () => {
    if (!rechazarUppModal) return;
    setMsg(''); setError('');
    try {
      const r = await rechazarUppApi(rechazarUppModal.id, motivoRechazoUpp || undefined);
      setMsg(r.data.mensaje);
      setRechazarUppModal(null); setMotivoRechazoUpp('');
      fetchUppsPendientes();
    } catch (e: any) { setError(e.response?.data?.error || 'Error'); }
  };

  const totalUsuarios = usuarios.length;
  const totalActivos = usuarios.filter(u => u.estatus === 'ACTIVO').length;
  const totalSuspendidos = usuarios.filter(u => u.estatus === 'SUSPENDIDO_TEMPORAL' || u.estatus === 'SUSPENDIDO_DEFINITIVO').length;

  const UserCard = ({ u, showActions = true }: { u: any; showActions?: boolean }) => {
    const isExpanded = expanded === u.id;
    return (
      <Card padding="none" className="overflow-hidden">
        <div className="flex items-center gap-4 p-4 cursor-pointer hover:bg-slate-50 transition-colors" onClick={() => setExpanded(isExpanded ? null : u.id)}>
          <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700 font-bold text-sm shrink-0">
            {u.nombre?.[0]}{u.apellidos?.[0]}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm text-slate-800">{u.nombre} {u.apellidos}</p>
            <p className="text-xs text-slate-500">{u.email}</p>
          </div>
          <Badge variant={ROL_VARIANT[u.rol] || 'neutral'}>{u.rol}</Badge>
          <Badge variant={ESTATUS_VARIANT[u.estatus] || 'neutral'}>{u.estatus}</Badge>
          {isExpanded ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
        </div>

        {isExpanded && (
          <div className="border-t border-slate-100 px-4 py-3 bg-slate-50 space-y-3">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
              {u.telefono && <div><span className="text-slate-500 text-xs">Teléfono</span><p>{u.telefono}</p></div>}
              {u.rfc && <div><span className="text-slate-500 text-xs">RFC</span><p className="font-mono text-xs">{u.rfc}</p></div>}
              {u.curp && <div><span className="text-slate-500 text-xs">CURP</span><p className="font-mono text-xs">{u.curp}</p></div>}
              {u.municipio && <div><span className="text-slate-500 text-xs">Municipio</span><p>{u.municipio}</p></div>}
              {u.cedulaProfesional && <div><span className="text-slate-500 text-xs">Cédula</span><p>{u.cedulaProfesional}</p></div>}
              {u.credencialSenasica && <div><span className="text-slate-500 text-xs">SENASICA</span><p>{u.credencialSenasica}</p></div>}
              {u.ddr && <div><span className="text-slate-500 text-xs">DDR</span><p>{u.ddr}</p></div>}
              <div><span className="text-slate-500 text-xs">Registrado</span><p>{new Date(u.createdAt).toLocaleDateString('es-MX')}</p></div>
              {u.motivoSuspension && <div className="md:col-span-3"><span className="text-slate-500 text-xs">Motivo suspensión</span><p className="text-red-600 text-xs">{u.motivoSuspension}</p></div>}
            </div>

            {u.documentos?.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1">Documentos ({u.documentos.length})</p>
                <div className="flex flex-wrap gap-2">
                  {u.documentos.map((d: any) => (
                    <a key={d.id} href={verDocumentoUrl(d.id)} target="_blank" rel="noreferrer"
                      className="flex items-center gap-1 px-2 py-1 bg-white border border-slate-200 rounded text-xs hover:bg-blue-50 hover:border-blue-300 cursor-pointer transition-colors"
                      title={`Ver: ${d.nombreArchivo}`}>
                      <FileText size={12} className="text-blue-500" /> {d.tipo.replace(/_/g, ' ')}
                    </a>
                  ))}
                </div>
              </div>
            )}

            {showActions && (
              <div className="flex gap-2 pt-2 border-t border-slate-200 flex-wrap">
                {u.estatus === 'PENDIENTE' && (
                  <Button size="sm" variant="primary" icon={<UserCheck size={14} />} onClick={() => aprobar(u.id)}>Aprobar</Button>
                )}
                {(u.estatus === 'ACTIVO' || u.estatus === 'PENDIENTE') && !u.esPrimario && (
                  <Button size="sm" variant="danger" icon={<UserX size={14} />} onClick={() => setSuspendModal({ id: u.id, nombre: `${u.nombre} ${u.apellidos}` })}>Suspender</Button>
                )}
                {u.estatus === 'SUSPENDIDO_TEMPORAL' && (
                  <Button size="sm" variant="secondary" className="text-blue-700 border-blue-200 bg-blue-50 hover:bg-blue-100" icon={<RefreshCw size={14} />} onClick={() => reactivar(u.id)}>Reactivar</Button>
                )}
                {(u.rol === 'ADMIN' || u.rol === 'SUPER_ADMIN') && !u.esPrimario && user?.esPrimario && (
                  <Button size="sm" variant="secondary" className="text-slate-700 bg-slate-100 hover:bg-slate-200 border-slate-200" icon={<UserX size={14} />} onClick={() => setEliminarTarget({ id: u.id, nombre: u.nombre })}>Eliminar Admin</Button>
                )}
              </div>
            )}
          </div>
        )}
      </Card>
    );
  };

  const tabs = [
    { key: 'pendientes', label: 'Pendientes', icon: Clock, badge: pendientes.length },
    { key: 'todos', label: 'Todos los usuarios', icon: Users },
    { key: 'upps', label: 'UPPs Pendientes', icon: MapPin, badge: uppsPendientes.length },
    ...((user?.esSuperAdmin || user?.rol === 'SUPER_ADMIN') ? [{ key: 'crear', label: 'Crear Admin', icon: ShieldAlert }] : []),
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Administración de Usuarios</h1>
        <p className="text-slate-500 text-sm mt-1">Aprobar registros, suspender y gestionar cuentas</p>
      </div>

      {msg && <Alert variant="success" onClose={() => setMsg('')}>{msg}</Alert>}
      {error && <Alert variant="danger" onClose={() => setError('')}>{error}</Alert>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPIWidget label="Total usuarios" value={totalUsuarios} icon={Users} accent={'neutral' as KPIAccent} />
        <KPIWidget label="Pendientes" value={pendientes.length} icon={Clock} accent={'warning' as KPIAccent} />
        <KPIWidget label="Activos" value={totalActivos} icon={UserCheck} accent={'primary' as KPIAccent} />
        <KPIWidget label="Suspendidos" value={totalSuspendidos} icon={UserX} accent={'danger' as KPIAccent} />
      </div>

      <Tabs tabs={tabs} active={tab} onChange={(k) => { setTab(k as any); if (k === 'pendientes') fetchPendientes(); else if (k === 'todos') fetchUsuarios(); else if (k === 'upps') fetchUppsPendientes(); }} />

      {/* PENDIENTES */}
      {tab === 'pendientes' && (
        <div className="space-y-3">
          {pendientes.length === 0 ? (
            <EmptyState icon={UserCheck} title="No hay usuarios pendientes" description="Todas las solicitudes de registro han sido procesadas." />
          ) : pendientes.map(u => <UserCard key={u.id} u={u} />)}
        </div>
      )}

      {/* TODOS */}
      {tab === 'todos' && (
        <div className="space-y-4">
          <Card padding="sm">
            <div className="flex flex-col sm:flex-row gap-3">
              <Input
                value={buscar}
                onChange={e => setBuscar(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && fetchUsuarios()}
                placeholder="Buscar por nombre, email, CURP..."
                icon={<Search size={16} />}
                containerClassName="flex-1"
              />
              <Select value={filtroRol} onChange={e => setFiltroRol(e.target.value)} containerClassName="sm:w-48">
                <option value="">Todos los roles</option>
                <option value="SUPER_ADMIN">Super Admin</option>
                <option value="ADMIN">Admin</option>
                <option value="MVZ">MVZ</option>
                <option value="PRODUCTOR">Productor</option>
                <option value="SINIIGA">SINIIGA</option>
                <option value="UNION_GANADERA">Unión Ganadera</option>
                <option value="JUEZ">Juez</option>
              </Select>
              <Select value={filtroEstatus} onChange={e => setFiltroEstatus(e.target.value)} containerClassName="sm:w-56">
                <option value="">Todos los estatus</option>
                <option value="ACTIVO">Activo</option>
                <option value="PENDIENTE">Pendiente</option>
                <option value="SUSPENDIDO_TEMPORAL">Suspendido temporal</option>
                <option value="SUSPENDIDO_DEFINITIVO">Suspendido definitivo</option>
              </Select>
              <Button variant="secondary" onClick={fetchUsuarios}>Buscar</Button>
            </div>
          </Card>
          <div className="space-y-2">
            {usuarios.map(u => <UserCard key={u.id} u={u} />)}
          </div>
          {usuarios.length === 0 && <EmptyState icon={Users} title="No se encontraron usuarios" />}
        </div>
      )}

      {/* UPPs PENDIENTES */}
      {tab === 'upps' && (
        <div className="space-y-3">
          {uppsPendientes.length === 0 ? (
            <EmptyState icon={MapPin} title="No hay UPPs pendientes" description="Las nuevas UPPs registradas por productores aparecerán aquí para revisión." />
          ) : uppsPendientes.map((u: any) => (
            <Card key={u.id} padding="md">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono font-bold text-emerald-600">{u.claveUPP}</span>
                    <Badge variant="warning">Pendiente</Badge>
                  </div>
                  <p className="font-medium text-slate-800">{u.nombre}</p>
                  <p className="text-xs text-slate-500">{u.municipio}, {u.estado}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Propietario: {u.propietario?.nombre} {u.propietario?.apellidos}
                  </p>
                  <div className="flex gap-4 text-xs text-slate-400 mt-2">
                    {u.superficieHa && <span>Superficie: {u.superficieHa} ha</span>}
                    {u.capacidadAnimales && <span>Capacidad: {u.capacidadAnimales} animales</span>}
                    {u.tipoExplotacion && <span>{u.tipoExplotacion}</span>}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">Solicitada: {new Date(u.createdAt).toLocaleDateString('es-MX')}</p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button size="sm" variant="primary" icon={<UserCheck size={14} />} onClick={() => aprobarUpp(u.id)}>Aprobar</Button>
                  <Button size="sm" variant="danger" icon={<XCircle size={14} />} onClick={() => setRechazarUppModal({ id: u.id, nombre: u.nombre })}>Rechazar</Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* CREAR ADMIN */}
      {tab === 'crear' && (
        <Card padding="lg" className="max-w-lg">
          <h3 className="text-lg font-bold text-slate-800 mb-1 flex items-center gap-2"><ShieldAlert size={20} className="text-emerald-600" /> Crear nuevo administrador</h3>
          <p className="text-sm text-slate-500 mb-4">El admin se activará automáticamente.</p>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input label="Nombre *" value={newNombre} onChange={e => setNewNombre(e.target.value)} />
              <Input label="Apellidos *" value={newApellidos} onChange={e => setNewApellidos(e.target.value)} />
            </div>
            <Input label="Email *" type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} />
            <Input label="Contraseña *" type="password" value={newPass} onChange={e => setNewPass(e.target.value)} />
            <Input label="Teléfono" value={newTel} onChange={e => setNewTel(e.target.value)} />
            <Button variant="primary" className="w-full" onClick={crearAdmin}>Crear Admin</Button>
          </div>
        </Card>
      )}

      {/* Modal de suspensión */}
      <Modal
        open={!!suspendModal}
        onClose={() => { setSuspendModal(null); setMotivo(''); setError(''); }}
        title={`Suspender a ${suspendModal?.nombre || ''}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => { setSuspendModal(null); setMotivo(''); setError(''); }}>Cancelar</Button>
            <Button variant="danger" onClick={suspender}>Confirmar suspensión</Button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Tipo de suspensión *</label>
            <div className="flex gap-3">
              <button onClick={() => setTipoSusp('TEMPORAL')} className={cn('flex-1 py-2 rounded-lg text-sm font-medium border-2 transition-colors', tipoSusp === 'TEMPORAL' ? 'border-amber-500 bg-amber-50 text-amber-700' : 'border-slate-200 text-slate-600')}>Temporal</button>
              <button onClick={() => setTipoSusp('DEFINITIVO')} className={cn('flex-1 py-2 rounded-lg text-sm font-medium border-2 transition-colors', tipoSusp === 'DEFINITIVO' ? 'border-red-500 bg-red-50 text-red-700' : 'border-slate-200 text-slate-600')}>Definitivo</button>
            </div>
            {tipoSusp === 'DEFINITIVO' && <p className="text-xs text-red-500 mt-1">La suspensión definitiva NO se puede revertir</p>}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Motivo * (mín. 10 caracteres)</label>
            <textarea value={motivo} onChange={e => setMotivo(e.target.value)} rows={3}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 placeholder:text-slate-400 resize-none"
              placeholder="Explica el motivo de la suspensión..." />
            <p className="text-xs text-slate-400 text-right mt-1">{motivo.length}/10 mín.</p>
          </div>
          {error && <p className="text-red-500 text-sm">{error}</p>}
        </div>
      </Modal>

      {/* Modal de rechazo de UPP */}
      <Modal
        open={!!rechazarUppModal}
        onClose={() => { setRechazarUppModal(null); setMotivoRechazoUpp(''); setError(''); }}
        title={`Rechazar UPP "${rechazarUppModal?.nombre || ''}"`}
        footer={
          <>
            <Button variant="secondary" onClick={() => { setRechazarUppModal(null); setMotivoRechazoUpp(''); setError(''); }}>Cancelar</Button>
            <Button variant="danger" onClick={rechazarUpp}>Confirmar rechazo</Button>
          </>
        }
      >
        <div className="space-y-3">
          <label className="block text-xs font-medium text-slate-600 mb-1">Motivo (opcional)</label>
          <textarea value={motivoRechazoUpp} onChange={e => setMotivoRechazoUpp(e.target.value)} rows={3}
            className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 placeholder:text-slate-400 resize-none"
            placeholder="Explica por qué se rechaza esta UPP..." />
          {error && <p className="text-red-500 text-sm">{error}</p>}
        </div>
      </Modal>

      {/* Confirmar eliminación de admin */}
      <ConfirmDialog
        open={!!eliminarTarget}
        title="Eliminar administrador"
        message={`¿Eliminar (suspender definitivamente) a ${eliminarTarget?.nombre}?`}
        confirmLabel="Eliminar"
        danger
        onConfirm={eliminarAdmin}
        onCancel={() => setEliminarTarget(null)}
      />
    </div>
  );
};
export default AdminUsuariosPage;
