import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getAnimales,
  getRegistrosPeso, registrarPeso, anularRegistroPeso,
  getRegistrosLeche, registrarLeche, anularRegistroLeche,
  getRegistrosReproductivos, getEstadoReproductivo,
  registrarEventoReproductivo, anularRegistroReproductivo,
  getHojaDeVida,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useUpp } from '../context/UppContext';
import {
  Scale, Milk, HeartPulse, ClipboardList, PlusCircle, X, ChevronRight,
  Search, Calendar, Trash2, AlertCircle,
} from 'lucide-react';

// ── helpers ──────────────────────────────────────────────────────────────────

const fmt = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
const today = () => new Date().toISOString().slice(0, 10);

const TIPO_REPRO_LABEL: Record<string, string> = {
  CELO_DETECTADO: 'Celo detectado',
  MONTA_NATURAL: 'Monta natural',
  INSEMINACION_ARTIFICIAL: 'Inseminación artificial',
  DIAGNOSTICO_GESTACION_POSITIVO: 'Diagnóstico gestación (+)',
  DIAGNOSTICO_GESTACION_NEGATIVO: 'Diagnóstico gestación (−)',
  ABORTO: 'Aborto',
  PARTO: 'Parto',
  SECADO: 'Secado',
};

const ESTADO_REPRO_LABEL: Record<string, string> = {
  VACIA: 'Vacía',
  EN_CELO_ESPERADO: 'En celo esperado',
  SERVIDA: 'Servida',
  GESTANTE: 'Gestante',
  PROXIMA_A_PARIR: 'Próxima a parir',
  SECA: 'Seca',
};

const ESTADO_REPRO_COLOR: Record<string, string> = {
  VACIA: 'bg-slate-100 text-slate-600',
  EN_CELO_ESPERADO: 'bg-yellow-100 text-yellow-700',
  SERVIDA: 'bg-blue-100 text-blue-700',
  GESTANTE: 'bg-emerald-100 text-emerald-700',
  PROXIMA_A_PARIR: 'bg-purple-100 text-purple-700',
  SECA: 'bg-orange-100 text-orange-700',
};

const CATEGORIA_COLOR: Record<string, string> = {
  SANITARIO: 'bg-blue-50 border-blue-200 text-blue-700',
  PESO: 'bg-slate-50 border-slate-200 text-slate-700',
  LECHE: 'bg-cyan-50 border-cyan-200 text-cyan-700',
  REPRODUCTIVO: 'bg-pink-50 border-pink-200 text-pink-700',
};

const CATEGORIA_ICON: Record<string, React.ElementType> = {
  SANITARIO: AlertCircle,
  PESO: Scale,
  LECHE: Milk,
  REPRODUCTIVO: HeartPulse,
};

// ── sub-componentes simples ───────────────────────────────────────────────────

