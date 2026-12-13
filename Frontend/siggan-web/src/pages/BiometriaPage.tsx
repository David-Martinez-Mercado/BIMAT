import React, { useEffect, useState, useRef } from 'react';
import {
  getAnimales, irisStatus as irisStatusApi, irisRegistros as irisRegistrosApi,
  registrarIris as registrarIrisApi, verificarIris as verificarIrisApi, buscarIris as buscarIrisApi,
  resetIris as resetIrisApi, resetIrisAnimal, qrData as qrDataApi, irisDemoUrl,
} from '../services/api';
import {
  Eye, Scan, QrCode, CheckCircle, XCircle, Search, Download,
  Fingerprint, Activity, Upload, Camera, X, Trash2,
  Shield, User, MapPin, Zap, ClipboardList,
} from 'lucide-react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge, { BadgeVariant } from '../components/ui/Badge';
import Alert, { AlertVariant } from '../components/ui/Alert';
import Tabs from '../components/ui/Tabs';
import AnimalSelector from '../components/ui/AnimalSelector';
import EmptyState from '../components/ui/EmptyState';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { cn } from '../utils/cn';

// ── Helpers ────────────────────────────────────────────────────────────────────

const ESTATUS_VARIANT: Record<string, BadgeVariant> = {
  SANO: 'success', EN_PRUEBA: 'warning', REACTOR: 'danger', CUARENTENADO: 'danger',
};

const PIPELINE_STEPS = [
  'Validación: ¿es un ojo?', 'CLAHE + redimensión 1000px', 'Hough Circles (pupila)',
  'Recorte iris → 128×128', 'CNN 5 bloques + atención', 'Embedding 128 dims (ArcFace)',
  'Similitud coseno + unicidad',
];

function AnimalInfoCard({ data, title, variant }: { data: any; title: string; variant: AlertVariant }) {
  if (!data) return null;
  return (
    <Alert variant={variant} title={title}>
      <div className="grid grid-cols-2 gap-2 text-sm mb-3 mt-1">
        <div><p className="text-xs opacity-70">Arete</p><p className="font-mono font-bold">{data.arete}</p></div>
        {data.nombre && <div><p className="text-xs opacity-70">Nombre</p><p className="font-medium">{data.nombre}</p></div>}
        <div><p className="text-xs opacity-70">Raza</p><p>{data.raza}</p></div>
        <div><p className="text-xs opacity-70">Sexo</p><p>{data.sexo === 'MACHO' ? '♂ Macho' : '♀ Hembra'}</p></div>
        {data.peso && <div><p className="text-xs opacity-70">Peso</p><p>{data.peso} kg</p></div>}
        <div>
          <p className="text-xs opacity-70 mb-0.5">Estatus</p>
          <Badge variant={ESTATUS_VARIANT[data.estatusSanitario] || 'neutral'}>{data.estatusSanitario}</Badge>
        </div>
      </div>
      {data.propietario && (
        <div className="pt-3 border-t border-current/10 flex items-center gap-2 text-sm">
          <User size={14} className="shrink-0 opacity-60" />
          <div>
            <p className="font-medium">{data.propietario.nombre}</p>
            <p className="text-xs opacity-60">{data.propietario.municipio} · {data.propietario.telefono || 'Sin tel.'}</p>
          </div>
        </div>
      )}
      {data.upp && (
        <div className="mt-2 flex items-center gap-2 text-sm">
          <MapPin size={14} className="shrink-0 opacity-60" />
          <p>{data.upp.nombre} <span className="opacity-60 text-xs">({data.upp.claveUPP})</span></p>
        </div>
      )}
      {data.eventosSanitarios?.length > 0 && (
        <div className="mt-3 pt-3 border-t border-current/10">
          <p className="text-xs opacity-70 mb-1">Últimos eventos</p>
          {data.eventosSanitarios.slice(0, 3).map((ev: any, i: number) => (
            <div key={i} className="text-xs flex justify-between py-0.5 opacity-80">
              <span>{ev.tipo.replace(/_/g, ' ')}</span>
              <span className="opacity-60">{new Date(ev.fecha).toLocaleDateString('es-MX')}</span>
            </div>
          ))}
        </div>
      )}
    </Alert>
  );
}

// ── Iris display — anillos concéntricos ─────────────────────────────────────────

