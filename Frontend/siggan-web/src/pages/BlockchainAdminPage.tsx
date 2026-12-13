import React, { useState, useEffect, useRef } from 'react';
import { Shield, AlertTriangle, Link, RefreshCw, CheckCircle, XCircle, Clock, ChevronDown, ChevronUp, Archive, Search, Fingerprint, Upload } from 'lucide-react';
import {
  getAlertasIntegridad, getCadena, verificarCadenaCompleta, archivarAlertas,
  busquedaHistorial, getAuditoria, buscarIris,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Alert, { AlertVariant } from '../components/ui/Alert';
import Select from '../components/ui/Select';
import Input from '../components/ui/Input';
import Tabs from '../components/ui/Tabs';
import Pagination from '../components/ui/Pagination';
import EmptyState from '../components/ui/EmptyState';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { cn } from '../utils/cn';

type Tab = 'alertas' | 'cadena' | 'verificar' | 'buscar';

const SEVERIDAD_VARIANT: Record<string, AlertVariant> = {
  MANIPULACION: 'danger',
  FRAUDE: 'danger',
  CADENA_INVALIDA: 'warning',
  VERIFICADO: 'success',
};

// Un bloque roto no siempre significa lo mismo, y la diferencia decide qué hacer:
// un hash alterado es una edición del contenido; un padre ausente significa que
// falta un bloque de la tabla, es decir, que alguien lo borró.
const MOTIVO_RUPTURA: Record<string, string> = {
  HASH_ALTERADO: 'contenido alterado',
  HASH_FINAL_ALTERADO: 'hash final alterado',
  PADRE_AUSENTE: 'falta el bloque anterior (borrado)',
  ORDEN_INCONSISTENTE: 'orden inconsistente',
  HUECO_DE_INDICE: 'hueco en el contador',
  // Firma post-cuantica (ML-DSA-65): con ella un atacante que reescribe la cadena y
  // recalcula todos los hashes igual se delata, porque no puede refirmar.
  FIRMA_INVALIDA: 'firma ML-DSA inválida',
  FIRMA_AUSENTE: 'firma ML-DSA ausente',
};

const BlockchainAdminPage: React.FC = () => {
  const { user } = useAuth();
  const navigate  = useNavigate();
  const [tab, setTab]           = useState<Tab>('alertas');
  const [loading, setLoading]   = useState(false);

  // Alertas
  const [alertas, setAlertas]             = useState<any[]>([]);
  const [alertasTotal, setAlertasTotal]   = useState(0);
  const [alertaPage, setAlertaPage]       = useState(1);
  const [filtroAlerta, setFiltroAlerta]   = useState('');
  const [alertasRefresh, setAlertasRefresh] = useState(0);
  const [confirmLimpiar, setConfirmLimpiar] = useState(false);

  // Cadena
  const [bloques, setBloques]             = useState<any[]>([]);
  const [cadenaTotal, setCadenaTotal]     = useState(0);
  const [cadenaPaginas, setCadenaPaginas] = useState(1);
  const [cadenaPage, setCadenaPage]       = useState(1);
  const [filtroTipo, setFiltroTipo]       = useState('');
  const [expandido, setExpandido]         = useState<string | null>(null);
  const [cadenaRefresh, setCadenaRefresh] = useState(0);

  // Verificación
  const [verificacion, setVerificacion]   = useState<any>(null);
  const [verificando, setVerificando]     = useState(false);

  // Búsqueda
  const [buscarMode, setBuscarMode]       = useState<'arete' | 'iris'>('arete');
  const [buscarArete, setBuscarArete]     = useState('');
  const [buscarImagen, setBuscarImagen]   = useState<string | null>(null);
  const [buscarPreview, setBuscarPreview] = useState<string | null>(null);
  const [buscarResultado, setBuscarResultado] = useState<any>(null);
  const [buscarLoading, setBuscarLoading] = useState(false);
  const [buscarError, setBuscarError]     = useState('');
  const [buscarExpandido, setBuscarExpandido] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Protección de rol
  useEffect(() => {
    if (user && user.rol !== 'ADMIN' && user.rol !== 'SUPER_ADMIN') {
      navigate('/');
    }
  }, [user, navigate]);

  useEffect(() => {
    if (tab !== 'alertas') return;
    let cancelled = false;
    const fetch = async () => {
      setLoading(true);
      try {
        const params: any = { page: alertaPage, limit: 20 };
        if (filtroAlerta) params.tipo = filtroAlerta;
        const res = await getAlertasIntegridad(params);
        if (!cancelled) {
          setAlertas(res.data.logs || []);
          setAlertasTotal(res.data.total || 0);
        }
      } catch { /* */ }
      if (!cancelled) setLoading(false);
    };
    fetch();
    return () => { cancelled = true; };
  }, [tab, alertaPage, filtroAlerta, alertasRefresh]);

  useEffect(() => {
    if (tab !== 'cadena') return;
    let cancelled = false;
    const fetch = async () => {
      setLoading(true);
      try {
        const params: any = { page: cadenaPage, limit: 20 };
        if (filtroTipo) params.tipo = filtroTipo;
        const res = await getCadena(params);
        if (!cancelled) {
          setBloques(res.data.bloques || []);
          setCadenaTotal(res.data.total || 0);
          setCadenaPaginas(res.data.totalPaginas || 1);
        }
      } catch { /* */ }
      if (!cancelled) setLoading(false);
    };
    fetch();
    return () => { cancelled = true; };
  }, [tab, cadenaPage, filtroTipo, cadenaRefresh]);

  const verificarCadena = async () => {
    setVerificando(true);
    try {
      const res = await verificarCadenaCompleta();
      setVerificacion(res.data);
    } catch (e: any) {
      setVerificacion({ error: e.response?.data?.error || 'Error al verificar' });
    }
    setVerificando(false);
  };

  const archivarHistorial = async () => {
    try {
      await archivarAlertas();
      setAlertas([]);
      setAlertasTotal(0);
    } catch { /* */ }
    finally { setConfirmLimpiar(false); }
  };

  const buscarPorArete = async () => {
    if (!buscarArete.trim()) return;
    setBuscarLoading(true);
    setBuscarError('');
    setBuscarResultado(null);
    try {
      const histRes = await busquedaHistorial(buscarArete.trim());
      const animalId = histRes.data?.animal?.id;
      if (!animalId) { setBuscarError('Animal no encontrado'); setBuscarLoading(false); return; }
      const bc = await getAuditoria('animal', animalId);
      setBuscarResultado({ animal: histRes.data.animal, ...bc.data });
    } catch (e: any) {
      setBuscarError(e.response?.data?.error || 'No se encontró el animal');
    }
    setBuscarLoading(false);
  };

  const buscarPorIris = async () => {
    if (!buscarImagen) return;
    setBuscarLoading(true);
    setBuscarError('');
    setBuscarResultado(null);
    try {
      const irisRes = await buscarIris(buscarImagen);
      const topMatch = irisRes.data?.matches?.[0];
      if (!topMatch) { setBuscarError('No se encontró ningún animal con esa iris'); setBuscarLoading(false); return; }
      const bc = await getAuditoria('animal', topMatch.animal_id);
      setBuscarResultado({ animal: topMatch.animal, similitud: topMatch.similitud, ...bc.data });
    } catch (e: any) {
      setBuscarError(e.response?.data?.error || 'Error al procesar la imagen');
    }
    setBuscarLoading(false);
  };

  const handleImagenIris = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const b64 = ev.target?.result as string;
      setBuscarImagen(b64);
      setBuscarPreview(b64);
    };
    reader.readAsDataURL(file);
  };

  const TIPOS = ['animal','evento','propietario','upp','usuario','formulario','historial_arete','documento','venta'];

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-violet-50 flex items-center justify-center">
          <Shield size={22} className="text-violet-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Integridad Blockchain</h1>
          <p className="text-xs text-slate-500">Monitoreo de manipulaciones y auditoría de la cadena</p>
        </div>
      </div>

      {/* Tabs */}
      <Tabs
        tabs={[
          { key: 'alertas', label: 'Alertas', icon: AlertTriangle, badge: alertasTotal },
          { key: 'cadena', label: 'Cadena', icon: Link },
          { key: 'verificar', label: 'Verificar cadena', icon: CheckCircle },
          { key: 'buscar', label: 'Buscar', icon: Search },
        ]}
        active={tab}
        onChange={(k) => setTab(k as Tab)}
      />

      {/* ── TAB ALERTAS ─────────────────────────────── */}
      {tab === 'alertas' && (
        <div className="space-y-3">
          <div className="flex gap-2 flex-wrap items-center">
            <Select value={filtroAlerta} onChange={e => { setFiltroAlerta(e.target.value); setAlertaPage(1); }} containerClassName="w-56">
              <option value="">Todos los tipos</option>
              <option value="MANIPULACION">Manipulación</option>
              <option value="FRAUDE">Fraude</option>
              <option value="CADENA_INVALIDA">Cadena inválida</option>
              <option value="SIN_SELLAR">Sin sellar</option>
              <option value="VERIFICADO">Verificado</option>
            </Select>
            <Button variant="secondary" size="sm" disabled={loading} icon={<RefreshCw size={14} className={loading ? 'animate-spin' : ''} />} onClick={() => setAlertasRefresh(r => r + 1)}>
              Actualizar
            </Button>
            {alertasTotal > 0 ? (
              <Button variant="secondary" size="sm" icon={<Archive size={14} />} className="ml-auto" onClick={() => setConfirmLimpiar(true)}>
                Marcar como revisadas
              </Button>
            ) : (
              <span className="text-xs text-slate-400 ml-auto">Sin alertas</span>
            )}
          </div>

          {alertas.length === 0 && !loading && (
            <EmptyState icon={CheckCircle} title={`Sin alertas${filtroAlerta ? ` de tipo ${filtroAlerta}` : ''}`} />
          )}

          {alertas.map(a => (
            <Alert key={a.id} variant={SEVERIDAD_VARIANT[a.tipoAlerta] || 'info'}>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-sm">{a.tipoAlerta}</span>
                <span className="text-xs opacity-70 font-mono">{a.tipoRegistro} · {a.referenciaId?.slice(0,8)}...</span>
                <span className="text-xs opacity-60 ml-auto">{new Date(a.timestamp).toLocaleString('es-MX')}</span>
              </div>
              {a.detalles && <p className="text-xs mt-1 opacity-80 leading-relaxed">{a.detalles}</p>}
            </Alert>
          ))}

          {/* Paginación alertas */}
          <Pagination page={alertaPage} totalPages={Math.ceil(alertasTotal / 20)} total={alertasTotal} itemLabel="alertas" onPageChange={setAlertaPage} />
        </div>
      )}

      {/* ── TAB CADENA ──────────────────────────────── */}
      {tab === 'cadena' && (
        <div className="space-y-3">
          <div className="flex gap-2 flex-wrap items-center">
            <Select value={filtroTipo} onChange={e => { setFiltroTipo(e.target.value); setCadenaPage(1); }} containerClassName="w-56">
              <option value="">Todos los tipos</option>
              {TIPOS.map(t => <option key={t} value={t}>{t}</option>)}
            </Select>
            <Button variant="secondary" size="sm" disabled={loading} icon={<RefreshCw size={14} className={loading ? 'animate-spin' : ''} />} onClick={() => setCadenaRefresh(r => r + 1)}>
              Actualizar
            </Button>
            <span className="text-xs text-slate-400 ml-auto">{cadenaTotal} bloques totales</span>
          </div>

          {bloques.length === 0 && !loading && (
            <EmptyState icon={Link} title="Sin bloques en la cadena" />
          )}

          <div className="space-y-2">
            {bloques.map((b, i) => (
              <Card key={b.id} padding="none" className="overflow-hidden">
                <button className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-50 text-left transition-colors"
                  onClick={() => setExpandido(expandido === b.id ? null : b.id)}>
                  <div className="w-8 h-8 rounded-full bg-violet-50 flex items-center justify-center text-xs font-bold text-violet-700 shrink-0">
                    #{(cadenaPage - 1) * 20 + i + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="primary" className="bg-violet-50 text-violet-700">{b.tipoRegistro}</Badge>
                      <span className="text-xs text-slate-500 font-mono">{b.referenciaId?.slice(0,12)}...</span>
                      {b.firmado
                        ? <span title={`Llave ${b.llaveId?.slice(0, 12)}…`}><Badge variant="primary" className="bg-emerald-50 text-emerald-700">Firmado {b.algoritmoFirma}</Badge></span>
                        : <Badge variant="primary" className="bg-slate-100 text-slate-500">Sin firma</Badge>}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{new Date(b.timestamp).toLocaleString('es-MX')}</p>
                  </div>
                  {expandido === b.id ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
                </button>

                {expandido === b.id && (
                  <div className="border-t border-slate-100 px-4 py-3 bg-slate-50 space-y-2 text-xs font-mono">
                    {[
                      ['hashActual',   b.hashActual],
                      ['hashAnterior', b.hashAnterior],
                      ['hashFinal',    b.hashFinal],
                      ['hashDatos',    b.hashDatos],
                      ['funcionMatem', b.funcionMatem],
                    ].map(([label, val]) => (
                      <div key={label as string} className="flex gap-2">
                        <span className="text-slate-400 w-28 shrink-0">{label as string}:</span>
                        <span className="text-slate-700 break-all">{val as string}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            ))}
          </div>

          <Pagination page={cadenaPage} totalPages={cadenaPaginas} onPageChange={setCadenaPage} />
        </div>
      )}

      {/* ── TAB VERIFICAR CADENA ────────────────────── */}
      {tab === 'verificar' && (
        <div className="space-y-4">
          <p className="text-sm text-slate-500">
            Recorre todos los bloques de la cadena y verifica que ninguno haya sido alterado directamente en la base de datos.
          </p>

          <Button variant="primary" loading={verificando} icon={<Shield size={16} />} onClick={verificarCadena}>
            Ejecutar verificación completa
          </Button>

          {verificacion && !verificacion.error && (
            <Card padding="lg" className={verificacion.integra ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}>
              <div className="flex items-center gap-3 mb-3">
                {verificacion.integra
                  ? <CheckCircle size={28} className="text-emerald-600" />
                  : <XCircle    size={28} className="text-red-600" />}
                <div>
                  <p className={cn('font-bold text-base', verificacion.integra ? 'text-emerald-700' : 'text-red-700')}>
                    {verificacion.integra ? 'Cadena íntegra' : 'Cadena comprometida'}
                  </p>
                  <p className="text-sm text-slate-600">{verificacion.mensaje}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <Card padding="sm">
                  <p className="text-slate-400 text-xs">Total bloques</p>
                  <p className="font-bold text-lg text-slate-800">{verificacion.totalBloques}</p>
                </Card>
                <Card padding="sm" className={verificacion.segmentos > 1 ? 'bg-amber-50 border-amber-200' : ''}>
                  <p className="text-slate-400 text-xs">Segmentos de cadena</p>
                  <p className={cn('font-bold text-lg', verificacion.segmentos > 1 ? 'text-amber-700' : 'text-slate-800')}>
                    {verificacion.segmentos ?? 1}
                  </p>
                </Card>
                <Card padding="sm">
                  <p className="text-slate-400 text-xs">Firmas ML-DSA válidas</p>
                  <p className="font-bold text-lg text-slate-800">
                    {verificacion.bloquesFirmados ?? 0}
                    {verificacion.bloquesSinFirmaLegado > 0 && (
                      <span className="text-xs font-normal text-slate-400 ml-1">+{verificacion.bloquesSinFirmaLegado} anteriores sin firma</span>
                    )}
                  </p>
                </Card>
                <Card padding="sm" className={verificacion.bloquesCorruptos?.length > 0 ? 'bg-red-50 border-red-200' : ''}>
                  <p className="text-slate-400 text-xs">Bloques corruptos</p>
                  <p className={cn('font-bold text-lg', verificacion.bloquesCorruptos?.length > 0 ? 'text-red-700' : 'text-slate-800')}>
                    {verificacion.bloquesCorruptos?.length ?? 0}
                  </p>
                </Card>
              </div>

              {verificacion.bloquesCorruptos?.length > 0 && (
                <div className="mt-3 space-y-2">
                  <p className="text-sm font-semibold text-red-700">Bloques afectados:</p>
                  {verificacion.bloquesCorruptos.map((b: any) => (
                    <div key={b.id} className="bg-white border border-red-200 rounded-lg px-3 py-2 text-xs font-mono">
                      <div>
                        <span className="text-red-600">#{b.indiceCadena ?? b.indice}</span>
                        <span className="text-slate-500 ml-2">{b.tipo}</span>
                        <span className="text-slate-400 ml-2">{b.referenciaId?.slice(0,12)}...</span>
                      </div>
                      {/* El motivo importa: un hash alterado es una edición del contenido;
                          un padre ausente significa que falta un bloque. */}
                      <div className="mt-1 flex flex-wrap gap-1 font-sans">
                        {(b.motivos ?? []).map((m: string) => (
                          <span key={m} className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px]">
                            {MOTIVO_RUPTURA[m] ?? m}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {verificacion?.error && (
            <Alert variant="danger">{verificacion.error}</Alert>
          )}

          {!verificacion && !verificando && (
            <EmptyState icon={Clock} title="Sin verificación" description="Presiona el botón para iniciar la verificación." />
          )}
        </div>
      )}

      {/* ── TAB BUSCAR ──────────────────────────────── */}
      {tab === 'buscar' && (
        <div className="space-y-4">
          {/* Mode selector */}
          <div className="flex gap-2">
            <button onClick={() => { setBuscarMode('arete'); setBuscarResultado(null); setBuscarError(''); }}
              className={cn('flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors', buscarMode === 'arete' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')}>
              <Search size={15} /> Por Arete
            </button>
            <button onClick={() => { setBuscarMode('iris'); setBuscarResultado(null); setBuscarError(''); }}
              className={cn('flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors', buscarMode === 'iris' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')}>
              <Fingerprint size={15} /> Por Iris
            </button>
          </div>

          {/* Buscar por arete */}
          {buscarMode === 'arete' && (
            <div className="flex gap-2">
              <Input
                containerClassName="flex-1"
                value={buscarArete} onChange={e => setBuscarArete(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && buscarPorArete()}
                placeholder="Número de arete, RFID o arete de exportación..."
                icon={<Search size={16} />}
              />
              <Button variant="primary" loading={buscarLoading} disabled={!buscarArete.trim()} icon={<Search size={14} />} onClick={buscarPorArete}>
                Buscar
              </Button>
            </div>
          )}

          {/* Buscar por iris */}
          {buscarMode === 'iris' && (
            <div className="space-y-3">
              <input ref={fileInputRef} type="file" accept="image/*" capture="environment"
                onChange={handleImagenIris} className="hidden" />
              {buscarPreview ? (
                <div className="flex items-center gap-4">
                  <img src={buscarPreview} alt="iris" className="w-20 h-20 rounded-lg object-cover border-2 border-emerald-100" />
                  <div className="flex gap-2">
                    <Button variant="primary" loading={buscarLoading} icon={<Fingerprint size={14} />} onClick={buscarPorIris}>Analizar iris</Button>
                    <Button variant="secondary" onClick={() => { setBuscarImagen(null); setBuscarPreview(null); setBuscarResultado(null); setBuscarError(''); }}>Cambiar foto</Button>
                  </div>
                </div>
              ) : (
                <button onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-2 px-4 py-3 border-2 border-dashed border-emerald-200 rounded-lg text-sm text-emerald-600 hover:border-emerald-400 hover:bg-emerald-50 transition-colors w-full justify-center">
                  <Upload size={16} /> Subir foto del iris
                </button>
              )}
            </div>
          )}

          {buscarError && <Alert variant="danger">{buscarError}</Alert>}

          {/* Resultado */}
          {buscarResultado && (
            <div className="space-y-4 fade-up">
              {/* Animal info */}
              <Card padding="md" className="border-violet-100">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-bold text-slate-900">{buscarResultado.animal?.nombre || 'Sin nombre'}</p>
                    <p className="font-mono text-emerald-600 text-sm">{buscarResultado.animal?.areteNacional}</p>
                    {buscarResultado.animal?.areteExportacion && (
                      <p className="font-mono text-blue-500 text-xs">Exp: {buscarResultado.animal.areteExportacion}</p>
                    )}
                    {buscarResultado.similitud != null && (
                      <p className="text-xs text-violet-600 mt-1">Similitud iris: {(buscarResultado.similitud * 100).toFixed(1)}%</p>
                    )}
                  </div>
                  <div className="text-right">
                    <Badge variant={buscarResultado.animal?.estatusSanitario === 'SANO' ? 'success' : 'danger'}>{buscarResultado.animal?.estatusSanitario}</Badge>
                    <p className="text-xs text-slate-400 mt-1">{buscarResultado.totalRegistros} bloques</p>
                  </div>
                </div>
              </Card>

              {/* Bloques blockchain */}
              <Card padding="md">
                <h4 className="font-semibold text-slate-900 text-sm mb-3 flex items-center gap-2">
                  <Shield size={16} className="text-violet-600" /> Historial blockchain
                </h4>
                {buscarResultado.historialBloques?.length > 0 ? (
                  <div className="space-y-2">
                    {buscarResultado.historialBloques.map((b: any, i: number) => (
                      <div key={b.id} className="border border-slate-100 rounded-lg overflow-hidden">
                        <button className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-violet-50 text-left transition-colors"
                          onClick={() => setBuscarExpandido(buscarExpandido === b.id ? null : b.id)}>
                          <div className="w-6 h-6 rounded-full bg-violet-50 flex items-center justify-center text-[10px] font-bold text-violet-700 shrink-0">
                            #{i + 1}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[11px] font-semibold bg-violet-50 text-violet-700 px-1.5 py-0.5 rounded">{b.tipoRegistro}</span>
                              <span className="text-[11px] text-slate-400 font-mono">{b.hashActual?.slice(0, 14)}...</span>
                            </div>
                            <p className="text-[10px] text-slate-400">{new Date(b.timestamp).toLocaleString('es-MX')}</p>
                          </div>
                          {buscarExpandido === b.id ? <ChevronUp size={14} className="text-slate-400 shrink-0" /> : <ChevronDown size={14} className="text-slate-400 shrink-0" />}
                        </button>
                        {buscarExpandido === b.id && (
                          <div className="border-t border-slate-100 px-3 py-2.5 bg-slate-50 space-y-1.5 text-[11px] font-mono">
                            {[['hashActual', b.hashActual], ['hashAnterior', b.hashAnterior], ['hashFinal', b.hashFinal], ['hashDatos', b.hashDatos]].map(([lbl, val]) => (
                              <div key={lbl} className="flex gap-2">
                                <span className="text-slate-400 w-28 shrink-0">{lbl}:</span>
                                <span className="text-slate-700 break-all">{val}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400 text-center py-4">Sin bloques registrados</p>
                )}
              </Card>

              {/* Alertas de integridad */}
              {buscarResultado.logsIntegridad?.length > 0 && (
                <Card padding="md" className="bg-red-50 border-red-100">
                  <h4 className="font-semibold text-red-700 text-sm mb-2 flex items-center gap-2">
                    <AlertTriangle size={16} /> Alertas de integridad ({buscarResultado.logsIntegridad.length})
                  </h4>
                  <div className="space-y-1.5">
                    {buscarResultado.logsIntegridad.map((log: any) => (
                      <div key={log.id} className="text-xs bg-white border border-red-100 rounded-lg px-3 py-2 text-red-700">
                        <span className="font-semibold">{log.tipoAlerta}</span>
                        {log.detalles && <span className="ml-2 text-red-500">{log.detalles}</span>}
                        <span className="text-red-300 ml-2">{new Date(log.timestamp).toLocaleString('es-MX')}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}

          {!buscarResultado && !buscarLoading && !buscarError && (
            <EmptyState icon={Search} title="Sin resultados" description="Busca un animal por arete o iris para ver todos sus registros blockchain." />
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmLimpiar}
        title="Marcar alertas como revisadas"
        message={`¿Marcar ${alertasTotal} alerta(s) como revisadas? No se borran: dejan de listarse aquí, pero quedan en el historial con tu nombre y la fecha.`}
        confirmLabel="Marcar revisadas"
        onConfirm={archivarHistorial}
        onCancel={() => setConfirmLimpiar(false)}
      />
    </div>
  );
};

export default BlockchainAdminPage;
