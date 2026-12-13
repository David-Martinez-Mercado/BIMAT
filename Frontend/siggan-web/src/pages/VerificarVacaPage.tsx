import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Search, Scan, CheckCircle, XCircle, AlertTriangle, Clock,
  MapPin, User, Tag, Syringe, ArrowLeft, Camera,
  Shield, Fingerprint, ChevronRight, LucideIcon,
  Microscope, Pill, Stethoscope, Scale, ClipboardList, FileText,
} from 'lucide-react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Badge, { BadgeVariant } from '../components/ui/Badge';
import Alert from '../components/ui/Alert';
import Tabs from '../components/ui/Tabs';
import Timeline from '../components/ui/Timeline';
import { cn } from '../utils/cn';
import { verificarPublica } from '../services/api';

const ESTATUS_CONFIG: Record<string, { label: string; variant: BadgeVariant; icon: LucideIcon; iconClass: string; autorizado: boolean }> = {
  SANO:         { label: 'SANO',       variant: 'success', icon: CheckCircle,   iconClass: 'text-emerald-600', autorizado: true  },
  EN_PRUEBA:    { label: 'EN PRUEBA',  variant: 'warning', icon: Clock,         iconClass: 'text-amber-600',   autorizado: false },
  REACTOR:      { label: 'REACTOR',    variant: 'danger',  icon: XCircle,       iconClass: 'text-red-600',     autorizado: false },
  CUARENTENADO: { label: 'CUARENTENA', variant: 'danger',  icon: AlertTriangle, iconClass: 'text-red-600',     autorizado: false },
};

const RESULTADO_VARIANT: Record<string, BadgeVariant> = {
  POSITIVO: 'danger', NEGATIVO: 'success', APLICADA: 'info',
};

const TIPO_EVENTO_ICON: Record<string, LucideIcon> = {
  VACUNACION: Syringe, PRUEBA_TB: Microscope, PRUEBA_BR: Microscope,
  DESPARASITACION: Pill, TRATAMIENTO: Stethoscope, PESAJE: Scale,
  INSPECCION: ClipboardList, OTRO: FileText,
};

