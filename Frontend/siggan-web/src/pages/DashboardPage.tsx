import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getDashboardStats, estadisticasRazas, estadisticasMunicipio, getNotificaciones, getDashboardIot } from '../services/api';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area,
} from 'recharts';
import {
  Bug, MapPin, AlertTriangle, Activity, ShoppingCart, Bell, TrendingUp, Weight, Shield,
  Syringe, Microscope, Pill, Stethoscope, Scale, ClipboardList, FileText, Plus, Cpu, ArrowRight,
  LucideIcon,
} from 'lucide-react';
import Card from '../components/ui/Card';
import Badge, { BadgeVariant } from '../components/ui/Badge';
import Alert, { AlertVariant } from '../components/ui/Alert';
import Button from '../components/ui/Button';
import KPIWidget, { KPIAccent } from '../components/ui/KPIWidget';
import StatCard from '../components/ui/StatCard';
import Timeline from '../components/ui/Timeline';
import { Skeleton, SkeletonCard } from '../components/ui/Skeleton';
import { cn } from '../utils/cn';

const COLORS = ['#059669', '#10b981', '#0ea5e9', '#f59e0b', '#64748b', '#8b5cf6'];

const TIPO_EVENTO_ICON: Record<string, LucideIcon> = {
  VACUNACION: Syringe, PRUEBA_TB: Microscope, PRUEBA_BR: Microscope,
  DESPARASITACION: Pill, TRATAMIENTO: Stethoscope, PESAJE: Scale,
  INSPECCION: ClipboardList, OTRO: FileText,
};

const SEVERIDAD_VARIANT: Record<string, AlertVariant> = {
  CRITICA: 'danger', ALTA: 'warning', MEDIA: 'warning', BAJA: 'info',
};

const ESTATUS_VARIANT: Record<string, BadgeVariant> = {
  SANO: 'success', EN_PRUEBA: 'warning', REACTOR: 'danger', CUARENTENADO: 'danger',
};

const RESULTADO_VARIANT: Record<string, BadgeVariant> = { POSITIVO: 'danger', NEGATIVO: 'success', APLICADA: 'info' };

