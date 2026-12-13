import React, { useEffect, useState } from 'react';
import { AlertTriangle, Shield, ShieldOff, Send, CheckCircle, ChevronDown, ChevronUp, Stethoscope, Search } from 'lucide-react';
import {
  getAllUpps, getMvzLista, getMisAlertasCuarentena, investigarUpp, activarCuarentena as activarCuarentenaApi,
  levantarCuarentena as levantarCuarentenaApi, accionCuarentena as accionCuarentenaApi,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge, { BadgeVariant } from '../components/ui/Badge';
import Alert, { AlertVariant } from '../components/ui/Alert';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';
import Select from '../components/ui/Select';
import Input from '../components/ui/Input';
import { cn } from '../utils/cn';

const SEVERIDAD_VARIANT: Record<string, AlertVariant> = {
  ALTA: 'danger',
  MEDIA: 'warning',
  BAJA: 'info',
};

const diasVariant = (dias: number): BadgeVariant => (dias <= 21 ? 'danger' : dias <= 60 ? 'warning' : 'neutral');

const CuarentenaPage: React.FC = () => {
  const { user } = useAuth();
  const esAdmin = user?.rol === 'ADMIN' || user?.rol === 'SUPER_ADMIN';

  const [upps, setUpps] = useState<any[]>([]);
  const [mvzLista, setMvzLista] = useState<any[]>([]);
  const [investigacion, setInvestigacion] = useState<any>(null);
  const [misAlertas, setMisAlertas] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [expandVendidos, setExpandVendidos] = useState(true);
  const [expandComprados, setExpandComprados] = useState(true);

  // Modal acción
  const [accionModal, setAccionModal] = useState<{ uppId: string; uppNombre: string; direccion: 'venta' | 'compra' } | null>(null);
  const [accionSeleccionada, setAccionSeleccionada] = useState('');
  const [accionMvzId, setAccionMvzId] = useState('');
  const [accionNotas, setAccionNotas] = useState('');
  const [savingAccion, setSavingAccion] = useState(false);

  // Modal activar cuarentena
  const [activarModal, setActivarModal] = useState<any>(null);
  const [motivoCuarentena, setMotivoCuarentena] = useState('');

  useEffect(() => {
    if (esAdmin) {
      getAllUpps().then(r => setUpps(r.data || [])).catch(console.error);
      getMvzLista().then(r => setMvzLista(r.data || [])).catch(console.error);
    } else {
      getMisAlertasCuarentena().then(r => setMisAlertas(r.data || [])).catch(console.error);
    }
  }, [esAdmin]);

  const investigar = async (uppId: string) => {
    setLoading(true); setMsg(''); setError(''); setInvestigacion(null);
    try {
      const r = await investigarUpp(uppId);
      setInvestigacion(r.data);
    } catch (e: any) { setError(e.response?.data?.error || 'Error'); }
    finally { setLoading(false); }
  };

  const activarCuarentena = async () => {
    if (!activarModal) return;
    setLoading(true); setMsg(''); setError('');
    try {
      const r = await activarCuarentenaApi(activarModal.id, motivoCuarentena);
      setMsg(r.data.message);
      setInvestigacion(r.data);
      setActivarModal(null); setMotivoCuarentena('');
      const uppr = await getAllUpps();
      setUpps(uppr.data || []);
    } catch (e: any) { setError(e.response?.data?.error || 'Error'); }
    finally { setLoading(false); }
  };

  const levantarCuarentena = async (uppId: string) => {
    setLoading(true); setMsg(''); setError('');
    try {
      const r = await levantarCuarentenaApi(uppId);
      setMsg(r.data.message);
      if (investigacion?.upp?.id === uppId) setInvestigacion((prev: any) => ({ ...prev, upp: { ...prev.upp, estatusSanitario: 'LIBRE' } }));
      const uppr = await getAllUpps();
      setUpps(uppr.data || []);
    } catch (e: any) { setError(e.response?.data?.error || 'Error'); }
    finally { setLoading(false); }
  };

  const ejecutarAccion = async () => {
    if (!accionModal || !accionSeleccionada) return;
    setSavingAccion(true); setMsg(''); setError('');
    try {
      const r = await accionCuarentenaApi({
        uppOrigenId: investigacion?.upp?.id,
        uppAfectadaId: accionModal.uppId,
        accion: accionSeleccionada,
        mvzUsuarioId: accionMvzId || undefined,
        notas: accionNotas || undefined,
      });
      setMsg(r.data.message);
      setAccionModal(null); setAccionSeleccionada(''); setAccionMvzId(''); setAccionNotas('');
    } catch (e: any) { setError(e.response?.data?.error || 'Error'); }
    finally { setSavingAccion(false); }
  };

  // ── Vista PRODUCTOR: solo mis alertas ────────────────────────────────────
  if (!esAdmin) {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="text-amber-500" size={24} /> Alertas de Cuarentena
          </h1>
          <p className="text-slate-500 text-sm mt-1">Notificaciones relacionadas con cuarentenas que afectan a tus animales o ranchos.</p>
        </div>
        {misAlertas.length === 0 ? (
          <EmptyState icon={Shield} title="Sin alertas de cuarentena" description="Todos tus animales y ranchos están libres de cuarentenas activas." />
        ) : (
          <div className="space-y-3">
            {misAlertas.map((al: any) => (
              <Alert key={al.id} variant={SEVERIDAD_VARIANT[al.severidad] || 'info'}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{al.mensaje}</p>
                    <div className="flex gap-3 mt-1.5 text-xs opacity-70">
                      {al.animal && <span>Animal: <strong>{al.animal.areteNacional}</strong> — {al.animal.upp?.nombre}</span>}
                      <span>{new Date(al.timestamp).toLocaleDateString('es-MX', { dateStyle: 'medium' })}</span>
                    </div>
                  </div>
                  {!al.leida && <Badge variant="info">Nueva</Badge>}
                </div>
              </Alert>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ── Vista ADMIN ──────────────────────────────────────────────────────────
  const uppsCuarentena = upps.filter((u: any) => u.estatusSanitario === 'EN_CUARENTENA');
  const uppsLibres     = upps.filter((u: any) => u.estatusSanitario !== 'EN_CUARENTENA');

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <AlertTriangle className="text-amber-500" size={24} /> Gestión de Cuarentenas
        </h1>
        <p className="text-slate-500 text-sm mt-1">Investiga movimientos de animales y toma acciones ante brotes sanitarios.</p>
      </div>

      {msg && <Alert variant="success" onClose={() => setMsg('')}>{msg}</Alert>}
      {error && <Alert variant="danger" onClose={() => setError('')}>{error}</Alert>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* ─ Panel izquierdo: selección de UPP ─ */}
        <div className="lg:col-span-1 space-y-4">
          {/* UPPs en cuarentena */}
          {uppsCuarentena.length > 0 && (
            <Card padding="md" className="bg-red-50 border-red-200">
              <h2 className="text-sm font-bold text-red-700 mb-3 flex items-center gap-1.5">
                <ShieldOff size={15} /> En Cuarentena ({uppsCuarentena.length})
              </h2>
              <div className="space-y-1.5">
                {uppsCuarentena.map((u: any) => (
                  <div key={u.id} className="flex items-center gap-2">
                    <button onClick={() => investigar(u.id)}
                      className={cn(
                        'flex-1 text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors',
                        investigacion?.upp?.id === u.id ? 'bg-red-600 text-white' : 'bg-white text-red-700 hover:bg-red-100 border border-red-200'
                      )}>
                      {u.nombre} <span className="opacity-60">({u.claveUPP})</span>
                    </button>
                    <button onClick={() => levantarCuarentena(u.id)} title="Levantar cuarentena"
                      className="p-1.5 rounded-lg bg-white border border-red-200 text-red-500 hover:bg-red-50 transition-colors" disabled={loading}>
                      <CheckCircle size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* UPPs libres */}
          <Card padding="md">
            <h2 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-1.5">
              <Shield size={15} /> Ranchos ({uppsLibres.length})
            </h2>
            <div className="space-y-1.5 max-h-96 overflow-y-auto">
              {uppsLibres.map((u: any) => (
                <div key={u.id} className="flex items-center gap-2">
                  <button onClick={() => investigar(u.id)}
                    className={cn(
                      'flex-1 text-left px-3 py-2 rounded-lg text-xs transition-colors',
                      investigacion?.upp?.id === u.id ? 'bg-slate-900 text-white font-medium' : 'hover:bg-slate-50 text-slate-700'
                    )}>
                    {u.nombre} <span className="opacity-50">({u.claveUPP})</span>
                  </button>
                  <button onClick={() => { setActivarModal(u); setMotivoCuarentena(''); }} title="Poner en cuarentena"
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:bg-amber-50 hover:text-amber-600 hover:border-amber-300 transition-colors">
                    <AlertTriangle size={14} />
                  </button>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* ─ Panel derecho: investigación ─ */}
        <div className="lg:col-span-2">
          {loading && !investigacion && (
            <Card padding="lg" className="text-center text-slate-400">Cargando...</Card>
          )}
          {!investigacion && !loading && (
            <EmptyState icon={Search} title="Selecciona un rancho" description="Elige un rancho de la lista para investigar sus movimientos de animales." />
          )}

          {investigacion && (
            <div className="space-y-4">
              {/* Header UPP */}
              <Card padding="md" className={investigacion.upp.estatusSanitario === 'EN_CUARENTENA' ? 'bg-red-50 border-red-200' : ''}>
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold text-slate-900">{investigacion.upp.nombre}</h2>
                    <p className="text-sm text-slate-500">{investigacion.upp.claveUPP} — {investigacion.upp.municipio}, {investigacion.upp.estado}</p>
                    <p className="text-sm text-slate-600 mt-0.5">Propietario: {investigacion.upp.propietario?.nombre} {investigacion.upp.propietario?.apellidos}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge variant={investigacion.upp.estatusSanitario === 'EN_CUARENTENA' ? 'danger' : 'success'}>
                      {investigacion.upp.estatusSanitario}
                    </Badge>
                    {investigacion.upp.estatusSanitario !== 'EN_CUARENTENA' ? (
                      <button onClick={() => { setActivarModal(investigacion.upp); setMotivoCuarentena(''); }}
                        className="block mt-2 text-xs text-amber-600 hover:text-amber-800 font-medium">
                        Poner en cuarentena
                      </button>
                    ) : (
                      <button onClick={() => levantarCuarentena(investigacion.upp.id)} disabled={loading}
                        className="block mt-2 text-xs text-emerald-600 hover:text-emerald-800 font-medium">
                        Levantar cuarentena
                      </button>
                    )}
                  </div>
                </div>
              </Card>

              {/* Animales VENDIDOS desde este rancho */}
              <Card padding="none" className="overflow-hidden">
                <button onClick={() => setExpandVendidos(v => !v)}
                  className="w-full flex items-center justify-between px-4 py-3 bg-orange-50 border-b border-orange-100">
                  <span className="text-sm font-bold text-orange-700 flex items-center gap-2">
                    <Send size={14} /> Animales VENDIDOS desde este rancho ({investigacion.vendidos.length})
                  </span>
                  {expandVendidos ? <ChevronUp size={16} className="text-orange-500" /> : <ChevronDown size={16} className="text-orange-500" />}
                </button>
                {expandVendidos && (
                  investigacion.vendidos.length === 0
                    ? <p className="text-sm text-slate-400 text-center py-6">Sin ventas registradas</p>
                    : <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-slate-50"><tr>
                            <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500">Arete</th>
                            <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500">Raza</th>
                            <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500">Comprador</th>
                            <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500">Rancho destino</th>
                            <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500">Días</th>
                            <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500">Acción</th>
                          </tr></thead>
                          <tbody className="divide-y divide-slate-100">
                            {investigacion.vendidos.map((v: any) => (
                              <tr key={v.formularioId} className="hover:bg-orange-50/40">
                                <td className="px-4 py-2 font-mono text-emerald-600 font-medium">{v.areteAnimal}</td>
                                <td className="px-4 py-2 text-slate-600">{v.razaAnimal}</td>
                                <td className="px-4 py-2"><div>{v.compradorNombre}</div><div className="text-xs text-slate-400">{v.compradorEmail}</div></td>
                                <td className="px-4 py-2"><div className="font-medium">{v.compradorRancho || '—'}</div><div className="text-xs text-slate-400">{v.compradorClaveUPP}</div></td>
                                <td className="px-4 py-2"><Badge variant={diasVariant(v.diasTranscurridos)}>{v.diasTranscurridos}d</Badge></td>
                                <td className="px-4 py-2">
                                  {v.compradorUPPId && (
                                    <Button variant="secondary" size="sm" onClick={() => { setAccionModal({ uppId: v.compradorUPPId, uppNombre: v.compradorRancho || v.compradorNombre, direccion: 'venta' }); setAccionSeleccionada(''); setAccionMvzId(''); setAccionNotas(''); }}>
                                      Decidir
                                    </Button>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                )}
              </Card>

              {/* Animales COMPRADOS e introducidos a este rancho */}
              <Card padding="none" className="overflow-hidden">
                <button onClick={() => setExpandComprados(v => !v)}
                  className="w-full flex items-center justify-between px-4 py-3 bg-blue-50 border-b border-blue-100">
                  <span className="text-sm font-bold text-blue-700 flex items-center gap-2">
                    <Send size={14} className="rotate-180" /> Animales COMPRADOS e introducidos ({investigacion.comprados.length})
                  </span>
                  {expandComprados ? <ChevronUp size={16} className="text-blue-500" /> : <ChevronDown size={16} className="text-blue-500" />}
                </button>
                {expandComprados && (
                  investigacion.comprados.length === 0
                    ? <p className="text-sm text-slate-400 text-center py-6">Sin compras registradas</p>
                    : <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-slate-50"><tr>
                            <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500">Arete</th>
                            <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500">Raza</th>
                            <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500">Vendedor</th>
                            <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500">Rancho origen</th>
                            <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500">Días</th>
                            <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500">Acción</th>
                          </tr></thead>
                          <tbody className="divide-y divide-slate-100">
                            {investigacion.comprados.map((c: any) => (
                              <tr key={c.formularioId} className="hover:bg-blue-50/40">
                                <td className="px-4 py-2 font-mono text-emerald-600 font-medium">{c.areteAnimal}</td>
                                <td className="px-4 py-2 text-slate-600">{c.razaAnimal}</td>
                                <td className="px-4 py-2"><div>{c.vendedorNombre}</div><div className="text-xs text-slate-400">{c.vendedorEmail}</div></td>
                                <td className="px-4 py-2"><div className="font-medium">{c.vendedorRancho}</div><div className="text-xs text-slate-400">{c.vendedorClaveUPP}</div></td>
                                <td className="px-4 py-2"><Badge variant={diasVariant(c.diasTranscurridos)}>{c.diasTranscurridos}d</Badge></td>
                                <td className="px-4 py-2">
                                  <Button variant="secondary" size="sm" onClick={() => {
                                    const uppOrigen = upps.find((u: any) => u.claveUPP === c.vendedorClaveUPP);
                                    if (uppOrigen) investigar(uppOrigen.id);
                                    else setMsg(`Busca el rancho "${c.vendedorRancho}" (${c.vendedorClaveUPP}) en la lista para investigarlo`);
                                  }}>
                                    Investigar origen
                                  </Button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                )}
              </Card>
            </div>
          )}
        </div>
      </div>

      {/* ── MODAL: Confirmar cuarentena ── */}
      <Modal
        open={!!activarModal}
        onClose={() => setActivarModal(null)}
        title="Activar Cuarentena"
        footer={
          <>
            <Button variant="secondary" onClick={() => setActivarModal(null)}>Cancelar</Button>
            <Button variant="danger" onClick={activarCuarentena} loading={loading} disabled={!motivoCuarentena.trim()} icon={<ShieldOff size={14} />}>
              Activar cuarentena
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 mb-4">
          Se pondrá en <strong>CUARENTENA</strong> el rancho <strong>"{activarModal?.nombre}"</strong> y todos sus animales activos cambiarán a estado CUARENTENADO. Se generarán alertas en el sistema.
        </p>
        <label className="block text-sm font-medium text-slate-700 mb-1.5">Motivo de la cuarentena *</label>
        <textarea value={motivoCuarentena} onChange={e => setMotivoCuarentena(e.target.value)} rows={3}
          placeholder="Ej. Caso positivo de brucelosis detectado, brote de tuberculosis bovina..."
          className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 placeholder:text-slate-400 resize-none" />
      </Modal>

      {/* ── MODAL: Acción sobre rancho relacionado ── */}
      <Modal
        open={!!accionModal}
        onClose={() => setAccionModal(null)}
        title="Acción preventiva"
        footer={
          <>
            <Button variant="secondary" onClick={() => setAccionModal(null)}>Cancelar</Button>
            <Button variant="primary" onClick={ejecutarAccion} loading={savingAccion} disabled={!accionSeleccionada} icon={<CheckCircle size={14} />}>
              Aplicar acción
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-500 mb-4">Rancho relacionado: <strong>{accionModal?.uppNombre}</strong></p>

        <label className="block text-sm font-medium text-slate-700 mb-2">¿Qué se hará con este rancho?</label>
        <div className="space-y-2 mb-4">
          {[
            { val: 'poner_cuarentena', label: 'Poner en cuarentena', desc: 'Marca el rancho y sus animales como cuarentenados', icon: ShieldOff, iconBg: 'bg-red-50 text-red-600' },
            { val: 'enviar_mvz', label: 'Enviar MVZ a hacer estudios', desc: 'Notifica al propietario que se enviará un veterinario', icon: Stethoscope, iconBg: 'bg-blue-50 text-blue-600' },
            { val: 'nada', label: 'Sin acción (solo notificar)', desc: 'Informa al propietario que no se requiere acción', icon: CheckCircle, iconBg: 'bg-emerald-50 text-emerald-600' },
          ].map(op => (
            <label key={op.val} className={cn(
              'flex items-start gap-3 p-3 border rounded-lg cursor-pointer transition-colors',
              accionSeleccionada === op.val ? 'border-emerald-400 bg-emerald-50' : 'border-slate-200 hover:bg-slate-50'
            )}>
              <input type="radio" name="accion" value={op.val} checked={accionSeleccionada === op.val} onChange={() => setAccionSeleccionada(op.val)} className="mt-0.5 accent-emerald-600" />
              <span className={cn('w-7 h-7 rounded-lg flex items-center justify-center shrink-0', op.iconBg)}>
                <op.icon size={14} />
              </span>
              <div><div className="text-sm font-medium text-slate-800">{op.label}</div><div className="text-xs text-slate-500">{op.desc}</div></div>
            </label>
          ))}
        </div>

        {accionSeleccionada === 'enviar_mvz' && (
          <Select label="MVZ que se enviará" value={accionMvzId} onChange={e => setAccionMvzId(e.target.value)} containerClassName="mb-4">
            <option value="">Seleccionar MVZ (opcional)</option>
            {mvzLista.map((m: any) => <option key={m.id} value={m.id}>{m.nombre} {m.apellidos}</option>)}
          </Select>
        )}

        <Input label="Notas adicionales" value={accionNotas} onChange={e => setAccionNotas(e.target.value)} placeholder="Instrucciones, plazos, etc." />
      </Modal>
    </div>
  );
};

export default CuarentenaPage;