function AnimalCard({ animal }: { animal: any }) {
  const est = ESTATUS_CONFIG[animal.estatusSanitario] ?? ESTATUS_CONFIG['SANO'];
  const EstIcon = est.icon;

  return (
    <div className="space-y-4 fade-up">
      {/* Estado principal */}
      <Card padding="lg">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-1">Arete Nacional</p>
            <p className="text-3xl font-bold font-mono text-slate-800">{animal.arete}</p>
            {animal.areteExportacion && (
              <p className="text-sm font-mono text-blue-600 mt-1">Exportación: {animal.areteExportacion}</p>
            )}
          </div>
          <div className="flex flex-col items-center gap-1.5 shrink-0">
            <EstIcon size={36} className={est.iconClass} />
            <Badge variant={est.variant}>{est.label}</Badge>
          </div>
        </div>

        {est.autorizado ? (
          <div className="rounded-lg p-3 text-center font-bold text-sm bg-action text-white pulse-glow flex items-center justify-center gap-2">
            <CheckCircle size={16} /> AUTORIZADO PARA TRASLADO
          </div>
        ) : (
          <Alert variant="danger" title="NO AUTORIZADO — CONTACTAR AUTORIDAD">
            Este animal no cuenta con autorización de movilización. Reporte el caso a la autoridad ganadera.
          </Alert>
        )}
      </Card>

      {/* Identificación */}
      <Card padding="lg">
        <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wide mb-3 flex items-center gap-2">
          <Tag size={14} className="text-emerald-600" /> Identificación
        </h3>
        <div className="grid grid-cols-2 gap-3 text-sm">
          {animal.nombre && <div><p className="text-slate-400 text-xs">Nombre</p><p className="font-semibold">{animal.nombre}</p></div>}
          <div><p className="text-slate-400 text-xs">Raza</p><p className="font-semibold">{animal.raza}</p></div>
          <div><p className="text-slate-400 text-xs">Sexo</p><p className="font-semibold">{animal.sexo === 'MACHO' ? '♂ Macho' : '♀ Hembra'}</p></div>
          {animal.color && <div><p className="text-slate-400 text-xs">Color</p><p className="font-semibold">{animal.color}</p></div>}
          {animal.peso && <div><p className="text-slate-400 text-xs">Peso</p><p className="font-semibold">{animal.peso} kg</p></div>}
          {animal.proposito && <div><p className="text-slate-400 text-xs">Propósito</p><p className="font-semibold">{animal.proposito}</p></div>}
          {animal.fechaNacimiento && <div><p className="text-slate-400 text-xs">Nacimiento</p><p className="font-semibold">{new Date(animal.fechaNacimiento).toLocaleDateString('es-MX')}</p></div>}
          <div>
            <p className="text-slate-400 text-xs mb-1">Biometría Iris</p>
            <Badge variant={animal.irisRegistrado ? 'primary' : 'neutral'}>{animal.irisRegistrado ? 'Registrada' : 'Sin registro'}</Badge>
          </div>
        </div>
      </Card>

      {/* Propietario / UPP */}
      {(animal.propietario || animal.upp) && (
        <Card padding="lg">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wide mb-3 flex items-center gap-2">
            <MapPin size={14} className="text-blue-600" /> Ubicación y Propietario
          </h3>
          <div className="space-y-3">
            {animal.propietario && (
              <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                <User size={20} className="text-slate-400 shrink-0" />
                <div>
                  <p className="font-semibold text-slate-800">{animal.propietario.nombre}</p>
                  <p className="text-xs text-slate-500">{animal.propietario.municipio}, Durango</p>
                </div>
              </div>
            )}
            {animal.upp && (
              <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                <MapPin size={20} className="text-slate-400 shrink-0" />
                <div>
                  <p className="font-semibold text-slate-800">{animal.upp.nombre}</p>
                  <p className="text-xs text-slate-500">{animal.upp.claveUPP} · {animal.upp.municipio}</p>
                </div>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Últimos eventos */}
      {animal.ultimosEventos?.length > 0 && (
        <Card padding="lg">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wide mb-3 flex items-center gap-2">
            <Syringe size={14} className="text-emerald-600" /> Historial Sanitario Reciente
          </h3>
          <Timeline
            items={animal.ultimosEventos.map((ev: any) => ({
              icon: TIPO_EVENTO_ICON[ev.tipo] || FileText,
              title: ev.tipo.replace(/_/g, ' '),
              description: ev.descripcion,
              timestamp: new Date(ev.fecha).toLocaleDateString('es-MX'),
              badge: ev.resultado ? <Badge variant={RESULTADO_VARIANT[ev.resultado] || 'neutral'}>{ev.resultado}</Badge> : undefined,
            }))}
          />
        </Card>
      )}
    </div>
  );
}

const VerificarVacaPage: React.FC = () => {
  const [tab, setTab] = useState<'arete' | 'iris'>('arete');
  const [areteInput, setAreteInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resultado, setResultado] = useState<any>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const reset = () => { setResultado(null); setError(''); };

  const buscarPorArete = async () => {
    if (!areteInput.trim()) return;
    setLoading(true); setError(''); setResultado(null);
    try {
      const res = await verificarPublica(undefined, areteInput.trim());
      setResultado(res.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'No encontrado');
    } finally { setLoading(false); }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => { setImagePreview(ev.target?.result as string); setResultado(null); setError(''); };
    reader.readAsDataURL(file);
  };

  const buscarPorIris = async () => {
    if (!imagePreview) return;
    setScanning(true); setLoading(true); setError(''); setResultado(null);
    try {
      const base64 = imagePreview.split(',')[1];
      const res = await verificarPublica(base64);
      setResultado(res.data);
    } catch (err: any) {
      setError(err.response?.data?.error || 'No se pudo verificar el iris');
    } finally { setLoading(false); setScanning(false); }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-gradient-to-br from-emerald-800 to-emerald-950 sticky top-0 z-10 shadow-lg">
        <div className="max-w-lg mx-auto px-4 py-4">
          <div className="flex items-center gap-3">
            <Link to="/login" className="text-white/70 hover:text-white transition-colors">
              <ArrowLeft size={22} />
            </Link>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <Shield size={20} className="text-emerald-300" />
                <h1 className="text-white font-bold text-lg">Verificar Ganado</h1>
              </div>
              <p className="text-emerald-200 text-xs">Policía Ganadera · BIMAT · Durango</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
        <Tabs
          tabs={[
            { key: 'arete', label: 'Por Arete', icon: Tag },
            { key: 'iris', label: 'Por Iris', icon: Scan },
          ]}
          active={tab}
          onChange={(k) => { setTab(k as 'arete' | 'iris'); reset(); }}
        />

        {/* Buscar por arete */}
        {tab === 'arete' && (
          <Card padding="lg" className="fade-up">
            <p className="text-sm text-slate-600 mb-4">
              Ingresa el número de arete nacional o de exportación del animal que deseas verificar.
            </p>
            <div className="flex gap-2">
              <Input
                value={areteInput}
                onChange={e => { setAreteInput(e.target.value); reset(); }}
                onKeyDown={e => e.key === 'Enter' && buscarPorArete()}
                placeholder="Ej. MX-DGO-001234"
                containerClassName="flex-1"
                className="font-mono"
              />
              <Button
                variant="primary"
                size="lg"
                loading={loading}
                disabled={!areteInput.trim()}
                onClick={buscarPorArete}
                aria-label="Buscar"
              >
                {!loading && <Search size={18} />}
              </Button>
            </div>
          </Card>
        )}

        {/* Buscar por iris */}
        {tab === 'iris' && (
          <Card padding="lg" className="fade-up">
            <p className="text-sm text-slate-600 mb-4">
              Toma una foto del iris del animal o sube una imagen para identificarlo por biometría.
            </p>

            <div
              onClick={() => fileRef.current?.click()}
              className={cn(
                'relative cursor-pointer border-2 border-dashed rounded-xl overflow-hidden transition-all duration-200',
                imagePreview ? 'border-emerald-400 bg-emerald-50' : 'border-slate-300 bg-slate-50 hover:border-emerald-400 hover:bg-emerald-50/50'
              )}
              style={{ minHeight: 180 }}>
              {imagePreview ? (
                <>
                  <img src={imagePreview} alt="Iris" className="w-full object-cover" style={{ maxHeight: 240 }} />
                  {scanning && <div className="absolute inset-0 overflow-hidden"><div className="scan-line" /></div>}
                </>
              ) : (
                <div className="flex flex-col items-center justify-center py-10 gap-3">
                  <Camera size={40} className="text-slate-300" />
                  <p className="text-sm text-slate-500 font-medium">Toca para subir foto del iris</p>
                  <p className="text-xs text-slate-400">JPG, PNG — máx. 10MB</p>
                </div>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleImageChange} />

            <div className="flex gap-2 mt-3">
              <Button
                variant="secondary"
                className="flex-1"
                disabled={!imagePreview}
                onClick={() => { setImagePreview(null); reset(); if (fileRef.current) fileRef.current.value = ''; }}
              >
                Cambiar imagen
              </Button>
              <Button
                variant="primary"
                className="flex-1"
                icon={<Fingerprint size={16} />}
                loading={loading}
                disabled={!imagePreview}
                onClick={buscarPorIris}
              >
                {loading ? 'Analizando...' : 'Verificar Iris'}
              </Button>
            </div>
          </Card>
        )}

        {/* Error */}
        {error && <Alert variant="danger" className="fade-up">{error}</Alert>}

        {/* Resultado por arete */}
        {resultado?.metodo === 'arete' && resultado.animal && (
          <AnimalCard animal={resultado.animal} />
        )}

        {/* Resultado por iris — múltiples matches */}
        {resultado?.metodo === 'iris' && (
          <div className="space-y-4 fade-up">
            {resultado.matches?.length > 0 ? (
              <>
                <Alert variant="success">
                  {resultado.matches.length === 1 ? 'Animal identificado' : `${resultado.matches.length} coincidencias encontradas`}
                </Alert>
                {resultado.matches.map((m: any, i: number) => (
                  <div key={i}>
                    <div className="flex items-center gap-2 mb-2 px-1">
                      <span className="text-xs text-slate-500 font-medium">Similitud:</span>
                      <div className="flex-1 bg-slate-200 rounded-full h-2">
                        <div
                          className="bg-emerald-500 h-2 rounded-full transition-all"
                          style={{ width: `${Math.min(100, (m.similitud ?? m.similarity ?? 0.9) * 100).toFixed(0)}%` }}
                        />
                      </div>
                      <span className="text-xs font-bold text-emerald-700">
                        {((m.similitud ?? m.similarity ?? 0.9) * 100).toFixed(0)}%
                      </span>
                    </div>
                    {m.animal && <AnimalCard animal={m.animal} />}
                  </div>
                ))}
              </>
            ) : (
              <Alert variant="warning" title="Iris no registrado en el sistema">
                Este animal no tiene biometría registrada o la imagen no es clara.
              </Alert>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="py-6 text-center">
          <div className="flex items-center justify-center gap-2 text-slate-400 text-xs mb-1">
            <Shield size={12} />
            <span>Sistema verificado · BIMAT · Unión Ganadera Durango</span>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-700 font-medium mt-2">
            Acceder al sistema completo <ChevronRight size={12} />
          </Link>
        </div>
      </div>
    </div>
  );
};

export default VerificarVacaPage;