const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<any>(null);
  const [razas, setRazas] = useState<any[]>([]);
  const [municipios, setMunicipios] = useState<any[]>([]);
  const [notifs, setNotifs] = useState<any>({ noLeidas: 0, notificaciones: [] });
  const [iot, setIot] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const esAdmin = user?.rol === 'ADMIN' || user?.rol === 'SUPER_ADMIN';
  const esMVZ = user?.rol === 'MVZ';
  const esProductor = user?.rol === 'PRODUCTOR';

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const calls: Promise<any>[] = [
          getDashboardStats(), estadisticasRazas(), estadisticasMunicipio(),
          getNotificaciones(),
        ];
        if (esAdmin || esMVZ) calls.push(getDashboardIot());
        const results = await Promise.all(calls);
        setStats(results[0].data); setRazas(results[1].data); setMunicipios(results[2].data); setNotifs(results[3].data);
        if (results[4]) setIot(results[4].data);
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <div>
        <Skeleton className="h-8 w-64 mb-2" />
        <Skeleton className="h-4 w-96 mb-6" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
          {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} className="h-64" />)}
        </div>
      </div>
    );
  }

  const sexoData = stats?.animalesPorSexo?.map((s: any) => ({ name: s.sexo === 'MACHO' ? '♂ Machos' : '♀ Hembras', value: s._count })) || [];
  const estatusData = stats?.animalesPorEstatus?.map((e: any) => ({ name: e.estatusSanitario, value: e._count })) || [];
  const propositoData = stats?.animalesPorProposito || [];
  const eventosTipoData = stats?.eventosPorTipo || [];
  const tendencia = stats?.tendenciaRegistros || [];
  const notifsNoLeidas = notifs?.notificaciones?.filter((n: any) => !n.leida) || [];

  const reactores = estatusData.find((e: any) => e.name === 'REACTOR')?.value || 0;
  const cuarentenados = estatusData.find((e: any) => e.name === 'CUARENTENADO')?.value || 0;
  const vacunacionesRecientes = (stats?.eventosRecientes || []).filter((e: any) => e.tipo === 'VACUNACION').length;

  let kpis: { label: string; value: React.ReactNode; icon: LucideIcon; accent: KPIAccent }[];
  if (esAdmin) {
    kpis = [
      { label: 'Animales', value: stats?.totales?.animales || 0, icon: Bug, accent: 'primary' },
      { label: 'UPPs', value: stats?.totales?.upps || 0, icon: MapPin, accent: 'info' },
      { label: 'Eventos', value: stats?.totales?.eventos || 0, icon: Activity, accent: 'neutral' },
      { label: 'Reactores', value: reactores, icon: AlertTriangle, accent: 'danger' },
      { label: 'En venta', value: stats?.totales?.ofertasActivas || 0, icon: ShoppingCart, accent: 'warning' },
      { label: 'Peso prom.', value: stats?.peso?.promedio ? `${stats.peso.promedio.toFixed(0)} kg` : '—', icon: Weight, accent: 'neutral' },
    ];
  } else if (esMVZ) {
    kpis = [
      { label: 'Animales', value: stats?.totales?.animales || 0, icon: Bug, accent: 'primary' },
      { label: 'Reactores', value: reactores, icon: AlertTriangle, accent: 'danger' },
      { label: 'En cuarentena', value: cuarentenados, icon: Shield, accent: 'warning' },
      { label: 'Eventos', value: stats?.totales?.eventos || 0, icon: Activity, accent: 'info' },
      { label: 'Vacunaciones recientes', value: vacunacionesRecientes, icon: Syringe, accent: 'primary' },
    ];
  } else {
    kpis = [
      { label: 'Mis animales', value: stats?.totales?.animales || 0, icon: Bug, accent: 'primary' },
      { label: 'Peso promedio', value: stats?.peso?.promedio ? `${stats.peso.promedio.toFixed(0)} kg` : '—', icon: Weight, accent: 'neutral' },
      { label: 'En venta', value: stats?.totales?.ofertasActivas || 0, icon: ShoppingCart, accent: 'warning' },
      { label: 'Eventos recientes', value: stats?.totales?.eventos || 0, icon: Activity, accent: 'info' },
    ];
  }
  const kpiGridCols = kpis.length === 6 ? 'lg:grid-cols-6' : kpis.length === 5 ? 'lg:grid-cols-5' : 'lg:grid-cols-4';

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700 mb-2">
            {esAdmin ? 'Administración' : esMVZ ? 'Seguimiento sanitario' : 'Tu hato'}
          </p>
          <h1 className="text-3xl font-semibold text-slate-900 tracking-display">Bienvenido, {user?.nombre}</h1>
          <p className="text-slate-500 mt-1.5 text-sm">
            {esAdmin ? 'Panel de control general del sistema' : esMVZ ? 'Panel de seguimiento sanitario' : 'Panel de control de tu ganado'}
            {' — '}
            {new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
        {notifsNoLeidas.length > 0 && (
          <button onClick={() => navigate('/notificaciones')} className="flex items-center gap-2 bg-red-50 text-red-700 border border-red-200 px-4 py-2 rounded-lg text-sm font-medium hover:bg-red-100 transition-colors">
            <Bell size={16} /> {notifsNoLeidas.length} {notifsNoLeidas.length > 1 ? 'notificaciones nuevas' : 'notificación nueva'}
          </button>
        )}
      </div>

      {/* KPIs */}
      <div className={cn('grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6', kpiGridCols)}>
        {kpis.map((k, i) => <KPIWidget key={i} label={k.label} value={k.value} icon={k.icon} accent={k.accent} />)}
      </div>

      {/* Notificaciones urgentes */}
      {notifsNoLeidas.length > 0 && (
        <Card padding="md" className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2"><Bell size={16} className="text-red-500" /> Notificaciones pendientes</h3>
            {notifsNoLeidas.length > 5 && (
              <button onClick={() => navigate('/notificaciones')} className="text-sm text-emerald-600 hover:underline">Ver todas ({notifsNoLeidas.length})</button>
            )}
          </div>
          <div className="space-y-2">
            {notifsNoLeidas.slice(0, 5).map((n: any) => (
              <div key={n.id} onClick={() => navigate(n.accion)} className="cursor-pointer">
                <Alert variant={SEVERIDAD_VARIANT[n.severidad] || 'info'} title={n.titulo}>{n.mensaje}</Alert>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Row 1: Razas + Sexo/Estatus */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
        <Card padding="md" className="lg:col-span-2">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">Distribución por Raza</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={razas}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="raza" fontSize={11} angle={-30} textAnchor="end" height={60} stroke="#94a3b8" />
              <YAxis fontSize={11} stroke="#94a3b8" /><Tooltip />
              <Bar dataKey="total" fill={COLORS[0]} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card padding="md">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">Sexo & Estatus</h3>
          <ResponsiveContainer width="100%" height={120}>
            <PieChart>
              <Pie data={sexoData} cx="50%" cy="50%" outerRadius={45} innerRadius={25} dataKey="value" label={({ name, value }) => `${name}: ${value}`} labelLine={false}>
                {sexoData.map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="mt-3 space-y-1.5">
            {estatusData.map((e: any, i: number) => (
              <div key={i} className="flex items-center justify-between text-sm">
                <Badge variant={ESTATUS_VARIANT[e.name] || 'neutral'} dot>{e.name}</Badge>
                <span className="font-semibold text-slate-700">{e.value}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Row 2: Tendencia + Propósito + Eventos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
        <Card padding="md">
          <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2"><TrendingUp size={16} className="text-emerald-600" /> Registros por mes</h3>
          {tendencia.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={tendencia}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="mes" fontSize={10} stroke="#94a3b8" />
                <YAxis fontSize={11} stroke="#94a3b8" /><Tooltip />
                <Area type="monotone" dataKey="total" stroke={COLORS[0]} fill="#d1fae5" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : <p className="text-slate-400 text-sm text-center py-8">Sin datos de tendencia</p>}
        </Card>

        <Card padding="md">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">Por Propósito</h3>
          {propositoData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={propositoData} cx="50%" cy="50%" outerRadius={70} dataKey="total" nameKey="proposito" label={(props: any) => `${props.proposito}: ${props.total}`} labelLine={false}>
                  {propositoData.map((_: any, i: number) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          ) : <p className="text-slate-400 text-sm text-center py-8">Sin datos</p>}
        </Card>

        <Card padding="md">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">Eventos Sanitarios</h3>
          {eventosTipoData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={eventosTipoData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis type="number" fontSize={11} stroke="#94a3b8" /><YAxis type="category" dataKey="tipo" fontSize={10} width={90} stroke="#94a3b8" /><Tooltip />
                <Bar dataKey="total" fill={COLORS[5]} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="text-slate-400 text-sm text-center py-8">Sin eventos</p>}
        </Card>
      </div>

      {/* Row 3: Municipios + Últimos registros + Actividad reciente */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
        <Card padding="md">
          <h3 className="text-sm font-semibold text-slate-700 mb-4">Por Municipio</h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={municipios} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis type="number" fontSize={11} stroke="#94a3b8" /><YAxis type="category" dataKey="municipio" fontSize={11} width={130} stroke="#94a3b8" /><Tooltip />
              <Bar dataKey="animales" fill={COLORS[2]} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card padding="md">
          <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2"><Bug size={16} className="text-emerald-600" /> Últimos registros</h3>
          {stats?.ultimosRegistros?.length > 0 ? (
            <Timeline items={stats.ultimosRegistros.map((a: any) => ({
              icon: Bug,
              title: a.nombre || 'Sin nombre',
              description: `${a.areteNacional} — ${a.raza} ${a.sexo === 'MACHO' ? '♂' : '♀'}`,
              timestamp: new Date(a.createdAt).toLocaleDateString('es-MX'),
            }))} />
          ) : <p className="text-slate-400 text-sm text-center py-4">Sin registros recientes</p>}
        </Card>

        <Card padding="md">
          <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2"><Activity size={16} className="text-emerald-600" /> Actividad reciente</h3>
          {stats?.eventosRecientes?.length > 0 ? (
            <Timeline items={stats.eventosRecientes.map((ev: any) => ({
              icon: TIPO_EVENTO_ICON[ev.tipo] || FileText,
              title: ev.tipo.replace(/_/g, ' '),
              description: `${ev.animal?.areteNacional || ''} — ${ev.descripcion || ''}`,
              timestamp: new Date(ev.fecha).toLocaleDateString('es-MX'),
              badge: ev.resultado ? <Badge variant={RESULTADO_VARIANT[ev.resultado] || 'neutral'}>{ev.resultado}</Badge> : undefined,
            }))} />
          ) : <p className="text-slate-400 text-sm text-center py-4">Sin actividad reciente</p>}
        </Card>
      </div>

      {/* Peso stats */}
      {stats?.peso?.promedio && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <StatCard label="Peso mínimo" value={`${stats.peso.min?.toFixed(0)} kg`} icon={Weight} accent="info" size="md" />
          <StatCard label="Peso promedio" value={`${stats.peso.promedio?.toFixed(0)} kg`} icon={Weight} accent="primary" size="md" />
          <StatCard label="Peso máximo" value={`${stats.peso.max?.toFixed(0)} kg`} icon={Weight} accent="warning" size="md" />
        </div>
      )}

      {/* Resumen IoT (ADMIN/MVZ) */}
      {(esAdmin || esMVZ) && iot && (
        <Card padding="md" className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2"><Cpu size={16} className="text-emerald-600" /> Resumen IoT</h3>
            <button onClick={() => navigate('/iot')} className="text-sm text-emerald-600 hover:underline flex items-center gap-1">Ver detalle <ArrowRight size={14} /></button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-slate-50 rounded-lg text-center">
              <p className="text-xs text-slate-500">Lecturas totales</p>
              <p className="text-xl font-bold text-slate-800 mt-1">{iot.totalLecturas}</p>
            </div>
            <div className="p-3 bg-amber-50 rounded-lg text-center">
              <p className="text-xs text-slate-500">Alertas sin leer</p>
              <p className="text-xl font-bold text-amber-600 mt-1">{iot.alertasNoLeidas}</p>
            </div>
            <div className="p-3 bg-blue-50 rounded-lg text-center">
              <p className="text-xs text-slate-500">Nodos activos</p>
              <p className="text-xl font-bold text-blue-600 mt-1">{iot.nodosActivos}</p>
            </div>
            <div className="p-3 bg-emerald-50 rounded-lg text-center">
              <p className="text-xs text-slate-500">Temp. promedio</p>
              <p className="text-xl font-bold text-emerald-600 mt-1">{iot.temperatura?.promedio ? `${iot.temperatura.promedio.toFixed(1)}°C` : '—'}</p>
            </div>
          </div>
          {iot.alertasNoLeidas > 0 && (
            <Alert variant="warning" className="mt-3">{iot.alertasNoLeidas} alerta{iot.alertasNoLeidas > 1 ? 's' : ''} de sensores sin revisar.</Alert>
          )}
        </Card>
      )}

      {/* Estatus sanitario (MVZ) */}
      {esMVZ && (
        <Card padding="md" className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2"><Shield size={16} className="text-emerald-600" /> Estatus sanitario</h3>
            <button onClick={() => navigate('/cuarentena')} className="text-sm text-emerald-600 hover:underline flex items-center gap-1">Ver cuarentena <ArrowRight size={14} /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 bg-red-50 rounded-lg text-center">
              <p className="text-xs text-slate-500">Reactores</p>
              <p className="text-xl font-bold text-red-600 mt-1">{reactores}</p>
            </div>
            <div className="p-3 bg-amber-50 rounded-lg text-center">
              <p className="text-xs text-slate-500">En cuarentena</p>
              <p className="text-xl font-bold text-amber-600 mt-1">{cuarentenados}</p>
            </div>
            <div className="p-3 bg-blue-50 rounded-lg text-center">
              <p className="text-xs text-slate-500">Eventos registrados</p>
              <p className="text-xl font-bold text-blue-600 mt-1">{stats?.totales?.eventos || 0}</p>
            </div>
          </div>
        </Card>
      )}

      {/* Accesos rápidos */}
      <Card padding="md">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Accesos rápidos</h3>
        <div className="flex flex-wrap gap-2">
          {(esProductor || esAdmin) && (
            <Button variant="secondary" icon={<Plus size={16} />} onClick={() => navigate('/animales/nuevo')}>Registrar Animal</Button>
          )}
          {(esMVZ || esAdmin) && (
            <Button variant="secondary" icon={<Activity size={16} />} onClick={() => navigate('/eventos')}>Nuevo Evento</Button>
          )}
          <Button variant="secondary" icon={<ShoppingCart size={16} />} onClick={() => navigate('/marketplace')}>Marketplace</Button>
        </div>
      </Card>
    </div>
  );
};
export default DashboardPage;
