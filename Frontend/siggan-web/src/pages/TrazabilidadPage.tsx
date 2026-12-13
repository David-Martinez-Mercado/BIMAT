import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  MapPin, Tags, Shield, Fingerprint, LucideIcon,
  Syringe, Microscope, Pill, Stethoscope, Scale, ClipboardList, FileText,
} from 'lucide-react';
import { trazabilidadPublica } from '../services/api';
import Card from '../components/ui/Card';
import Badge, { BadgeVariant } from '../components/ui/Badge';
import Timeline from '../components/ui/Timeline';
import { SkeletonCard } from '../components/ui/Skeleton';

const ESTATUS_VARIANT: Record<string, BadgeVariant> = {
  SANO: 'success', EN_PRUEBA: 'warning', REACTOR: 'danger', CUARENTENADO: 'danger',
};

const RESULTADO_VARIANT: Record<string, BadgeVariant> = {
  POSITIVO: 'danger', NEGATIVO: 'success', APLICADA: 'info',
};

const TIPO_EVENTO_ICON: Record<string, LucideIcon> = {
  VACUNACION: Syringe, PRUEBA_TB: Microscope, PRUEBA_BR: Microscope,
  DESPARASITACION: Pill, TRATAMIENTO: Stethoscope, PESAJE: Scale,
  INSPECCION: ClipboardList, OTRO: FileText,
};

const TrazabilidadPage: React.FC = () => {
  const { arete } = useParams<{ arete: string }>();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await trazabilidadPublica(arete!);
        setData(res.data);
      } catch (e) { setError('Animal no encontrado'); }
      finally { setLoading(false); }
    };
    if (arete) fetch();
  }, [arete]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <div className="bg-gradient-to-br from-emerald-800 to-emerald-950 text-white py-6 px-4">
          <div className="max-w-2xl mx-auto text-center">
            <h1 className="text-2xl font-bold">BIMAT — Trazabilidad</h1>
            <p className="text-emerald-200 text-sm mt-1">Identidad biométrica y trazabilidad del ganado • Durango</p>
          </div>
        </div>
        <div className="max-w-2xl mx-auto p-4 -mt-4 space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <Card padding="lg" className="text-center max-w-md">
          <p className="text-red-600 text-lg font-bold mb-2">No encontrado</p>
          <p className="text-slate-500">El arete {arete} no existe en el sistema BIMAT.</p>
        </Card>
      </div>
    );
  }

  const a = data?.animal;
  const p = data?.propietario;
  const u = data?.upp;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-gradient-to-br from-emerald-800 to-emerald-950 text-white py-6 px-4">
        <div className="max-w-2xl mx-auto text-center">
          <h1 className="text-2xl font-bold">BIMAT — Trazabilidad</h1>
          <p className="text-emerald-200 text-sm mt-1">Identidad biométrica y trazabilidad del ganado • Durango</p>
        </div>
      </div>

      <div className="max-w-2xl mx-auto p-4 -mt-4 space-y-4 fade-up">
        {/* Animal card */}
        <Card padding="lg">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider">Arete Nacional</p>
              <p className="text-2xl font-bold font-mono text-emerald-600">{a?.arete}</p>
            </div>
            <Badge variant={ESTATUS_VARIANT[a?.estatusSanitario] || 'neutral'}>{a?.estatusSanitario}</Badge>
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            {a?.nombre && <div><span className="text-slate-500">Nombre</span><p className="font-medium">{a.nombre}</p></div>}
            <div><span className="text-slate-500">Raza</span><p className="font-medium">{a?.raza}</p></div>
            <div><span className="text-slate-500">Sexo</span><p className="font-medium">{a?.sexo === 'MACHO' ? '♂ Macho' : '♀ Hembra'}</p></div>
            {a?.color && <div><span className="text-slate-500">Color</span><p className="font-medium">{a.color}</p></div>}
            {a?.peso && <div><span className="text-slate-500">Peso</span><p className="font-medium">{a.peso} kg</p></div>}
            {a?.proposito && <div><span className="text-slate-500">Propósito</span><p className="font-medium">{a.proposito}</p></div>}
            {a?.fechaNacimiento && <div><span className="text-slate-500">Nacimiento</span><p className="font-medium">{new Date(a.fechaNacimiento).toLocaleDateString('es-MX')}</p></div>}
            {a?.areteExportacion && <div><span className="text-slate-500">Arete exportación</span><p className="font-mono text-sm">{a.areteExportacion}</p></div>}
          </div>

          {a?.irisRegistrado && (
            <div className="mt-4 pt-4 border-t border-slate-100">
              <Badge variant="primary" dot>
                <Fingerprint size={12} /> Iris biométrico registrado
              </Badge>
            </div>
          )}
        </Card>

        {/* Propietario / UPP */}
        {(p || u) && (
          <Card padding="lg">
            <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2"><MapPin size={16} className="text-blue-600" /> Ubicación actual</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              {p && <div><span className="text-slate-500">Propietario</span><p className="font-medium">{p.nombre}</p><p className="text-xs text-slate-400">{p.municipio}, Durango</p></div>}
              {u && <div><span className="text-slate-500">UPP</span><p className="font-medium">{u.nombre}</p><p className="text-xs text-slate-400">{u.claveUPP} • {u.municipio}</p></div>}
            </div>
          </Card>
        )}

        {/* Eventos */}
        {data?.eventosSanitarios?.length > 0 && (
          <Card padding="lg">
            <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2"><Syringe size={16} className="text-emerald-600" /> Historial Sanitario</h3>
            <Timeline
              items={data.eventosSanitarios.map((ev: any) => ({
                icon: TIPO_EVENTO_ICON[ev.tipo] || FileText,
                title: ev.tipo.replace(/_/g, ' '),
                description: ev.descripcion,
                timestamp: new Date(ev.fecha).toLocaleDateString('es-MX'),
                badge: ev.resultado ? <Badge variant={RESULTADO_VARIANT[ev.resultado] || 'neutral'}>{ev.resultado}</Badge> : undefined,
              }))}
            />
          </Card>
        )}

        {/* Historial aretes */}
        {data?.historialAretes?.length > 0 && (
          <Card padding="lg">
            <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2"><Tags size={16} className="text-emerald-600" /> Historial de Aretes</h3>
            <Timeline
              items={data.historialAretes.map((h: any) => ({
                icon: Tags,
                title: `${h.numeroArete} — ${h.tipoArete}`,
                description: [h.accion, h.motivo].filter(Boolean).join(' · '),
                timestamp: new Date(h.fecha).toLocaleDateString('es-MX'),
              }))}
            />
          </Card>
        )}

        {/* Footer */}
        <div className="text-center py-6 text-xs text-slate-400">
          <p className="flex items-center justify-center gap-1"><Shield size={12} /> Verificado por BIMAT</p>
          <p>Identidad biométrica y trazabilidad del ganado • Durango, México</p>
        </div>
      </div>
    </div>
  );
};
export default TrazabilidadPage;