function IrisDisplay({ animalId, previewUrl, modo, scanning }: { animalId: string; previewUrl: string | null; modo: string; scanning?: boolean }) {
  const src = modo === 'simulado' && animalId ? irisDemoUrl(animalId) : previewUrl;
  if (!src) return null;
  return (
    <div className="relative w-48 h-48 mx-auto flex items-center justify-center">
      <div className="absolute inset-0 rounded-full border border-emerald-200/50" />
      <div className="absolute inset-2 rounded-full border border-emerald-300/40" />
      <div className={cn('relative w-40 h-40 rounded-full overflow-hidden border-4 border-emerald-100 shadow-[var(--shadow-emerald-glow)]', scanning && 'pulse-glow')}>
        <img src={src} alt="Iris" className="w-full h-full object-cover" />
        {scanning && <div className="absolute inset-0 overflow-hidden"><div className="scan-line" /></div>}
      </div>
    </div>
  );
}

// ── Confidence bar ────────────────────────────────────────────────────────────

function ConfBar({ label, value }: { label: string; value: number }) {
  const pct = Math.max(3, value * 100);
  const color = value > 0.6 ? 'bg-emerald-500' : value > 0.35 ? 'bg-amber-400' : 'bg-red-400';
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-slate-500 w-28 truncate shrink-0">{label.replace(/_/g, ' ')}</span>
      <div className="flex-1 bg-slate-200 rounded-full h-2 overflow-hidden">
        <div className={cn('h-2 rounded-full transition-all duration-700', color)} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs font-mono w-10 text-right text-slate-600">{pct.toFixed(0)}%</span>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────

const TABS = [
  { key: 'iris', label: 'Biometría', icon: Fingerprint },
  { key: 'buscar', label: 'Buscar Iris', icon: Zap },
  { key: 'qr', label: 'QR', icon: QrCode },
  { key: 'admin', label: 'Registros', icon: ClipboardList },
];

const MODOS = [
  { key: 'simulado', icon: Camera, label: 'Simulado' },
  { key: 'real', icon: Upload, label: 'Foto real' },
] as const;

type ConfirmAction = { type: 'all' } | { type: 'one'; id: string } | null;

const BiometriaPage: React.FC = () => {
  const [tab, setTab] = useState<'iris' | 'buscar' | 'qr' | 'admin'>('iris');
  const [animales, setAnimales] = useState<any[]>([]);
  const [selectedAnimal, setSelectedAnimal] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [resultado, setResultado] = useState<any>(null);
  const [irisStatus, setIrisStatus] = useState<any>(null);
  const [qrData, setQrData] = useState<any>(null);
  const [modo, setModo] = useState<'simulado' | 'real'>('simulado');
  const [imagenBase64, setImagenBase64] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [registros, setRegistros] = useState<any[]>([]);
  const [scanning, setScanning] = useState(false);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  // Buscar-por-iris state
  const [buscarImagen, setBuscarImagen] = useState<string | null>(null);
  const [buscarPreview, setBuscarPreview] = useState<string | null>(null);
  const [buscarResultado, setBuscarResultado] = useState<any>(null);
  const [buscarLoading, setBuscarLoading] = useState(false);
  const [buscarError, setBuscarError] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const buscarFileRef = useRef<HTMLInputElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  const fetchAnimales = async () => {
    try { const res = await getAnimales({ limit: 200 }); setAnimales(res.data.data || []); } catch {}
  };
  const fetchStatus = async () => {
    try { const st = await irisStatusApi(); setIrisStatus(st.data); } catch { setIrisStatus({ status: 'offline' }); }
  };
  const fetchRegistros = async () => {
    try { const r = await irisRegistrosApi(); setRegistros(r.data.registros || []); } catch {}
  };

  useEffect(() => { fetchAnimales(); fetchStatus(); }, []);
  useEffect(() => {
    if ((msg || error) && alertRef.current) alertRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [msg, error]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { const b = reader.result as string; setImagenBase64(b); setPreviewUrl(b); };
    reader.readAsDataURL(file);
  };

  const limpiarImagen = () => { setImagenBase64(null); setPreviewUrl(null); if (fileInputRef.current) fileInputRef.current.value = ''; };

  const handleBuscarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { const b = reader.result as string; setBuscarImagen(b); setBuscarPreview(b); setBuscarResultado(null); setBuscarError(''); };
    reader.readAsDataURL(file);
  };

  const registrarIris = async () => {
    if (!selectedAnimal) return;
    if (modo === 'real' && !imagenBase64) { setError('Sube una foto del iris primero'); return; }
    setLoading(true); setScanning(true); setMsg(''); setError(''); setResultado(null);
    try {
      const res = await registrarIrisApi(selectedAnimal, modo, modo === 'real' ? imagenBase64 ?? undefined : undefined);
      const d = res.data;
      if (d?.duplicado) { setResultado({ duplicado: true, ...d }); setError('IRIS DUPLICADO — Ya existe en otro animal'); }
      else if (d?.validacion_ia && !d?.success) { setResultado({ validacionFallida: true, ...d }); setError(d.error || 'Imagen rechazada por IA'); }
      else { setResultado(d); setMsg('Iris registrado exitosamente'); fetchAnimales(); }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Error al registrar');
    } finally { setLoading(false); setScanning(false); }
  };

  const verificarIris = async () => {
    if (!selectedAnimal) return;
    if (modo === 'real' && !imagenBase64) { setError('Sube una foto del iris primero'); return; }
    setLoading(true); setScanning(true); setMsg(''); setError(''); setResultado(null);
    try {
      const res = await verificarIrisApi(selectedAnimal, modo, modo === 'real' ? imagenBase64 ?? undefined : undefined);
      const d = res.data;
      if (d?.validacion_ia && !d?.success) { setResultado({ validacionFallida: true, ...d }); setError(d.error || 'Imagen rechazada por IA'); }
      else {
        setResultado(d);
        const v = d.verificacion;
        if (v?.match) setMsg(`MATCH — Identidad confirmada (${v.confianza.toFixed(1)}% confianza)`);
        else setError(`${v?.resultado} — La iris NO coincide con este animal`);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Error al verificar');
    } finally { setLoading(false); setScanning(false); }
  };

  const buscarPorIris = async () => {
    if (!buscarImagen) return;
    setBuscarLoading(true); setBuscarError(''); setBuscarResultado(null);
    try {
      const res = await buscarIrisApi(buscarImagen);
      setBuscarResultado(res.data);
    } catch (err: any) {
      setBuscarError(err.response?.data?.error || 'Error al buscar. ¿El servicio IA está activo?');
    } finally { setBuscarLoading(false); }
  };

  const ejecutarReset = async () => {
    if (!confirmAction) return;
    setConfirmLoading(true);
    try {
      if (confirmAction.type === 'all') {
        await resetIrisApi();
        setMsg('Todos los registros de iris eliminados');
      } else {
        await resetIrisAnimal(confirmAction.id);
        setMsg('Iris eliminado');
      }
      fetchAnimales(); fetchRegistros();
    } catch { setError('Error al eliminar'); }
    finally { setConfirmLoading(false); setConfirmAction(null); }
  };

  const generarQR = async () => {
    if (!selectedAnimal) return;
    setLoading(true); setQrData(null); setMsg(''); setError('');
    try { const res = await qrDataApi(selectedAnimal); setQrData(res.data); }
    catch (err: any) { setError(err.response?.data?.error || 'Error'); }
    finally { setLoading(false); }
  };

  const descargarQR = () => {
    if (!qrData?.qrDataUrl) return;
    const link = document.createElement('a'); link.download = `QR_${qrData.animal}.png`; link.href = qrData.qrDataUrl; link.click();
  };

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Fingerprint size={26} className="text-emerald-600" /> Biometría & Trazabilidad
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">Identificación por iris con IA · Códigos QR</p>
        </div>
        <Badge variant={irisStatus?.status === 'ok' ? 'success' : 'danger'} dot className={irisStatus?.status === 'ok' ? 'pulse-glow' : ''}>
          {irisStatus?.status === 'ok' ? `IA activa · ${irisStatus.iris_registrados} iris` : 'Servicio IA offline'}
        </Badge>
      </div>

      {/* Tabs */}
      <Tabs
        className="mb-5"
        tabs={TABS}
        active={tab}
        onChange={(k) => { setTab(k as any); if (k === 'admin') fetchRegistros(); setMsg(''); setError(''); }}
      />

      {/* Animal selector (iris & qr tabs) */}
      {(tab === 'iris' || tab === 'qr') && (
        <Card padding="md" className="mb-5 fade-up">
          <AnimalSelector
            animales={animales}
            value={selectedAnimal}
            onChange={(v) => { setSelectedAnimal(v); setResultado(null); setQrData(null); setMsg(''); setError(''); limpiarImagen(); }}
            showIrisStatus
          />
        </Card>
      )}

      {/* Alerts */}
      {(msg || error) && (
        <div ref={alertRef} className="space-y-2 mb-5 fade-up">
          {msg && <Alert variant="success" onClose={() => setMsg('')}>{msg}</Alert>}
          {error && <Alert variant="danger" onClose={() => setError('')}>{error}</Alert>}
        </div>
      )}

      {/* ════════════ IRIS TAB ════════════ */}
      {tab === 'iris' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 fade-up">

          {/* Left column */}
          <div className="space-y-4">
            {/* Modo */}
            <Card padding="md">
              <h3 className="text-sm font-semibold text-slate-700 mb-3">Modo de captura</h3>
              <div className="flex gap-3">
                {MODOS.map(m => (
                  <button
                    key={m.key}
                    onClick={() => { setModo(m.key); limpiarImagen(); }}
                    className={cn(
                      'flex-1 flex items-center justify-center gap-2 py-3 rounded-lg text-sm font-semibold border transition-all duration-200',
                      modo === m.key ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-200 text-slate-500 hover:border-slate-300'
                    )}>
                    <m.icon size={16} /> {m.label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-400 mt-2.5">
                {modo === 'simulado' ? 'Genera imagen IR sintética para pruebas.' : 'Sube foto real del ojo. La IA valida y procesa.'}
              </p>
            </Card>

            {/* Iris image */}
            <Card padding="lg" className="flex flex-col items-center">
              {modo === 'simulado' ? (
                selectedAnimal ? (
                  <IrisDisplay animalId={selectedAnimal} previewUrl={null} modo="simulado" scanning={scanning} />
                ) : (
                  <div className="w-48 h-48 rounded-full border-4 border-dashed border-slate-200 flex items-center justify-center text-slate-400">
                    <Fingerprint size={36} className="opacity-40" />
                  </div>
                )
              ) : (
                previewUrl ? (
                  <div className="relative">
                    <IrisDisplay animalId="" previewUrl={previewUrl} modo="real" scanning={scanning} />
                    <button onClick={limpiarImagen} className="absolute top-0 right-0 bg-red-500 hover:bg-red-600 text-white rounded-full p-1.5 transition-colors">
                      <X size={13} />
                    </button>
                  </div>
                ) : (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="w-48 h-48 rounded-full border-4 border-dashed border-slate-300 flex flex-col items-center justify-center cursor-pointer hover:border-emerald-400 hover:bg-emerald-50/50 transition-all duration-200">
                    <Upload size={28} className="text-slate-300 mb-2" />
                    <p className="text-xs text-slate-400 text-center px-4">Click para subir foto</p>
                  </div>
                )
              )}
              <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileSelect} className="hidden" />
            </Card>

            {/* Acciones */}
            <Card padding="md" className="space-y-3">
              <Button
                variant="primary"
                className="w-full"
                icon={<Eye size={17} />}
                loading={loading}
                disabled={!selectedAnimal || (modo === 'real' && !imagenBase64)}
                onClick={registrarIris}
              >
                Registrar Iris
              </Button>
              <Button
                variant="secondary"
                className="w-full text-blue-700 border-blue-200 bg-blue-50 hover:bg-blue-100"
                icon={<Scan size={17} />}
                loading={loading}
                disabled={!selectedAnimal || (modo === 'real' && !imagenBase64)}
                onClick={verificarIris}
              >
                Verificar Identidad
              </Button>
              {modo === 'real' && !imagenBase64 && <p className="text-xs text-amber-600 text-center">Sube una foto del iris primero</p>}
            </Card>

            {/* Pipeline */}
            <Card padding="md" className="bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                <Activity size={15} className="text-emerald-600" /> Pipeline IA
              </h3>
              <div className="space-y-2 text-xs text-slate-600">
                {PIPELINE_STEPS.map((s, i) => (
                  <div key={i} className="flex items-center gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-[10px] shrink-0">{i + 1}</span>
                    <span>{s}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Right column — results */}
          <div>
            {resultado ? (
              <Card padding="md" className="space-y-4 fade-up">
                <h3 className="text-sm font-semibold text-slate-700">Resultado</h3>

                {resultado.duplicado && (
                  <div className="space-y-3">
                    <Alert variant="danger" title="Iris duplicado">
                      {resultado.mensaje}
                      <p className="mt-2 text-xs font-semibold">Contacte a un administrador. Este iris ya pertenece a otro animal.</p>
                    </Alert>
                    {resultado.info_animal_existente && <AnimalInfoCard data={resultado.info_animal_existente} title="Animal con esta iris (dueño real)" variant="danger" />}
                  </div>
                )}

                {resultado.validacionFallida && (
                  <div className="space-y-3">
                    <Alert variant="danger" title="Imagen rechazada por IA">
                      {resultado.validacion_ia?.scores && (
                        <div className="space-y-2 mt-2">
                          {Object.entries(resultado.validacion_ia.scores as Record<string, number>).map(([k, v]) => (
                            <ConfBar key={k} label={k} value={v} />
                          ))}
                        </div>
                      )}
                    </Alert>
                    {resultado.sugerencias && (
                      <Alert variant="warning">
                        <div className="space-y-1">
                          {resultado.sugerencias.map((s: string, i: number) => <p key={i} className="text-xs">• {s}</p>)}
                        </div>
                      </Alert>
                    )}
                  </div>
                )}

                {resultado.alerta_fraude && (
                  <div className="space-y-3">
                    <Alert variant={resultado.alerta_fraude.tipo === 'IRIS_NO_COINCIDE' ? 'danger' : 'warning'} title={resultado.alerta_fraude.tipo === 'IRIS_NO_COINCIDE' ? 'Posible suplantación' : 'Iris no reconocida'}>
                      {resultado.alerta_fraude.mensaje}
                      {resultado.alerta_fraude.accion_requerida === 'CONTACTAR_AUTORIDAD' && (
                        <p className="mt-2 text-xs font-bold">Contacte inmediatamente a una autoridad.</p>
                      )}
                    </Alert>
                    {resultado.alerta_fraude.info_animal_real && <AnimalInfoCard data={resultado.alerta_fraude.info_animal_real} title="Animal REAL al que pertenece esta iris" variant="danger" />}
                  </div>
                )}

                {resultado.info_animal_solicitado && resultado.verificacion?.match && (
                  <AnimalInfoCard data={resultado.info_animal_solicitado} title="Animal verificado correctamente" variant="success" />
                )}

                {resultado.validacion_ia && !resultado.validacionFallida && !resultado.duplicado && resultado.validacion_ia.modo !== 'simulado_skip' && (
                  <Alert variant="success">Validada como iris ({resultado.validacion_ia.confidence?.toFixed(1)}%)</Alert>
                )}

                {resultado.irisHash && (
                  <div className="p-3 bg-emerald-50 rounded-lg">
                    <p className="text-xs text-slate-500 mb-1">Hash biométrico</p>
                    <p className="font-mono text-xs text-emerald-700 break-all">{resultado.irisHash}</p>
                  </div>
                )}

                {resultado.verificacion && (
                  <div className={cn('p-4 rounded-xl border', resultado.verificacion.match ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200')}>
                    <div className="flex items-center gap-2 mb-3">
                      {resultado.verificacion.match ? <CheckCircle size={22} className="text-emerald-600" /> : <XCircle size={22} className="text-red-600" />}
                      <span className="font-bold text-lg text-slate-800">{resultado.verificacion.resultado}</span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-3 mb-3 overflow-hidden">
                      <div
                        className={cn('h-3 rounded-full transition-all duration-700', resultado.verificacion.match ? 'bg-emerald-500' : 'bg-red-400')}
                        style={{ width: `${Math.max(5, resultado.verificacion.confianza)}%` }} />
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div><p className="text-xs text-slate-500">Confianza</p><p className="font-bold text-lg text-slate-800">{resultado.verificacion.confianza?.toFixed(1)}%</p></div>
                      <div><p className="text-xs text-slate-500">Similitud</p><p className="font-mono text-slate-700">{(resultado.verificacion.similitud ?? resultado.verificacion.distancia_hamming)?.toFixed(4)}</p></div>
                    </div>
                  </div>
                )}

                {resultado.codeBits && (
                  <div className="text-sm space-y-1.5 pt-3 border-t border-slate-100 text-slate-600">
                    <div className="flex justify-between"><span>Código</span><span>{resultado.codeBits} bits ({resultado.bitsActivos} activos)</span></div>
                    <div className="flex justify-between"><span>Modo</span><span>{resultado.modo === 'real' ? 'Real' : 'Simulado'}</span></div>
                  </div>
                )}
              </Card>
            ) : selectedAnimal ? (
              <EmptyState icon={Fingerprint} title="Listo para escanear" description="Registra o verifica el iris del animal seleccionado" />
            ) : (
              <EmptyState icon={Fingerprint} title="Selecciona un animal" description="Elige un animal para comenzar" />
            )}
          </div>
        </div>
      )}

      {/* ════════════ BUSCAR IRIS (1:N) ════════════ */}
      {tab === 'buscar' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 fade-up">

          {/* Upload panel */}
          <div className="space-y-4">
            <Card padding="md">
              <h3 className="text-base font-bold text-slate-800 mb-1 flex items-center gap-2">
                <Zap size={18} className="text-emerald-600" /> Identificación 1:N por Iris
              </h3>
              <p className="text-sm text-slate-500 mb-5">Sube la foto del iris y el sistema identifica automáticamente a qué animal pertenece — sin necesidad de seleccionarlo.</p>

              <div
                onClick={() => buscarFileRef.current?.click()}
                className={cn('relative cursor-pointer rounded-xl border-2 border-dashed overflow-hidden transition-all duration-200', buscarPreview ? 'border-emerald-400' : 'border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40')}
                style={{ minHeight: 200 }}>
                {buscarPreview ? (
                  <>
                    <img src={buscarPreview} alt="Iris" className="w-full object-cover" style={{ maxHeight: 260 }} />
                    {buscarLoading && <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                      <span className="w-10 h-10 border-4 border-white border-t-transparent rounded-full animate-spin" />
                    </div>}
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center py-14 gap-3">
                    <Camera size={44} className="text-slate-300" />
                    <p className="text-sm text-slate-500 font-medium">Toca para subir foto del iris</p>
                    <p className="text-xs text-slate-400">JPG, PNG — cualquier resolución</p>
                  </div>
                )}
              </div>
              <input ref={buscarFileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleBuscarFile} />

              <div className="flex gap-2 mt-3">
                {buscarPreview && (
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={() => { setBuscarPreview(null); setBuscarImagen(null); setBuscarResultado(null); setBuscarError(''); if (buscarFileRef.current) buscarFileRef.current.value = ''; }}>
                    Cambiar
                  </Button>
                )}
                <Button variant="primary" className="flex-1" icon={<Search size={16} />} loading={buscarLoading} disabled={!buscarImagen} onClick={buscarPorIris}>
                  {buscarLoading ? 'Analizando...' : 'Identificar Animal'}
                </Button>
              </div>
            </Card>

            {/* Info panel */}
            <Card padding="md" className="bg-emerald-50 border-emerald-100">
              <h4 className="text-sm font-bold text-emerald-800 mb-2 flex items-center gap-2">
                <Shield size={15} /> Uso para Policía Ganadera
              </h4>
              <p className="text-xs text-emerald-700 leading-relaxed">
                Captura la foto del iris de cualquier animal en campo. El sistema compara contra todos los iris registrados y muestra el propietario, UPP y estatus sanitario en segundos.
              </p>
            </Card>
          </div>

          {/* Results panel */}
          <div className="space-y-4">
            {buscarError && <Alert variant="danger">{buscarError}</Alert>}

            {buscarResultado && (
              <div className="space-y-4 fade-up">
                {buscarResultado.matches?.length > 0 ? (
                  <>
                    <Alert variant="success">
                      {buscarResultado.matches.length === 1 ? '1 animal identificado' : `${buscarResultado.matches.length} coincidencias encontradas`}
                    </Alert>
                    {buscarResultado.matches.map((m: any, i: number) => {
                      const sim = (m.similitud ?? m.similarity ?? 0.9);
                      return (
                        <Card key={i} padding="md" className="space-y-3">
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-slate-500 font-medium shrink-0">Similitud</span>
                            <div className="flex-1 bg-slate-200 rounded-full h-2.5 overflow-hidden">
                              <div className="bg-emerald-500 h-2.5 rounded-full transition-all duration-700" style={{ width: `${(sim * 100).toFixed(0)}%` }} />
                            </div>
                            <span className="text-sm font-bold text-emerald-700 shrink-0">{(sim * 100).toFixed(0)}%</span>
                          </div>
                          {m.animal ? (
                            <AnimalInfoCard data={m.animal} title={`Animal identificado${buscarResultado.matches.length > 1 ? ` #${i + 1}` : ''}`} variant="success" />
                          ) : (
                            <p className="text-sm text-slate-500">ID: {m.animal_id}</p>
                          )}
                        </Card>
                      );
                    })}
                  </>
                ) : (
                  <Alert variant="warning" title="No se encontró ningún animal">
                    Este iris no está registrado en el sistema o la imagen no es clara.
                  </Alert>
                )}
              </div>
            )}

            {!buscarResultado && !buscarError && (
              <EmptyState icon={Search} title="Sin resultados aún" description="Los resultados aparecerán aquí" />
            )}
          </div>
        </div>
      )}

      {/* ════════════ QR TAB ════════════ */}
      {tab === 'qr' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 fade-up">
          <Card padding="lg">
            <h3 className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2"><QrCode size={16} className="text-emerald-600" /> Generar Código QR</h3>
            <p className="text-sm text-slate-500 mb-5">El QR enlaza a la página pública de trazabilidad. Cualquier persona puede escanearlo para ver el historial del animal.</p>
            <Button variant="primary" className="w-full" icon={<QrCode size={17} />} loading={loading} disabled={!selectedAnimal} onClick={generarQR}>
              Generar QR
            </Button>
          </Card>

          {qrData && (
            <Card padding="lg" className="text-center fade-up">
              <p className="text-sm font-semibold text-slate-700 mb-4 font-mono">{qrData.animal}</p>
              <img src={qrData.qrDataUrl} alt="QR" className="w-56 h-56 mx-auto border border-slate-100 rounded-xl shadow-sm" />
              <p className="text-xs text-slate-400 mt-3 break-all px-2">{qrData.url}</p>
              <div className="flex gap-2 mt-4 justify-center">
                <Button variant="secondary" icon={<Download size={14} />} onClick={descargarQR}>Descargar</Button>
                <a href={qrData.url} target="_blank" rel="noreferrer">
                  <Button variant="primary" icon={<Eye size={14} />}>Ver trazabilidad</Button>
                </a>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ════════════ ADMIN TAB ════════════ */}
      {tab === 'admin' && (
        <div className="fade-up">
          <Card padding="md">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-sm font-bold text-slate-800">Registros de Iris Activos</h3>
                <p className="text-xs text-slate-400 mt-0.5">{registros.length} animales con iris registrada</p>
              </div>
              <Button variant="danger" size="sm" icon={<Trash2 size={14} />} disabled={registros.length === 0} onClick={() => setConfirmAction({ type: 'all' })}>
                Borrar todos
              </Button>
            </div>

            {registros.length === 0 ? (
              <EmptyState icon={Fingerprint} title="No hay iris registrados" />
            ) : (
              <div className="space-y-2">
                {registros.map((r: any) => (
                  <div key={r.animal_id} className="flex items-center gap-4 p-3 bg-slate-50 hover:bg-slate-100 rounded-lg transition-colors">
                    <img
                      src={irisDemoUrl(r.animal_id)}
                      alt=""
                      className="w-12 h-12 rounded-full border-2 border-emerald-100 object-cover shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-slate-800">{r.animal?.areteNacional || r.animal_id}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {r.animal?.nombre || r.animal?.raza} · {r.animal?.propietario ? `${r.animal.propietario.nombre} ${r.animal.propietario.apellidos}` : 'Sin propietario'}
                      </p>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                        {r.iris_hash?.slice(0, 20)}... · {r.modo} · {r.registrado_at ? new Date(r.registrado_at).toLocaleString('es-MX') : ''}
                      </p>
                    </div>
                    <Button variant="ghost" size="sm" className="text-slate-400 hover:text-red-500 hover:bg-red-50" onClick={() => setConfirmAction({ type: 'one', id: r.animal_id })}>
                      <Trash2 size={16} />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={!!confirmAction}
        title={confirmAction?.type === 'all' ? 'Eliminar todos los registros' : 'Eliminar iris'}
        message={confirmAction?.type === 'all' ? 'Se eliminarán TODOS los registros de iris. Esta acción no se puede deshacer.' : '¿Eliminar el registro de iris de este animal?'}
        confirmLabel="Eliminar"
        danger
        loading={confirmLoading}
        onConfirm={ejecutarReset}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
};

export default BiometriaPage;
