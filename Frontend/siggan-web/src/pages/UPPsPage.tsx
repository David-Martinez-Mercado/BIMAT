import React, { useEffect, useState } from 'react';
import { getUPPs, createUPP } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useUpp } from '../context/UppContext';
import { useToast } from '../context/ToastContext';
import { Search, MapPin, Shield, Bug, MapPinned, Plus, CheckCircle2, Copy, Check, Wifi } from 'lucide-react';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Button from '../components/ui/Button';
import Badge, { BadgeVariant } from '../components/ui/Badge';
import Alert from '../components/ui/Alert';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';
import { SkeletonCard } from '../components/ui/Skeleton';
import { cn } from '../utils/cn';

const ESTATUS_VARIANT: Record<string, BadgeVariant> = {
  LIBRE: 'success',
  EN_PROCESO: 'warning',
  CUARENTENADO: 'danger',
};

const APROBACION_VARIANT: Record<string, BadgeVariant> = {
  PENDIENTE: 'warning',
  RECHAZADA: 'danger',
};
const APROBACION_LABEL: Record<string, string> = {
  PENDIENTE: 'Pendiente de aprobación',
  RECHAZADA: 'Rechazada',
};

const NUEVA_UPP_INICIAL = {
  claveUPP: '', nombre: '', direccion: '', municipio: '', estado: 'Durango',
  tipoExplotacion: '', superficieHa: '', capacidadAnimales: '',
};

