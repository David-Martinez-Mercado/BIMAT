import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Thermometer, MapPin, Bell, BellOff, Radio, Wifi, AlertTriangle, Play,
  Heart, Activity, Wind, ShieldAlert, Users, RefreshCw, LucideIcon, Network,
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { getDashboardIot, getAlertasIot, getLecturasIot, getNodosIot, getCuarentenaContactos, getMapaDistanciasIot, simularIot, marcarAlertaIotLeida } from '../services/api';
import MapaDistanciasIot from '../components/MapaDistanciasIot';
import { useToast } from '../context/ToastContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge, { BadgeVariant } from '../components/ui/Badge';
import Alert, { AlertVariant } from '../components/ui/Alert';
import Tabs from '../components/ui/Tabs';
import DataTable, { DataTableColumn } from '../components/ui/DataTable';
import EmptyState from '../components/ui/EmptyState';
import KPIWidget, { KPIAccent } from '../components/ui/KPIWidget';
import StatCard from '../components/ui/StatCard';
import { Skeleton, SkeletonCard } from '../components/ui/Skeleton';
import { cn } from '../utils/cn';

const SEVERIDAD_VARIANT: Record<string, AlertVariant> = {
  CRITICA: 'danger', ALTA: 'warning', MEDIA: 'warning', BAJA: 'info',
};

const ACTIVIDAD_VARIANT: Record<string, BadgeVariant> = {
  reposo: 'info', caminando: 'success', comiendo: 'warning', corriendo: 'danger',
};

function bateriaColor(v?: number | null) {
  const b = v ?? 0;
  return b > 50 ? 'bg-emerald-500' : b > 20 ? 'bg-amber-400' : 'bg-red-400';
}

const TAB_DEFS = [
  { key: 'dashboard', label: 'Resumen', icon: Activity },
  { key: 'lecturas', label: 'Lecturas', icon: Wifi },
  { key: 'alertas', label: 'Alertas', icon: AlertTriangle },
  { key: 'nodos', label: 'Nodos', icon: Radio },
  { key: 'mapa', label: 'Mapa de Distancias', icon: Network },
  { key: 'cuarentena', label: 'Cuarentena', icon: ShieldAlert },
];

const IoTPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [dashboard, setDashboard]         = useState<any>(null);
  const [alertas, setAlertas]             = useState<any[]>([]);
  const [lecturas, setLecturas]           = useState<any[]>([]);
  const [nodos, setNodos]                 = useState<any[]>([]);
  const [cuarentena, setCuarentena]       = useState<any[]>([]);
  const [mapaDistancias, setMapaDistancias] = useState<{ nodos: any[]; pares: any[] }>({ nodos: [], pares: [] });
  const [loading, setLoading]             = useState(true);
  const [loadingCuarentena, setLoadingCuarentena] = useState(false);
  const [loadingMapa, setLoadingMapa]     = useState(false);
  const [tab, setTab] = useState<'dashboard' | 'lecturas' | 'alertas' | 'nodos' | 'mapa' | 'cuarentena'>('dashboard');
  const [simulando, setSimulando] = useState(false);

  const esAdmin = user?.rol === 'ADMIN' || user?.rol === 'SUPER_ADMIN';

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [dashRes, alertRes, lecRes, nodosRes] = await Promise.all([
        getDashboardIot(),
        getAlertasIot({ limit: 30 }),
        getLecturasIot({ limit: 50 }),
        getNodosIot(),
      ]);
      setDashboard(dashRes.data);
      setAlertas(alertRes.data || []);
      setLecturas(lecRes.data || []);
      setNodos(nodosRes.data || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const fetchCuarentena = async () => {
    setLoadingCuarentena(true);
    try {
      const res = await getCuarentenaContactos();
      setCuarentena(res.data || []);
    } catch (e) { console.error(e); }
    finally { setLoadingCuarentena(false); }
  };

  const fetchMapaDistancias = async () => {
    setLoadingMapa(true);
    try {
      const res = await getMapaDistanciasIot();
      setMapaDistancias(res.data || { nodos: [], pares: [] });
    } catch (e) { console.error(e); }
    finally { setLoadingMapa(false); }
  };

  useEffect(() => { fetchAll(); }, []);
  useEffect(() => { if (tab === 'cuarentena') fetchCuarentena(); }, [tab]);
  useEffect(() => { if (tab === 'mapa') fetchMapaDistancias(); }, [tab]);

  const simular = async () => {
    setSimulando(true);
    try {
      const res = await simularIot();
      toast.success(res.data.message || 'Lecturas simuladas correctamente');
      fetchAll();
    } catch (e: any) { toast.error(e.response?.data?.error || 'Error al simular lecturas'); }
    finally { setSimulando(false); }
  };

  const marcarLeida = async (id: string) => {
    try { await marcarAlertaIotLeida(id); fetchAll(); }
    catch (e) { console.error(e); }
  };

  const alertasSinLeer = alertas.filter(a => !a.leida).length;

  const kpis: { label: string; value: React.ReactNode; icon: LucideIcon; accent: KPIAccent }[] = [
    { label: 'Nodos activos', value: dashboard?.nodosActivos ?? 0, icon: Radio, accent: 'primary' },
    { label: 'Temp. promedio', value: `${dashboard?.temperatura?.promedio?.toFixed(1) ?? '—'}°C`, icon: Thermometer, accent: 'neutral' },
    { label: 'Lecturas totales', value: dashboard?.totalLecturas ?? 0, icon: Wifi, accent: 'info' },
    { label: 'Alertas sin leer', value: dashboard?.alertasNoLeidas ?? 0, icon: Bell, accent: (dashboard?.alertasNoLeidas ?? 0) > 0 ? 'danger' : 'primary' },
  ];

  const chartData = [...(dashboard?.ultimasLecturas || [])]
    .slice().reverse()
    .map((l: any) => ({ time: new Date(l.timestamp).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }), temp: l.temperatura }));

  const lecturaColumns: DataTableColumn<any>[] = [
    { key: 'animal', header: 'Animal', render: l => (
      <div>
        <span className="font-mono text-emerald-600">{l.animal?.areteNacional}</span>
        {l.animal?.nombre && <span className="text-xs text-slate-400 block">{l.animal.nombre}</span>}
      </div>
    ) },
    { key: 'temperatura', header: 'Temp', render: l => (
      <span className={cn('font-bold', (l.temperatura || 0) > 40 ? 'text-red-600' : 'text-emerald-600')}>{l.temperatura?.toFixed(1)}°C</span>
    ) },
    { key: 'actividad', header: 'Actividad', render: l => l.actividad
      ? <Badge variant={ACTIVIDAD_VARIANT[l.actividad] || 'neutral'}>{l.actividad}</Badge>
      : <span className="text-slate-300 text-xs">—</span> },
    { key: 'bpm', header: 'BPM', render: l => l.ritmoCardiaco
      ? <span className="flex items-center gap-1 text-pink-600"><Heart size={12} /> {l.ritmoCardiaco}</span>
      : <span className="text-slate-300 text-xs">—</span> },
    { key: 'estres', header: 'Estrés', render: l => (l.estres !== null && l.estres !== undefined)
      ? <div className="flex items-center gap-1.5">
          <div className="w-14 h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div className={cn('h-full rounded-full', l.estres > 75 ? 'bg-red-500' : l.estres > 50 ? 'bg-amber-400' : 'bg-emerald-400')} style={{ width: `${l.estres}%` }} />
          </div>
          <span className={cn('text-xs', l.estres > 75 ? 'text-red-600 font-semibold' : 'text-slate-500')}>{l.estres}%</span>
        </div>
      : <span className="text-slate-300 text-xs">—</span> },
    { key: 'o2', header: 'O₂', render: l => l.saturacionO2
      ? <span className="text-sky-600">{l.saturacionO2}%</span>
      : <span className="text-slate-300 text-xs">—</span> },
    { key: 'coords', header: 'Coordenadas', render: l => <span className="text-xs text-slate-500 font-mono">{l.latitud?.toFixed(4)}, {l.longitud?.toFixed(4)}</span> },
    { key: 'nodo', header: 'Nodo', render: l => l.nodoId },
    { key: 'rssi', header: 'RSSI', render: l => `${l.rssi} dBm` },
    { key: 'bateria', header: 'Bat', render: l => (l.bateria !== null && l.bateria !== undefined)
      ? <div className="flex items-center gap-1.5">
          <div className="w-10 h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div className={cn('h-full rounded-full', bateriaColor(l.bateria))} style={{ width: `${l.bateria}%` }} />
          </div>
          <span className="text-xs text-slate-500">{Math.round(l.bateria)}%</span>
        </div>
      : <span className="text-slate-300 text-xs">—</span> },
    { key: 'hora', header: 'Hora', render: l => <span className="text-xs text-slate-400 whitespace-nowrap">{new Date(l.timestamp).toLocaleString('es-MX')}</span> },
  ];

  if (loading) {
    return (
      <div>
        <div className="flex items-center justify-between mb-6">
          <div><Skeleton className="h-7 w-48 mb-2" /><Skeleton className="h-4 w-64" /></div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
        <SkeletonCard />
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2"><Radio size={26} className="text-emerald-600" /> IoT & Sensores</h1>
          <p className="text-slate-500 text-sm mt-1">Monitoreo en tiempo real de la red LoRa/Mesh</p>
        </div>
        {esAdmin && (
          <Button variant="primary" icon={<Play size={16} />} loading={simulando} onClick={simular}>
            {simulando ? 'Simulando...' : 'Simular Lecturas'}
          </Button>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {kpis.map((k, i) => <KPIWidget key={i} label={k.label} value={k.value} icon={k.icon} accent={k.accent} />)}
      </div>

      {/* Tabs */}
      <Tabs
        className="mb-5"
        tabs={TAB_DEFS.map(t => ({
          ...t,
          badge: t.key === 'alertas' ? (alertasSinLeer || undefined) : t.key === 'cuarentena' ? (cuarentena.length || undefined) : undefined,
        }))}
        active={tab}
        onChange={(k) => setTab(k as any)}
      />

      {/* ── Dashboard tab ─────────────────────────────────────────── */}
      {tab === 'dashboard' && dashboard?.ultimasLecturas && (
        <div className="space-y-5 fade-up">
          {chartData.length > 0 && (
            <Card padding="md">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Tendencia de temperatura</h3>
              <ResponsiveContainer width="100%" height={180}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="tempGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} domain={['auto', 'auto']} unit="°C" />
                  <Tooltip />
                  <Area type="monotone" dataKey="temp" stroke="#059669" strokeWidth={2} fill="url(#tempGradient)" name="Temperatura" unit="°C" />
                </AreaChart>
              </ResponsiveContainer>
            </Card>
          )}

          <Card padding="md">
            <h3 className="text-sm font-semibold text-slate-700 mb-3">Últimas Lecturas</h3>
            <div className="space-y-2">
              {dashboard.ultimasLecturas.map((l: any) => (
                <div key={l.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-slate-50 rounded-lg">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className={cn('text-base font-bold', (l.temperatura || 0) > 40 ? 'text-red-600' : 'text-emerald-600')}>
                      {l.temperatura?.toFixed(1)}°C
                    </span>
                    <span className="font-mono text-sm text-slate-700">{l.animal?.areteNacional}</span>
                    {l.animal?.nombre && <span className="text-sm text-slate-500">{l.animal.nombre}</span>}
                    {l.actividad && <Badge variant={ACTIVIDAD_VARIANT[l.actividad] || 'neutral'}>{l.actividad}</Badge>}
                    {l.ritmoCardiaco && (
                      <span className="flex items-center gap-1 text-xs text-pink-600">
                        <Heart size={11} /> {l.ritmoCardiaco} BPM
                      </span>
                    )}
                    {l.estres !== null && l.estres !== undefined && (
                      <span className={cn('flex items-center gap-1 text-xs', l.estres > 75 ? 'text-red-600 font-semibold' : 'text-slate-500')}>
                        <Activity size={11} /> {l.estres}% estrés
                      </span>
                    )}
                    {l.saturacionO2 && (
                      <span className="flex items-center gap-1 text-xs text-sky-600">
                        <Wind size={11} /> {l.saturacionO2}% O₂
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-400 flex-wrap">
                    <span className="flex items-center gap-1"><MapPin size={12} />{l.latitud?.toFixed(4)}, {l.longitud?.toFixed(4)}</span>
                    <span>{l.nodoId}</span>
                    <span>{new Date(l.timestamp).toLocaleTimeString('es-MX')}</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard label="Temp. mínima" value={`${dashboard.temperatura?.min?.toFixed(1) ?? '—'}°C`} icon={Thermometer} accent="info" />
            <StatCard label="Temp. promedio" value={`${dashboard.temperatura?.promedio?.toFixed(1) ?? '—'}°C`} icon={Thermometer} accent="primary" />
            <StatCard label="Temp. máxima" value={`${dashboard.temperatura?.max?.toFixed(1) ?? '—'}°C`} icon={Thermometer} accent={(dashboard.temperatura?.max || 0) > 40 ? 'danger' : 'warning'} />
          </div>
        </div>
      )}

      {/* ── Lecturas tab ───────────────────────────────────────────── */}
      {tab === 'lecturas' && (
        <div className="fade-up">
          <DataTable
            columns={lecturaColumns}
            data={lecturas}
            keyExtractor={(l) => l.id}
            emptyState={<EmptyState icon={Wifi} title="Sin lecturas registradas" />}
          />
        </div>
      )}

      {/* ── Alertas tab ────────────────────────────────────────────── */}
      {tab === 'alertas' && (
        <div className="space-y-3 fade-up">
          {alertas.length === 0 ? (
            <EmptyState icon={Bell} title="No hay alertas" />
          ) : alertas.map((a: any) => (
            <div key={a.id} className={cn('transition-opacity', a.leida && 'opacity-50')}>
              <Alert variant={SEVERIDAD_VARIANT[a.severidad] || 'info'} title={`${a.tipo.replace(/_/g, ' ')} · ${a.severidad}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p>{a.mensaje}</p>
                    <p className="text-xs opacity-60 mt-1">{new Date(a.timestamp).toLocaleString('es-MX')}</p>
                  </div>
                  {!a.leida && (
                    <Button variant="ghost" size="sm" icon={<BellOff size={14} />} onClick={() => marcarLeida(a.id)} className="shrink-0">
                      Marcar leída
                    </Button>
                  )}
                </div>
              </Alert>
            </div>
          ))}
        </div>
      )}

      {/* ── Nodos tab ──────────────────────────────────────────────── */}
      {tab === 'nodos' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 fade-up">
          {nodos.length === 0 ? (
            <div className="col-span-full">
              <EmptyState icon={Radio} title="No hay nodos registrados" description="Ejecuta una simulación primero." />
            </div>
          ) : nodos.map((n: any) => (
            <Card key={n.id} padding="md">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Radio size={18} className={n.activo ? 'text-emerald-500' : 'text-red-500'} />
                  <span className="font-mono font-bold text-slate-800">{n.nodoId ?? n.nombre}</span>
                </div>
                <Badge variant={n.activo ? 'success' : 'danger'}>{n.activo ? 'Activo' : 'Inactivo'}</Badge>
              </div>
              <div className="space-y-2 text-sm text-slate-600">
                <div className="flex justify-between"><span>Tipo:</span><span className="font-medium">{n.tipo}</span></div>
                <div className="flex justify-between items-center">
                  <span>Batería:</span>
                  <div className="flex items-center gap-2">
                    <div className="w-20 h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div className={cn('h-full rounded-full', bateriaColor(n.bateria))} style={{ width: `${n.bateria || 0}%` }} />
                    </div>
                    <span className="text-xs font-medium">{n.bateria?.toFixed(0) ?? '—'}%</span>
                  </div>
                </div>
                {n.ultimaConexion && (
                  <div className="flex justify-between">
                    <span>Última conexión:</span>
                    <span className="text-xs">{new Date(n.ultimaConexion).toLocaleString('es-MX')}</span>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* ── Mapa de Distancias tab ────────────────────────────────────── */}
      {tab === 'mapa' && (
        <div className="fade-up">
          {loadingMapa ? <SkeletonCard /> : (
            <MapaDistanciasIot nodos={mapaDistancias.nodos} pares={mapaDistancias.pares} />
          )}
        </div>
      )}

      {/* ── Cuarentena tab ─────────────────────────────────────────── */}
      {tab === 'cuarentena' && (
        <div className="space-y-4 fade-up">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">
              Animales en cuarentena y otros que estuvieron a menos de 50 m en las últimas 24 h.
            </p>
            <Button variant="ghost" size="sm" icon={<RefreshCw size={14} />} loading={loadingCuarentena} onClick={fetchCuarentena}>
              Actualizar
            </Button>
          </div>

          {loadingCuarentena && <SkeletonCard />}

          {!loadingCuarentena && cuarentena.length === 0 && (
            <EmptyState icon={ShieldAlert} title="No hay animales en cuarentena" description="Cuando un animal tenga estatus CUARENTENADO aparecerá aquí con sus contactos." />
          )}

          {!loadingCuarentena && cuarentena.map((item: any) => (
            <Card key={item.animal.id} padding="none" className="overflow-hidden">
              <div className="bg-red-50 border-b border-red-100 px-5 py-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-red-100 flex items-center justify-center shrink-0">
                    <ShieldAlert size={18} className="text-red-600" />
                  </div>
                  <div>
                    <p className="font-bold text-red-800 font-mono">{item.animal.areteNacional}</p>
                    <p className="text-xs text-red-600">
                      {item.animal.nombre ? `${item.animal.nombre} · ` : ''}{item.animal.raza}
                      {item.animal.municipio ? ` · ${item.animal.municipio}` : ''}
                    </p>
                  </div>
                  <div className="ml-auto text-right">
                    {item.ultimaPos ? (
                      <p className="text-xs text-slate-500 flex items-center gap-1 justify-end">
                        <MapPin size={11} />
                        {item.ultimaPos.latitud.toFixed(5)}, {item.ultimaPos.longitud.toFixed(5)}
                      </p>
                    ) : (
                      <p className="text-xs text-slate-400 italic">Sin posición GPS</p>
                    )}
                    <p className="text-xs text-slate-400 mt-0.5">
                      Radio: {item.radioMetros} m · Últimas {item.horasAtras} h
                    </p>
                  </div>
                </div>
              </div>

              <div className="px-5 py-4">
                {item.contactos.length === 0 ? (
                  <div className="flex items-center gap-2 text-sm text-emerald-600 py-2">
                    <Users size={16} />
                    <span>Sin contactos detectados en este período — zona segura.</span>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2 mb-3">
                      <Users size={15} className="text-amber-500" />
                      <span className="text-sm font-semibold text-amber-700">
                        {item.contactos.length} animal{item.contactos.length !== 1 ? 'es' : ''} estuvo cerca — revisar
                      </span>
                    </div>
                    <div className="space-y-2">
                      {item.contactos.map((c: any, idx: number) => (
                        <div key={idx} className="flex items-center justify-between bg-amber-50 border border-amber-100 rounded-lg px-4 py-2.5">
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-sm font-bold text-slate-800">{c.areteNacional}</span>
                            {c.nombre && <span className="text-sm text-slate-500">{c.nombre}</span>}
                            <span className="text-xs text-slate-400">{c.raza}</span>
                          </div>
                          <div className="flex items-center gap-4 text-xs text-right">
                            <span className={cn('font-semibold', c.distanciaMin < 10 ? 'text-red-600' : 'text-amber-600')}>
                              {c.distanciaMin} m
                            </span>
                            <span className="text-slate-400 whitespace-nowrap">
                              {new Date(c.ultimoContacto).toLocaleString('es-MX')}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
export default IoTPage;
