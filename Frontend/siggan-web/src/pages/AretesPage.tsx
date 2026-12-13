import React, { useState, useEffect } from 'react';
import {
  getAnimalPorArete, getHistorialAretes, transferirAnimal, getPropietarios, getUPPs,
  getPoolAretes, addPoolAretes, deletePoolArete,
  getExportacionPendientes, aprobarExportacion, rechazarExportacion,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Search, Tag, ArrowRight, Plus, Trash2, CheckCircle, XCircle, Package, RefreshCw } from 'lucide-react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge, { BadgeVariant } from '../components/ui/Badge';
import Alert from '../components/ui/Alert';
import Tabs from '../components/ui/Tabs';
import EmptyState from '../components/ui/EmptyState';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import DataTable, { DataTableColumn } from '../components/ui/DataTable';

type Tab = 'buscar' | 'pool' | 'exportacion';

const TIPO_ARETE_VARIANT: Record<string, BadgeVariant> = {
  NACIONAL: 'success', EXPORTACION: 'info', RFID: 'primary',
};
const ACCION_VARIANT: Record<string, BadgeVariant> = {
  TRANSFERIDO: 'warning', BAJA: 'danger',
};

const AretesPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.rol === 'ADMIN' || user?.rol === 'SUPER_ADMIN';
  const [tab, setTab] = useState<Tab>('buscar');

  // ── Búsqueda ─────────────────────────────────────────────────────────────────
  const [arete, setArete] = useState('');
  const [animal, setAnimal] = useState<any>(null);
  const [historial, setHistorial] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [showTransfer, setShowTransfer] = useState(false);
  const [propietarios, setPropietarios] = useState<any[]>([]);
  const [upps, setUpps] = useState<any[]>([]);
  const [transferForm, setTransferForm] = useState({ nuevoPropietarioId: '', nuevaUppId: '', motivo: '' });

  const buscarArete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!arete.trim()) return;
    setLoading(true); setError(''); setAnimal(null); setHistorial([]);
    try {
      const res = await getAnimalPorArete(arete.trim());
      setAnimal(res.data);
      const histRes = await getHistorialAretes(res.data.id);
      setHistorial(histRes.data || []);
    } catch (err: any) {
      setError(err.response?.status === 404 ? 'No se encontró animal con ese arete' : 'Error al buscar');
    } finally { setLoading(false); }
  };

  const openTransfer = async () => {
    try {
      const [propRes, uppRes] = await Promise.all([getPropietarios(), getUPPs()]);
      setPropietarios(Array.isArray(propRes.data) ? propRes.data : propRes.data.data || []);
      setUpps(Array.isArray(uppRes.data) ? uppRes.data : uppRes.data.data || []);
      setShowTransfer(true);
    } catch (e) { console.error(e); }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setMsg('');
    try {
      const res = await transferirAnimal({ animalId: animal.id, ...transferForm });
      setMsg(res.data.message); setShowTransfer(false);
      const animalRes = await getAnimalPorArete(arete.trim()); setAnimal(animalRes.data);
      const histRes = await getHistorialAretes(animalRes.data.id); setHistorial(histRes.data || []);
    } catch (err: any) { setError(err.response?.data?.error || 'Error en transferencia'); }
  };

  // ── Pool ──────────────────────────────────────────────────────────────────────
  const [pool, setPool] = useState<any[]>([]);
  const [poolLoading, setPoolLoading] = useState(false);
  const [poolMsg, setPoolMsg] = useState('');
  const [poolError, setPoolError] = useState('');
  const [poolFilter, setPoolFilter] = useState<'TODOS' | 'NACIONAL' | 'EXPORTACION'>('TODOS');
  const [showAddPool, setShowAddPool] = useState(false);
  const [addMode, setAddMode] = useState<'rango' | 'lista'>('rango');
  const [addForm, setAddForm] = useState({ tipo: 'NACIONAL', desde: '', hasta: '', prefijo: '', numerosRaw: '' });
  const [adding, setAdding] = useState(false);

  const loadPool = async () => {
    setPoolLoading(true); setPoolError('');
    try {
      const params: any = {};
      if (poolFilter !== 'TODOS') params.tipo = poolFilter;
      const res = await getPoolAretes(params);
      setPool(res.data || []);
    } catch { setPoolError('Error al cargar pool'); }
    finally { setPoolLoading(false); }
  };

  useEffect(() => { if (tab === 'pool') loadPool(); }, [tab, poolFilter]);

  const handleAddPool = async (e: React.FormEvent) => {
    e.preventDefault(); setAdding(true); setPoolMsg(''); setPoolError('');
    try {
      const payload: any = { tipo: addForm.tipo };
      if (addMode === 'rango') {
        payload.desde = addForm.desde;
        payload.hasta = addForm.hasta;
        if (addForm.prefijo) payload.prefijo = addForm.prefijo;
      } else {
        payload.numeros = addForm.numerosRaw.split(/[\n,]+/).map(s => s.trim()).filter(Boolean);
      }
      const res = await addPoolAretes(payload);
      setPoolMsg(res.data.message);
      setShowAddPool(false);
      setAddForm({ tipo: 'NACIONAL', desde: '', hasta: '', prefijo: '', numerosRaw: '' });
      loadPool();
    } catch (err: any) { setPoolError(err.response?.data?.error || 'Error al agregar'); }
    finally { setAdding(false); }
  };

  const handleDeletePool = async () => {
    if (!deletePoolId) return;
    try {
      await deletePoolArete(deletePoolId.id);
      setPool(p => p.filter(a => a.id !== deletePoolId.id));
      setDeletePoolId(null);
    } catch (err: any) { setPoolError(err.response?.data?.error || 'Error al eliminar'); setDeletePoolId(null); }
  };

  // ── Solicitudes exportación ───────────────────────────────────────────────────
  const [exportSols, setExportSols] = useState<any[]>([]);
  const [exportLoading, setExportLoading] = useState(false);
  const [exportMsg, setExportMsg] = useState('');
  const [exportError, setExportError] = useState('');
  const [poolDisponibles, setPoolDisponibles] = useState<any[]>([]);
  const [aprobarForm, setAprobarForm] = useState<{ [id: string]: string }>({});
  const [rechazarId, setRechazarId] = useState<string | null>(null);
  const [rechazarMotivo, setRechazarMotivo] = useState('');
  const [deletePoolId, setDeletePoolId] = useState<{ id: string; numero: string } | null>(null);

  const loadExportSols = async () => {
    setExportLoading(true); setExportError('');
    try {
      const [solRes, poolRes] = await Promise.all([
        getExportacionPendientes(),
        getPoolAretes({ tipo: 'EXPORTACION', soloDisponibles: 'true' }),
      ]);
      setExportSols(solRes.data || []);
      setPoolDisponibles(poolRes.data || []);
    } catch { setExportError('Error al cargar solicitudes'); }
    finally { setExportLoading(false); }
  };

  useEffect(() => { if (tab === 'exportacion') loadExportSols(); }, [tab]);

  const handleAprobar = async (formularioId: string) => {
    setExportMsg(''); setExportError('');
    try {
      const areteNumero = aprobarForm[formularioId] || undefined;
      const res = await aprobarExportacion(formularioId, areteNumero ? { areteNumero } : {});
      setExportMsg(res.data.message + ` — Arete: ${res.data.areteAsignado}`);
      loadExportSols();
    } catch (err: any) { setExportError(err.response?.data?.error || 'Error al aprobar'); }
  };

  const handleRechazar = async () => {
    if (!rechazarId) return;
    setExportMsg(''); setExportError('');
    try {
      await rechazarExportacion(rechazarId, rechazarMotivo);
      setExportMsg('Solicitud rechazada');
      setRechazarId(null); setRechazarMotivo('');
      loadExportSols();
    } catch (err: any) { setExportError(err.response?.data?.error || 'Error al rechazar'); }
  };

  const poolColumns: DataTableColumn<any>[] = [
    { key: 'numero', header: 'Número', render: a => <span className="font-mono font-medium text-slate-800">{a.numero}</span> },
    { key: 'tipo', header: 'Tipo', render: a => <Badge variant={a.tipo === 'EXPORTACION' ? 'info' : 'success'}>{a.tipo}</Badge> },
    { key: 'estatus', header: 'Estatus', render: a => <Badge variant={a.asignado ? 'warning' : 'success'}>{a.asignado ? 'Asignado' : 'Disponible'}</Badge> },
    { key: 'agregado', header: 'Agregado', render: a => <span className="text-slate-400">{new Date(a.createdAt).toLocaleDateString('es-MX')}</span> },
    {
      key: 'acciones', header: '', className: 'text-right', render: a => !a.asignado && (
        <button onClick={() => setDeletePoolId({ id: a.id, numero: a.numero })} className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
          <Trash2 size={14} />
        </button>
      )
    },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Gestión de Aretes</h1>
        {isAdmin && (
          <Tabs
            tabs={[
              { key: 'buscar', label: 'Buscar', icon: Search },
              { key: 'pool', label: 'Pool', icon: Package },
              { key: 'exportacion', label: 'Exportación', icon: Tag },
            ]}
            active={tab}
            onChange={k => setTab(k as Tab)}
          />
        )}
      </div>

      {/* ── TAB: BUSCAR ─────────────────────────────────────────────────────────── */}
      {tab === 'buscar' && (
        <>
          <form onSubmit={buscarArete} className="flex gap-3">
            <Input
              containerClassName="flex-1"
              value={arete}
              onChange={e => setArete(e.target.value)}
              placeholder="Ingresa número de arete (ej: MX100045001)..."
              icon={<Tag size={18} />}
              autoFocus
            />
            <Button type="submit" variant="primary" loading={loading}>{loading ? 'Buscando...' : 'Buscar'}</Button>
          </form>

          {error && <Alert variant="danger">{error}</Alert>}
          {msg && <Alert variant="success">{msg}</Alert>}

          {animal && (
            <div className="space-y-5">
              <Card padding="lg">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">{animal.nombre || 'Sin nombre'}</h3>
                    <p className="text-emerald-600 font-mono font-medium">{animal.areteNacional}</p>
                    {animal.areteExportacion && <p className="text-blue-600 font-mono text-sm">Exp: {animal.areteExportacion}</p>}
                    {animal.rfidTag && <p className="text-slate-400 font-mono text-sm">RFID: {animal.rfidTag}</p>}
                    <div className="flex gap-4 mt-2 text-sm text-slate-600"><span>{animal.raza}</span><span>{animal.sexo === 'MACHO' ? '♂ Macho' : '♀ Hembra'}</span></div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-slate-500">Propietario actual</p>
                    <p className="font-medium text-slate-800">{animal.propietario?.nombre} {animal.propietario?.apellidos}</p>
                    <p className="text-sm text-slate-400">{animal.upp?.nombre} — {animal.upp?.municipio}</p>
                    {isAdmin && (
                      <Button variant="ghost" size="sm" icon={<ArrowRight size={14} />} onClick={openTransfer} className="mt-3 ml-auto">
                        Transferir
                      </Button>
                    )}
                  </div>
                </div>
              </Card>

              {showTransfer && (
                <Card padding="lg" className="border-emerald-200">
                  <h3 className="text-lg font-semibold text-slate-900 mb-4">Transferir Animal</h3>
                  <form onSubmit={handleTransfer} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Select label="Nuevo Propietario *" value={transferForm.nuevoPropietarioId} onChange={e => setTransferForm(p => ({ ...p, nuevoPropietarioId: e.target.value }))} required>
                      <option value="">Seleccionar...</option>
                      {propietarios.map((p: any) => <option key={p.id} value={p.id}>{p.nombre} {p.apellidos}</option>)}
                    </Select>
                    <Select label="Nueva UPP *" value={transferForm.nuevaUppId} onChange={e => setTransferForm(p => ({ ...p, nuevaUppId: e.target.value }))} required>
                      <option value="">Seleccionar...</option>
                      {upps.map((u: any) => <option key={u.id} value={u.id}>{u.nombre} ({u.claveUPP})</option>)}
                    </Select>
                    <Input label="Motivo" value={transferForm.motivo} onChange={e => setTransferForm(p => ({ ...p, motivo: e.target.value }))} placeholder="Venta, donación..." />
                    <div className="sm:col-span-3 flex justify-end gap-2">
                      <Button type="button" variant="secondary" onClick={() => setShowTransfer(false)}>Cancelar</Button>
                      <Button type="submit" variant="primary">Confirmar</Button>
                    </div>
                  </form>
                </Card>
              )}

              <Card padding="lg">
                <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2"><Tag size={20} className="text-emerald-600" /> Historial de Aretes</h3>
                {historial.length === 0 ? <p className="text-slate-400 text-sm">Sin registros</p> : (
                  <div className="space-y-2">
                    {historial.map((h: any) => (
                      <div key={h.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <Badge variant={TIPO_ARETE_VARIANT[h.tipoArete] || 'neutral'}>{h.tipoArete}</Badge>
                          <span className="font-mono text-sm font-medium text-slate-700">{h.numeroArete}</span>
                          <Badge variant={ACCION_VARIANT[h.accion] || 'neutral'}>{h.accion}</Badge>
                        </div>
                        <div className="text-right">
                          {h.motivo && <p className="text-xs text-slate-500">{h.motivo}</p>}
                          <p className="text-xs text-slate-400">{new Date(h.fecha).toLocaleDateString('es-MX')}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          )}
        </>
      )}

      {/* ── TAB: POOL ────────────────────────────────────────────────────────────── */}
      {tab === 'pool' && isAdmin && (
        <div className="space-y-4">
          <Card padding="md" className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-slate-700 mr-1">Filtrar:</span>
              {(['TODOS', 'NACIONAL', 'EXPORTACION'] as const).map(f => (
                <button key={f} onClick={() => setPoolFilter(f)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${poolFilter === f ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                  {f}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" icon={<RefreshCw size={16} />} onClick={loadPool} />
              <Button variant="primary" size="sm" icon={<Plus size={16} />} onClick={() => setShowAddPool(true)}>Agregar aretes</Button>
            </div>
          </Card>

          {poolMsg && <Alert variant="success">{poolMsg}</Alert>}
          {poolError && <Alert variant="danger">{poolError}</Alert>}

          {showAddPool && (
            <Card padding="lg" className="border-emerald-200">
              <h3 className="text-lg font-semibold text-slate-900 mb-4">Agregar aretes al pool</h3>
              <div className="flex gap-2 mb-4">
                <Button variant={addMode === 'rango' ? 'primary' : 'secondary'} size="sm" onClick={() => setAddMode('rango')}>Por rango numérico</Button>
                <Button variant={addMode === 'lista' ? 'primary' : 'secondary'} size="sm" onClick={() => setAddMode('lista')}>Por lista manual</Button>
              </div>
              <form onSubmit={handleAddPool}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                  <Select label="Tipo *" value={addForm.tipo} onChange={e => setAddForm(p => ({ ...p, tipo: e.target.value }))} required>
                    <option value="NACIONAL">Nacional</option>
                    <option value="EXPORTACION">Exportación</option>
                  </Select>
                  {addMode === 'rango' && (
                    <Input label="Prefijo (opcional)" value={addForm.prefijo} onChange={e => setAddForm(p => ({ ...p, prefijo: e.target.value }))}
                      placeholder={addForm.tipo === 'NACIONAL' ? 'MX10-' : 'EXP-MX-'} />
                  )}
                </div>
                {addMode === 'rango' ? (
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <Input label="Desde (número) *" type="number" value={addForm.desde} onChange={e => setAddForm(p => ({ ...p, desde: e.target.value }))} required placeholder="1" />
                    <Input label="Hasta (número) *" type="number" value={addForm.hasta} onChange={e => setAddForm(p => ({ ...p, hasta: e.target.value }))} required placeholder="100" />
                    {addForm.desde && addForm.hasta && Number(addForm.hasta) >= Number(addForm.desde) && (
                      <p className="col-span-2 text-xs text-slate-500">
                        Se generarán {Number(addForm.hasta) - Number(addForm.desde) + 1} aretes.
                        Ejemplo: {addForm.prefijo || (addForm.tipo === 'NACIONAL' ? 'MX10-' : 'EXP-MX-')}{String(addForm.desde).padStart(7, '0')}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-slate-700 mb-1.5">Números (uno por línea o separados por coma) *</label>
                    <textarea value={addForm.numerosRaw} onChange={e => setAddForm(p => ({ ...p, numerosRaw: e.target.value }))} required
                      rows={5} placeholder={"MX10-0000001\nMX10-0000002\nMX10-0000003"}
                      className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 font-mono" />
                    <p className="text-xs text-slate-400 mt-1">{addForm.numerosRaw.split(/[\n,]+/).filter(s => s.trim()).length} aretes detectados</p>
                  </div>
                )}
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="secondary" onClick={() => setShowAddPool(false)}>Cancelar</Button>
                  <Button type="submit" variant="primary" loading={adding}>{adding ? 'Agregando...' : 'Agregar al pool'}</Button>
                </div>
              </form>
            </Card>
          )}

          <DataTable
            columns={poolColumns}
            data={pool}
            loading={poolLoading}
            keyExtractor={a => a.id}
            emptyState={<EmptyState icon={Package} title="No hay aretes en el pool" />}
          />
          {!poolLoading && pool.length > 0 && (
            <p className="text-sm text-slate-500">{pool.filter(a => !a.asignado).length} disponibles / {pool.length} total</p>
          )}
        </div>
      )}

      {/* ── TAB: EXPORTACIÓN ─────────────────────────────────────────────────────── */}
      {tab === 'exportacion' && isAdmin && (
        <div className="space-y-4">
          <Card padding="md" className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-slate-900">Solicitudes de exportación pendientes</h3>
              <p className="text-xs text-slate-500 mt-0.5">Aretes disponibles en pool: {poolDisponibles.length}</p>
            </div>
            <Button variant="ghost" size="sm" icon={<RefreshCw size={16} />} onClick={loadExportSols} />
          </Card>

          {exportMsg && <Alert variant="success">{exportMsg}</Alert>}
          {exportError && <Alert variant="danger">{exportError}</Alert>}

          {exportLoading ? (
            <Card padding="lg" className="text-center text-slate-400">Cargando...</Card>
          ) : exportSols.length === 0 ? (
            <EmptyState icon={CheckCircle} title="No hay solicitudes pendientes" />
          ) : (
            <div className="space-y-4">
              {exportSols.map((sol: any) => {
                const d = sol.datos || {};
                return (
                  <Card key={sol.id} padding="lg">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-mono text-sm font-medium text-slate-500">{sol.folio}</p>
                        <p className="font-semibold text-slate-900 mt-0.5">Animal: {d.areteAnimal || '—'}</p>
                        {d.nombreAnimal && <p className="text-sm text-slate-500">{d.nombreAnimal} · {d.razaAnimal} · {d.sexoAnimal}</p>}
                        <p className="text-xs text-slate-400 mt-1">
                          Solicitado por: {sol.usuario?.nombre} {sol.usuario?.apellidos}
                          {sol.usuario?.email ? ` (${sol.usuario.email})` : ''}
                        </p>
                        <p className="text-xs text-slate-400">Fecha: {new Date(sol.createdAt).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                      </div>
                      <Badge variant="warning">{sol.estatus}</Badge>
                    </div>

                    <div className="border-t border-slate-100 pt-3">
                      <label className="block text-sm font-medium text-slate-700 mb-2">
                        Asignar arete de exportación
                        <span className="text-slate-400 font-normal ml-1">(dejar vacío para asignar automáticamente del pool)</span>
                      </label>
                      <div className="flex gap-2">
                        <Select
                          containerClassName="flex-1"
                          value={aprobarForm[sol.id] || ''}
                          onChange={e => setAprobarForm(prev => ({ ...prev, [sol.id]: e.target.value }))}>
                          <option value="">Asignar automáticamente ({poolDisponibles.length} disponibles)</option>
                          {poolDisponibles.map((a: any) => (
                            <option key={a.id} value={a.numero}>{a.numero}</option>
                          ))}
                        </Select>
                        <Button variant="primary" icon={<CheckCircle size={16} />} onClick={() => handleAprobar(sol.id)}
                          disabled={poolDisponibles.length === 0 && !aprobarForm[sol.id]}>
                          Aprobar
                        </Button>
                        <Button variant="danger" icon={<XCircle size={16} />} onClick={() => { setRechazarId(sol.id); setRechazarMotivo(''); }}>
                          Rechazar
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Confirmar eliminar del pool ──────────────────────────────────────────── */}
      <ConfirmDialog
        open={!!deletePoolId}
        title="Eliminar arete del pool"
        message={<>¿Eliminar <span className="font-mono font-semibold">{deletePoolId?.numero}</span> del pool?</>}
        confirmLabel="Eliminar"
        danger
        onConfirm={handleDeletePool}
        onCancel={() => setDeletePoolId(null)}
      />

      {/* ── Rechazar exportación ─────────────────────────────────────────────────── */}
      <ConfirmDialog
        open={!!rechazarId}
        title="Rechazar solicitud de exportación"
        message={
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Motivo del rechazo</label>
            <textarea value={rechazarMotivo} onChange={e => setRechazarMotivo(e.target.value)} rows={3}
              placeholder="Ej: Documentación incompleta, animal no cumple requisitos..."
              className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20" />
          </div>
        }
        confirmLabel="Rechazar"
        danger
        onConfirm={handleRechazar}
        onCancel={() => setRechazarId(null)}
      />
    </div>
  );
};
export default AretesPage;