const Tab: React.FC<{ label: string; icon: React.ElementType; active: boolean; onClick: () => void }> = ({ label, icon: Icon, active, onClick }) => (
  <button
    onClick={onClick}
    className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg transition-colors ${
      active ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
    }`}>
    <Icon size={16} />
    {label}
  </button>
);

const Modal: React.FC<{ open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode }> = ({ open, onClose, title, children, footer }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 transition-colors"><X size={18} /></button>
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-slate-100 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
};

const Btn: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger'; size?: 'sm' | 'md' }> = ({ variant = 'primary', size = 'md', className = '', children, ...props }) => {
  const base = 'inline-flex items-center gap-1.5 font-medium rounded-lg transition-colors disabled:opacity-50';
  const sz = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm';
  const v = variant === 'primary' ? 'bg-action hover:bg-action-hover text-white'
    : variant === 'danger' ? 'bg-red-50 hover:bg-red-100 text-red-600 border border-red-200'
    : 'bg-slate-100 hover:bg-slate-200 text-slate-700';
  return <button className={`${base} ${sz} ${v} ${className}`} {...props}>{children}</button>;
};

const Field: React.FC<{ label: string; required?: boolean; children: React.ReactNode }> = ({ label, required, children }) => (
  <div>
    <label className="block text-sm font-medium text-slate-700 mb-1">{label}{required && <span className="text-red-500 ml-0.5">*</span>}</label>
    {children}
  </div>
);

const inputCls = 'w-full border border-slate-300 rounded-lg px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent placeholder-slate-400';
const selectCls = inputCls;

// ── página principal ──────────────────────────────────────────────────────────

const ControlGanaderoPage: React.FC = () => {
  const { user } = useAuth();
  const { selectedUpp } = useUpp();
  const navigate = useNavigate();

  // selección de animal
  const [busqueda, setBusqueda] = useState('');
  const [animales, setAnimales] = useState<any[]>([]);
  const [loadingAnimales, setLoadingAnimales] = useState(false);
  const [animalSel, setAnimalSel] = useState<any>(null);
  const [showDropdown, setShowDropdown] = useState(false);

  // tab activa
  const [tab, setTab] = useState<'peso' | 'leche' | 'reproductivo' | 'hoja'>('peso');

  // datos
  const [registrosPeso, setRegistrosPeso] = useState<any[]>([]);
  const [registrosLeche, setRegistrosLeche] = useState<any[]>([]);
  const [registrosRepro, setRegistrosRepro] = useState<any[]>([]);
  const [estadoRepro, setEstadoRepro] = useState<any>(null);
  const [hojaDeVida, setHojaDeVida] = useState<any[]>([]);
  const [loadingDatos, setLoadingDatos] = useState(false);

  // confirmación de anulación
  const [confirmarAnular, setConfirmarAnular] = useState<{ id: string; tipo: 'peso' | 'leche' | 'repro' } | null>(null);

  // modales
  const [showPeso, setShowPeso] = useState(false);
  const [pesoForm, setPesoForm] = useState({ peso: '', fecha: today(), observaciones: '' });
  const [pesoMsg, setPesoMsg] = useState('');

  const [showLeche, setShowLeche] = useState(false);
  const [lecheForm, setLecheForm] = useState({ litros: '', fecha: today(), turno: 'TOTAL_DIA', observaciones: '' });
  const [lecheMsg, setLecheMsg] = useState('');

  const [showRepro, setShowRepro] = useState(false);
  const [reproForm, setReproForm] = useState({ tipo: '', fecha: today(), resultado: '', toroSemental: '', idSemen: '', observaciones: '' });
  const [reproMsg, setReproMsg] = useState('');

  // filtro hoja
  const [hojaDesde, setHojaDesde] = useState('');
  const [hojaHasta, setHojaHasta] = useState('');

  // ── buscar animales ──
  useEffect(() => {
    if (busqueda.length < 2) { setAnimales([]); return; }
    const t = setTimeout(async () => {
      setLoadingAnimales(true);
      try {
        const res = await getAnimales({ buscar: busqueda, limit: 10, uppId: selectedUpp?.id });
        setAnimales(res.data.data || []);
        setShowDropdown(true);
      } catch { /* */ } finally { setLoadingAnimales(false); }
    }, 300);
    return () => clearTimeout(t);
  }, [busqueda, selectedUpp]);

  // ── cargar datos del animal seleccionado ──
  const fetchDatos = useCallback(async (a: any) => {
    if (!a) return;
    setLoadingDatos(true);
    try {
      const [peso, leche, repro, estado, hoja] = await Promise.allSettled([
        getRegistrosPeso(a.id),
        getRegistrosLeche(a.id),
        getRegistrosReproductivos(a.id),
        a.sexo?.toUpperCase() === 'HEMBRA' ? getEstadoReproductivo(a.id) : Promise.resolve({ data: null }),
        getHojaDeVida(a.id, hojaDesde || undefined, hojaHasta || undefined),
      ]);
      if (peso.status === 'fulfilled') setRegistrosPeso(peso.value.data?.data || []);
      if (leche.status === 'fulfilled') setRegistrosLeche(leche.value.data?.data || []);
      if (repro.status === 'fulfilled') setRegistrosRepro(repro.value.data || []);
      if (estado.status === 'fulfilled') setEstadoRepro(estado.value.data);
      if (hoja.status === 'fulfilled') setHojaDeVida(hoja.value.data || []);
    } finally { setLoadingDatos(false); }
  }, [hojaDesde, hojaHasta]);

  useEffect(() => { fetchDatos(animalSel); }, [animalSel, fetchDatos]);

  const seleccionar = (a: any) => {
    setAnimalSel(a);
    setBusqueda(`${a.nombre || a.areteNacional} — ${a.areteNacional}`);
    setShowDropdown(false);
    setTab('peso');
  };

  // ── handlers mutación ──
  const handlePeso = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pesoForm.peso) return;
    setPesoMsg('');
    try {
      await registrarPeso({ animalId: animalSel.id, peso: parseFloat(pesoForm.peso), fecha: pesoForm.fecha, observaciones: pesoForm.observaciones || undefined });
      setShowPeso(false);
      setPesoForm({ peso: '', fecha: today(), observaciones: '' });
      fetchDatos(animalSel);
    } catch (err: any) { setPesoMsg(err.response?.data?.error || 'Error al registrar peso'); }
  };

  const handleLeche = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lecheForm.litros) return;
    setLecheMsg('');
    try {
      await registrarLeche({ animalId: animalSel.id, fecha: lecheForm.fecha, turno: lecheForm.turno, litros: parseFloat(lecheForm.litros), observaciones: lecheForm.observaciones || undefined });
      setShowLeche(false);
      setLecheForm({ litros: '', fecha: today(), turno: 'TOTAL_DIA', observaciones: '' });
      fetchDatos(animalSel);
    } catch (err: any) { setLecheMsg(err.response?.data?.error || 'Error al registrar leche'); }
  };

  const handleRepro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reproForm.tipo) return;
    setReproMsg('');
    try {
      await registrarEventoReproductivo({
        animalId: animalSel.id, tipo: reproForm.tipo, fecha: reproForm.fecha,
        resultado: reproForm.resultado || undefined,
        toroSemental: reproForm.toroSemental || undefined,
        idSemen: reproForm.idSemen || undefined,
        observaciones: reproForm.observaciones || undefined,
      });
      setShowRepro(false);
      setReproForm({ tipo: '', fecha: today(), resultado: '', toroSemental: '', idSemen: '', observaciones: '' });
      fetchDatos(animalSel);
    } catch (err: any) { setReproMsg(err.response?.data?.error || 'Error al registrar evento'); }
  };

  const handleAnularPeso = (id: string) => setConfirmarAnular({ id, tipo: 'peso' });
  const handleAnularLeche = (id: string) => setConfirmarAnular({ id, tipo: 'leche' });
  const handleAnularRepro = (id: string) => setConfirmarAnular({ id, tipo: 'repro' });

  const ejecutarAnulacion = async () => {
    if (!confirmarAnular) return;
    try {
      if (confirmarAnular.tipo === 'peso') await anularRegistroPeso(confirmarAnular.id);
      else if (confirmarAnular.tipo === 'leche') await anularRegistroLeche(confirmarAnular.id);
      else await anularRegistroReproductivo(confirmarAnular.id);
      fetchDatos(animalSel);
    } catch { /* */ } finally { setConfirmarAnular(null); }
  };

  // ── render ──
  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <ClipboardList size={24} className="text-emerald-600" /> Control Ganadero
        </h1>
        <p className="text-slate-500 text-sm mt-1">Registros internos de manejo — peso, producción de leche y eventos reproductivos</p>
      </div>

      {/* Buscador de animal */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <p className="text-sm font-medium text-slate-700 mb-2">Selecciona un animal</p>
        <div className="relative max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            className="w-full pl-9 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            placeholder="Buscar por nombre o arete…"
            value={busqueda}
            onChange={e => { setBusqueda(e.target.value); setAnimalSel(null); }}
            onFocus={() => animales.length > 0 && setShowDropdown(true)}
          />
          {showDropdown && (
            <div className="absolute z-20 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-56 overflow-y-auto">
              {loadingAnimales && <p className="p-3 text-sm text-slate-400">Buscando…</p>}
              {!loadingAnimales && animales.length === 0 && <p className="p-3 text-sm text-slate-400">Sin resultados</p>}
              {animales.map(a => (
                <button key={a.id} onClick={() => seleccionar(a)}
                  className="w-full text-left px-4 py-2.5 hover:bg-emerald-50 transition-colors flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{a.nombre || '—'} <span className="font-mono text-xs text-slate-500">{a.areteNacional}</span></p>
                    <p className="text-xs text-slate-400">{a.sexo} · {a.raza} · {a.upp?.nombre}</p>
                  </div>
                  <ChevronRight size={14} className="text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
        {animalSel && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
              <span className="text-sm font-semibold text-emerald-800">{animalSel.nombre || animalSel.areteNacional}</span>
              <span className="text-xs font-mono text-emerald-600">{animalSel.areteNacional}</span>
              <span className="text-xs text-emerald-500">· {animalSel.sexo} · {animalSel.raza}</span>
            </div>
            <button onClick={() => navigate(`/animales/${animalSel.id}`)}
              className="text-xs text-emerald-600 hover:underline flex items-center gap-1">
              Ver ficha completa <ChevronRight size={12} />
            </button>
          </div>
        )}
      </div>

      {/* Panel de datos */}
      {animalSel && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {/* Tabs */}
          <div className="flex flex-wrap gap-1.5 p-4 border-b border-slate-100 bg-slate-50">
            <Tab label="Peso" icon={Scale} active={tab === 'peso'} onClick={() => setTab('peso')} />
            {animalSel.sexo?.toUpperCase() === 'HEMBRA' && (
              <Tab label="Producción Leche" icon={Milk} active={tab === 'leche'} onClick={() => setTab('leche')} />
            )}
            {animalSel.sexo?.toUpperCase() === 'HEMBRA' && (
              <Tab label="Reproductivo" icon={HeartPulse} active={tab === 'reproductivo'} onClick={() => setTab('reproductivo')} />
            )}
            <Tab label="Hoja de Vida" icon={ClipboardList} active={tab === 'hoja'} onClick={() => setTab('hoja')} />
          </div>

          <div className="p-5">
            {loadingDatos ? (
              <div className="space-y-2">
                {[...Array(4)].map((_, i) => <div key={i} className="h-10 bg-slate-100 rounded-lg animate-pulse" />)}
              </div>
            ) : (
              <>
                {/* ── TAB PESO ── */}
                {tab === 'peso' && (
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-semibold text-slate-800 flex items-center gap-2"><Scale size={16} className="text-slate-500" /> Historial de peso</h3>
                      <Btn size="sm" onClick={() => { setPesoMsg(''); setShowPeso(true); }}><PlusCircle size={14} /> Registrar</Btn>
                    </div>
                    {registrosPeso.length === 0 ? (
                      <p className="text-sm text-slate-400 text-center py-8">Sin registros de peso</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead><tr className="border-b border-slate-100 text-slate-500 text-xs uppercase tracking-wide">
                            <th className="pb-2 text-left font-medium">Fecha</th>
                            <th className="pb-2 text-right font-medium">Peso (kg)</th>
                            <th className="pb-2 text-left font-medium pl-4">Observaciones</th>
                            <th className="pb-2 text-left font-medium pl-4">Registrado por</th>
                            <th className="pb-2" />
                          </tr></thead>
                          <tbody className="divide-y divide-slate-50">
                            {registrosPeso.map((r: any) => (
                              <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                                <td className="py-2.5 text-slate-700">{fmt(r.fecha)}</td>
                                <td className="py-2.5 text-right font-semibold text-slate-900">{r.peso}</td>
                                <td className="py-2.5 pl-4 text-slate-500 text-xs">{r.observaciones || '—'}</td>
                                <td className="py-2.5 pl-4 text-slate-400 text-xs">{r.registradoPor?.nombre} {r.registradoPor?.apellidos}</td>
                                <td className="py-2.5 text-right">
                                  <button onClick={() => handleAnularPeso(r.id)} title="Anular"
                                    className="text-slate-300 hover:text-red-500 transition-colors p-1"><Trash2 size={13} /></button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* ── TAB LECHE ── */}
                {tab === 'leche' && animalSel.sexo?.toUpperCase() === 'HEMBRA' && (
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-semibold text-slate-800 flex items-center gap-2"><Milk size={16} className="text-cyan-500" /> Producción de leche</h3>
                      <Btn size="sm" onClick={() => { setLecheMsg(''); setShowLeche(true); }}><PlusCircle size={14} /> Registrar</Btn>
                    </div>
                    {registrosLeche.length === 0 ? (
                      <p className="text-sm text-slate-400 text-center py-8">Sin registros de leche</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead><tr className="border-b border-slate-100 text-slate-500 text-xs uppercase tracking-wide">
                            <th className="pb-2 text-left font-medium">Fecha</th>
                            <th className="pb-2 text-left font-medium pl-3">Turno</th>
                            <th className="pb-2 text-right font-medium">Litros</th>
                            <th className="pb-2 text-left font-medium pl-4">Observaciones</th>
                            <th className="pb-2 text-left font-medium pl-4">Registrado por</th>
                            <th className="pb-2" />
                          </tr></thead>
                          <tbody className="divide-y divide-slate-50">
                            {registrosLeche.map((r: any) => (
                              <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                                <td className="py-2.5 text-slate-700">{fmt(r.fecha)}</td>
                                <td className="py-2.5 pl-3">
                                  <span className="text-xs bg-cyan-50 text-cyan-700 border border-cyan-200 rounded px-1.5 py-0.5 font-medium">
                                    {r.turno === 'MANANA' ? 'Mañana' : r.turno === 'TARDE' ? 'Tarde' : 'Total día'}
                                  </span>
                                </td>
                                <td className="py-2.5 text-right font-semibold text-slate-900">{r.litros} L</td>
                                <td className="py-2.5 pl-4 text-slate-500 text-xs">{r.observaciones || '—'}</td>
                                <td className="py-2.5 pl-4 text-slate-400 text-xs">{r.registradoPor?.nombre} {r.registradoPor?.apellidos}</td>
                                <td className="py-2.5 text-right">
                                  <button onClick={() => handleAnularLeche(r.id)} title="Anular"
                                    className="text-slate-300 hover:text-red-500 transition-colors p-1"><Trash2 size={13} /></button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* ── TAB REPRODUCTIVO ── */}
                {tab === 'reproductivo' && animalSel.sexo?.toUpperCase() === 'HEMBRA' && (
                  <div className="space-y-5">
                    {/* Estado reproductivo */}
                    {estadoRepro && (
                      <div className="bg-slate-50 rounded-xl p-4 flex flex-wrap gap-4 items-start">
                        <div>
                          <p className="text-xs text-slate-500 mb-1">Estado</p>
                          <span className={`text-sm font-semibold px-2.5 py-1 rounded-full ${ESTADO_REPRO_COLOR[estadoRepro.estadoReproductivo] || 'bg-slate-100 text-slate-600'}`}>
                            {ESTADO_REPRO_LABEL[estadoRepro.estadoReproductivo] || estadoRepro.estadoReproductivo}
                          </span>
                        </div>
                        {estadoRepro.diasAbiertos != null && (
                          <div>
                            <p className="text-xs text-slate-500 mb-1">Días abiertos</p>
                            <p className="text-lg font-bold text-slate-800">{estadoRepro.diasAbiertos}</p>
                          </div>
                        )}
                        {estadoRepro.fechaProbableParto && (
                          <div>
                            <p className="text-xs text-slate-500 mb-1">Fecha probable parto</p>
                            <p className="text-sm font-semibold text-purple-700">{fmt(estadoRepro.fechaProbableParto)}</p>
                          </div>
                        )}
                        {estadoRepro.proximoCeloEsperado && (
                          <div>
                            <p className="text-xs text-slate-500 mb-1">Próximo celo esperado</p>
                            <p className="text-sm font-semibold text-yellow-700">{fmt(estadoRepro.proximoCeloEsperado)}</p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Lista de eventos */}
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="font-semibold text-slate-800 flex items-center gap-2"><HeartPulse size={16} className="text-pink-500" /> Eventos reproductivos</h3>
                        <Btn size="sm" onClick={() => { setReproMsg(''); setShowRepro(true); }}><PlusCircle size={14} /> Registrar</Btn>
                      </div>
                      {registrosRepro.length === 0 ? (
                        <p className="text-sm text-slate-400 text-center py-8">Sin eventos reproductivos</p>
                      ) : (
                        <div className="space-y-2">
                          {registrosRepro.map((r: any) => (
                            <div key={r.id} className="flex items-start gap-3 p-3 border border-slate-100 rounded-xl hover:bg-slate-50 transition-colors">
                              <div className="flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-medium text-slate-800">{TIPO_REPRO_LABEL[r.tipo] || r.tipo}</span>
                                  {r.resultado && (
                                    <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${r.resultado === 'POSITIVO' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                                      {r.resultado}
                                    </span>
                                  )}
                                  <span className="text-xs text-slate-400 flex items-center gap-1"><Calendar size={11} />{fmt(r.fecha)}</span>
                                </div>
                                {(r.toroSemental || r.idSemen || r.observaciones) && (
                                  <p className="text-xs text-slate-500 mt-1">
                                    {r.toroSemental && `Toro: ${r.toroSemental} · `}
                                    {r.idSemen && `Semen: ${r.idSemen} · `}
                                    {r.observaciones}
                                  </p>
                                )}
                                <p className="text-xs text-slate-400 mt-0.5">{r.registradoPor?.nombre} {r.registradoPor?.apellidos}</p>
                              </div>
                              <button onClick={() => handleAnularRepro(r.id)} title="Anular"
                                className="text-slate-300 hover:text-red-500 transition-colors p-1 mt-0.5 shrink-0"><Trash2 size={13} /></button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ── TAB HOJA DE VIDA ── */}
                {tab === 'hoja' && (
                  <div>
                    {/* Filtros de fecha */}
                    <div className="flex flex-wrap gap-3 mb-4 items-end">
                      <div>
                        <label className="text-xs text-slate-500 mb-1 block">Desde</label>
                        <input type="date" value={hojaDesde} onChange={e => setHojaDesde(e.target.value)}
                          className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                      </div>
                      <div>
                        <label className="text-xs text-slate-500 mb-1 block">Hasta</label>
                        <input type="date" value={hojaHasta} onChange={e => setHojaHasta(e.target.value)}
                          className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
                      </div>
                      {(hojaDesde || hojaHasta) && (
                        <button onClick={() => { setHojaDesde(''); setHojaHasta(''); }} className="text-xs text-slate-500 hover:text-slate-800 underline">Limpiar</button>
                      )}
                    </div>

                    {hojaDeVida.length === 0 ? (
                      <p className="text-sm text-slate-400 text-center py-8">Sin registros en el periodo seleccionado</p>
                    ) : (
                      <div className="space-y-2">
                        {hojaDeVida.map((h: any) => {
                          const Icon = CATEGORIA_ICON[h.categoria] || ClipboardList;
                          return (
                            <div key={h.id} className={`flex items-start gap-3 p-3 border rounded-xl ${CATEGORIA_COLOR[h.categoria] || 'bg-slate-50 border-slate-200 text-slate-700'}`}>
                              <Icon size={15} className="mt-0.5 shrink-0" />
                              <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-medium">{h.resumen}</span>
                                  <span className="text-xs opacity-70 flex items-center gap-1"><Calendar size={11} />{fmt(h.fecha)}</span>
                                </div>
                                {h.detalle && <p className="text-xs opacity-80 mt-0.5 truncate">{h.detalle}</p>}
                                {h.registradoPor && <p className="text-xs opacity-60 mt-0.5">{h.registradoPor}</p>}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ── MODAL PESO ── */}
      <Modal open={showPeso} onClose={() => setShowPeso(false)} title="Registrar Peso"
        footer={<>
          <Btn variant="secondary" onClick={() => setShowPeso(false)}>Cancelar</Btn>
          <Btn type="submit" form="form-peso">Guardar</Btn>
        </>}>
        {pesoMsg && <div className="mb-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{pesoMsg}</div>}
        <form id="form-peso" onSubmit={handlePeso} className="space-y-4">
          <Field label="Peso (kg)" required>
            <input className={inputCls} type="number" inputMode="decimal" step="0.1" min="0" required placeholder="320"
              value={pesoForm.peso} onChange={e => setPesoForm(p => ({ ...p, peso: e.target.value }))} />
          </Field>
          <Field label="Fecha" required>
            <input className={inputCls} type="date" required
              value={pesoForm.fecha} onChange={e => setPesoForm(p => ({ ...p, fecha: e.target.value }))} />
          </Field>
          <Field label="Observaciones">
            <input className={inputCls} placeholder="Opcional"
              value={pesoForm.observaciones} onChange={e => setPesoForm(p => ({ ...p, observaciones: e.target.value }))} />
          </Field>
        </form>
      </Modal>

      {/* ── MODAL LECHE ── */}
      <Modal open={showLeche} onClose={() => setShowLeche(false)} title="Registrar Producción de Leche"
        footer={<>
          <Btn variant="secondary" onClick={() => setShowLeche(false)}>Cancelar</Btn>
          <Btn type="submit" form="form-leche">Guardar</Btn>
        </>}>
        {lecheMsg && <div className="mb-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{lecheMsg}</div>}
        <form id="form-leche" onSubmit={handleLeche} className="space-y-4">
          <Field label="Fecha" required>
            <input className={inputCls} type="date" required
              value={lecheForm.fecha} onChange={e => setLecheForm(p => ({ ...p, fecha: e.target.value }))} />
          </Field>
          <Field label="Turno">
            <select className={selectCls} value={lecheForm.turno} onChange={e => setLecheForm(p => ({ ...p, turno: e.target.value }))}>
              <option value="MANANA">Mañana</option>
              <option value="TARDE">Tarde</option>
              <option value="TOTAL_DIA">Total del día</option>
            </select>
          </Field>
          <Field label="Litros" required>
            <input className={inputCls} type="number" inputMode="decimal" step="0.1" min="0" required placeholder="15.5"
              value={lecheForm.litros} onChange={e => setLecheForm(p => ({ ...p, litros: e.target.value }))} />
          </Field>
          <Field label="Observaciones">
            <input className={inputCls} placeholder="Opcional"
              value={lecheForm.observaciones} onChange={e => setLecheForm(p => ({ ...p, observaciones: e.target.value }))} />
          </Field>
        </form>
      </Modal>

      {/* ── MODAL CONFIRMAR ANULACIÓN ── */}
      <Modal open={!!confirmarAnular} onClose={() => setConfirmarAnular(null)} title="Anular registro"
        footer={<>
          <Btn variant="secondary" onClick={() => setConfirmarAnular(null)}>Cancelar</Btn>
          <Btn variant="danger" onClick={ejecutarAnulacion}>Sí, anular</Btn>
        </>}>
        <p className="text-sm text-slate-700">¿Confirmas que deseas anular este registro? Esta acción es irreversible.</p>
      </Modal>

      {/* ── MODAL REPRODUCTIVO ── */}
      <Modal open={showRepro} onClose={() => setShowRepro(false)} title="Registrar Evento Reproductivo"
        footer={<>
          <Btn variant="secondary" onClick={() => setShowRepro(false)}>Cancelar</Btn>
          <Btn type="submit" form="form-repro">Guardar</Btn>
        </>}>
        {reproMsg && <div className="mb-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{reproMsg}</div>}
        <form id="form-repro" onSubmit={handleRepro} className="space-y-4">
          <Field label="Tipo de evento" required>
            <select className={selectCls} required value={reproForm.tipo} onChange={e => setReproForm(p => ({ ...p, tipo: e.target.value }))}>
              <option value="">Seleccionar…</option>
              {Object.entries(TIPO_REPRO_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Field label="Fecha" required>
            <input className={inputCls} type="date" required
              value={reproForm.fecha} onChange={e => setReproForm(p => ({ ...p, fecha: e.target.value }))} />
          </Field>
          {(reproForm.tipo === 'DIAGNOSTICO_GESTACION_POSITIVO' || reproForm.tipo === 'DIAGNOSTICO_GESTACION_NEGATIVO') && (
            <Field label="Resultado">
              <select className={selectCls} value={reproForm.resultado} onChange={e => setReproForm(p => ({ ...p, resultado: e.target.value }))}>
                <option value="">—</option>
                <option value="POSITIVO">Positivo</option>
                <option value="NEGATIVO">Negativo</option>
              </select>
            </Field>
          )}
          {reproForm.tipo === 'MONTA_NATURAL' && (
            <Field label="Arete / ID del toro">
              <input className={inputCls} placeholder="Ej. DGO-00123"
                value={reproForm.toroSemental} onChange={e => setReproForm(p => ({ ...p, toroSemental: e.target.value }))} />
            </Field>
          )}
          {reproForm.tipo === 'INSEMINACION_ARTIFICIAL' && (
            <Field label="ID / lote de semen (pajilla)">
              <input className={inputCls} placeholder="Ej. LOT-2024-001"
                value={reproForm.idSemen} onChange={e => setReproForm(p => ({ ...p, idSemen: e.target.value }))} />
            </Field>
          )}
          <Field label="Observaciones">
            <input className={inputCls} placeholder="Opcional"
              value={reproForm.observaciones} onChange={e => setReproForm(p => ({ ...p, observaciones: e.target.value }))} />
          </Field>
        </form>
      </Modal>
    </div>
  );
};

export default ControlGanaderoPage;