const UPPsPage: React.FC = () => {
  const { user } = useAuth();
  const esProductor = user?.rol === 'PRODUCTOR';
  const { selectedUppId, setSelectedUppId, refetch: refetchSeleccion } = useUpp();
  const toast = useToast();

  const [upps, setUpps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [buscar, setBuscar] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(NUEVA_UPP_INICIAL);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copiarClave = (key: string, uppId: string) => {
    navigator.clipboard.writeText(key).then(() => {
      setCopiedId(uppId);
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  const fetchUpps = async () => {
    setLoading(true);
    try {
      const res = await getUPPs({ buscar: buscar || undefined });
      setUpps(Array.isArray(res.data) ? res.data : res.data.data || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchUpps(); }, [buscar]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm(f => ({ ...f, [e.target.name]: e.target.value }));
  };

  const abrirModal = () => { setForm(NUEVA_UPP_INICIAL); setError(''); setModalOpen(true); };

  const handleCrearUPP = async () => {
    if (!form.claveUPP.trim() || !form.nombre.trim() || !form.municipio.trim()) {
      setError('Clave UPP, nombre y municipio son obligatorios'); return;
    }
    setGuardando(true); setError('');
    try {
      const payload: any = {
        claveUPP: form.claveUPP.trim(),
        nombre: form.nombre.trim(),
        municipio: form.municipio.trim(),
        estado: form.estado,
      };
      if (form.direccion.trim()) payload.direccion = form.direccion.trim();
      if (form.tipoExplotacion.trim()) payload.tipoExplotacion = form.tipoExplotacion.trim();
      if (form.superficieHa) payload.superficieHa = Number(form.superficieHa);
      if (form.capacidadAnimales) payload.capacidadAnimales = Number(form.capacidadAnimales);

      const res = await createUPP(payload);
      setModalOpen(false);
      await fetchUpps();
      setSelectedUppId(res.data.id);
      refetchSeleccion();
      toast.success(
        res.data.estatusAprobacion === 'PENDIENTE'
          ? `UPP "${res.data.nombre}" registrada — queda pendiente de aprobación por un administrador`
          : `UPP "${res.data.nombre}" registrada y seleccionada`,
      );
    } catch (e: any) {
      setError(e?.response?.data?.error || 'No se pudo registrar la UPP');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{esProductor ? 'Mis UPPs' : 'Unidades de Producción Pecuaria'}</h1>
          <p className="text-slate-500 text-sm mt-0.5">
            {esProductor ? 'Selecciona la UPP en la que estás trabajando' : `${upps.length} UPPs registradas`}
          </p>
        </div>
        {esProductor && (
          <Button variant="primary" icon={<Plus size={18} />} onClick={abrirModal}>
            Agregar UPP
          </Button>
        )}
      </div>

      <Card padding="sm">
        <Input
          value={buscar}
          onChange={e => setBuscar(e.target.value)}
          placeholder="Buscar por clave UPP, nombre o municipio..."
          icon={<Search size={18} />}
        />
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
        ) : upps.length === 0 ? (
          <div className="col-span-full">
            <EmptyState
              icon={MapPinned}
              title={esProductor ? 'Aún no tienes UPPs registradas' : 'No se encontraron UPPs'}
              description={esProductor ? 'Registra tu primera Unidad de Producción Pecuaria para comenzar.' : undefined}
              action={esProductor ? { label: 'Agregar UPP', onClick: abrirModal, icon: <Plus size={16} /> } : undefined}
            />
          </div>
        ) : (
          upps.map((u: any) => {
            const activa = esProductor && u.id === selectedUppId;
            return (
              <Card key={u.id} hoverable={esProductor} padding="md" className={cn(activa && 'ring-2 ring-emerald-500')}>
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-slate-900">{u.nombre}</h3>
                    <p className="text-emerald-600 font-mono text-sm">{u.claveUPP}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <Badge variant={ESTATUS_VARIANT[u.estatusSanitario] || 'neutral'}>{u.estatusSanitario}</Badge>
                    {u.estatusAprobacion !== 'APROBADA' && (
                      <Badge variant={APROBACION_VARIANT[u.estatusAprobacion] || 'neutral'}>{APROBACION_LABEL[u.estatusAprobacion] || u.estatusAprobacion}</Badge>
                    )}
                    {activa && <Badge variant="primary" dot>Activa</Badge>}
                  </div>
                </div>

                {u.estatusAprobacion === 'PENDIENTE' && (
                  <p className="text-xs text-amber-600 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 mb-3">
                    Un administrador debe aprobar esta UPP antes de que puedas registrar animales en ella.
                  </p>
                )}
                {u.estatusAprobacion === 'RECHAZADA' && (
                  <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2 mb-3">
                    Esta UPP fue rechazada{u.motivoRechazo ? `: ${u.motivoRechazo}` : '.'}
                  </p>
                )}

                <div className="space-y-2 text-sm text-slate-600">
                  <div className="flex items-center gap-2">
                    <MapPin size={14} className="text-slate-400" />
                    <span>{u.municipio}</span>
                  </div>
                  {u.direccion && <p className="text-xs text-slate-400 ml-5">{u.direccion}</p>}
                  {u.tipoExplotacion && (
                    <div className="flex items-center gap-2">
                      <Shield size={14} className="text-slate-400" />
                      <span>{u.tipoExplotacion}</span>
                    </div>
                  )}
                </div>

                {u.loraNetworkKey && (
                  <div className="mt-3 pt-3 border-t border-slate-100">
                    <p className="text-xs text-slate-400 mb-1 flex items-center gap-1"><Wifi size={11} /> Clave de red LoRa</p>
                    <div className="flex items-center gap-2">
                      <code className="text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded px-2 py-1 flex-1 truncate select-all">
                        {u.loraNetworkKey}
                      </code>
                      <button
                        onClick={() => copiarClave(u.loraNetworkKey, u.id)}
                        className="shrink-0 p-1.5 rounded hover:bg-slate-100 text-slate-400 hover:text-emerald-600 transition-colors"
                        title="Copiar clave"
                      >
                        {copiedId === u.id ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-100">
                  <div className="flex items-center gap-4 text-sm">
                    <span className="flex items-center gap-1 text-emerald-600 font-medium">
                      <Bug size={14} /> {u.totalAnimales || 0} animales
                    </span>
                    {u.superficieHa && <span className="text-slate-400">{u.superficieHa} ha</span>}
                    {u.capacidadAnimales && <span className="text-slate-400">Cap: {u.capacidadAnimales}</span>}
                  </div>
                  {u.propietario && !esProductor && (
                    <span className="text-xs text-slate-400">{u.propietario.nombre} {u.propietario.apellidos}</span>
                  )}
                </div>

                {u.latitud && u.longitud && (
                  <p className="text-xs text-slate-300 mt-2 font-mono">📍 {u.latitud.toFixed(4)}, {u.longitud.toFixed(4)}</p>
                )}

                {esProductor && (
                  <Button
                    variant={activa ? 'secondary' : 'primary'}
                    size="sm"
                    className="w-full mt-3"
                    disabled={activa}
                    icon={activa ? <CheckCircle2 size={14} /> : undefined}
                    onClick={() => { setSelectedUppId(u.id); toast.info(`Ahora estás viendo "${u.nombre}"`); }}
                  >
                    {activa ? 'Viendo esta UPP' : 'Seleccionar UPP'}
                  </Button>
                )}
              </Card>
            );
          })
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => !guardando && setModalOpen(false)}
        title="Agregar UPP"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)} disabled={guardando}>Cancelar</Button>
            <Button variant="primary" onClick={handleCrearUPP} loading={guardando}>Guardar UPP</Button>
          </>
        }
      >
        <div className="space-y-4">
          {error && <Alert variant="danger">{error}</Alert>}
          <Input label="Clave UPP *" name="claveUPP" value={form.claveUPP} onChange={handleChange} placeholder="Ej. DGO-12345678" className="font-mono" />
          <Input label="Nombre de la UPP *" name="nombre" value={form.nombre} onChange={handleChange} placeholder="Ej. Rancho La Esperanza" />
          <Input label="Dirección" name="direccion" value={form.direccion} onChange={handleChange} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Municipio *" name="municipio" value={form.municipio} onChange={handleChange} />
            <Input label="Estado" name="estado" value={form.estado} onChange={handleChange} />
          </div>
          <Select label="Tipo de explotación" name="tipoExplotacion" value={form.tipoExplotacion} onChange={handleChange}>
            <option value="">Seleccionar...</option>
            <option value="Cría">Cría</option>
            <option value="Engorda">Engorda</option>
            <option value="Doble propósito">Doble propósito</option>
            <option value="Lechería">Lechería</option>
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Superficie (ha)" name="superficieHa" type="number" value={form.superficieHa} onChange={handleChange} />
            <Input label="Capacidad (animales)" name="capacidadAnimales" type="number" value={form.capacidadAnimales} onChange={handleChange} />
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default UPPsPage;
