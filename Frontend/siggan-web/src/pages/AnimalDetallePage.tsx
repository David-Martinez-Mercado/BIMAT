import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  getAnimal, cambiarProposito, cambiarEstatus, getMisOfertas, publicarAnimal, cancelarOferta,
  getMvzLista, generarDocumentoPdf, updateAnimal,
  getRegistrosPeso, registrarPeso, anularRegistroPeso,
  getRegistrosLeche, registrarLeche, anularRegistroLeche,
  getEstadoReproductivo, registrarEventoReproductivo,
  getHojaDeVida,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  ArrowLeft, Syringe, Tag, MapPin, Thermometer, RefreshCw, DollarSign, ShoppingCart, Download, FileText,
  Microscope, Pill, Stethoscope, Scale, ClipboardList, LucideIcon, Wifi, Milk, HeartPulse, PlusCircle,
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import Card from '../components/ui/Card';
import Badge, { BadgeVariant } from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';
import Select from '../components/ui/Select';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import Timeline from '../components/ui/Timeline';

const ESTATUS_VARIANT: Record<string, BadgeVariant> = {
  SANO: 'success', EN_PRUEBA: 'warning', REACTOR: 'danger', CUARENTENADO: 'danger',
};
const RESULTADO_VARIANT: Record<string, BadgeVariant> = {
  POSITIVO: 'danger', NEGATIVO: 'success',
};
const TIPO_EVENTO_ICON: Record<string, LucideIcon> = {
  VACUNACION: Syringe, PRUEBA_TB: Microscope, PRUEBA_BR: Microscope, DESPARASITACION: Pill,
  TRATAMIENTO: Stethoscope, PESAJE: Scale, INSPECCION: ClipboardList, OTRO: FileText,
};
const CATEGORIA_ICON: Record<string, LucideIcon> = {
  SANITARIO: Syringe, PESO: Scale, LECHE: Milk, REPRODUCTIVO: HeartPulse,
};
const ESTADO_REPRO_VARIANT: Record<string, BadgeVariant> = {
  VACIA: 'neutral', EN_CELO_ESPERADO: 'warning', SERVIDA: 'info', GESTANTE: 'success',
  PROXIMA_A_PARIR: 'success', SECA: 'neutral',
};
const ESTADO_REPRO_LABEL: Record<string, string> = {
  VACIA: 'Vacía', EN_CELO_ESPERADO: 'Celo esperado', SERVIDA: 'Servida', GESTANTE: 'Gestante',
  PROXIMA_A_PARIR: 'Próxima a parir', SECA: 'Seca',
};
const TIPO_REPRO_LABEL: Record<string, string> = {
  CELO_DETECTADO: 'Celo detectado', MONTA_NATURAL: 'Monta natural', INSEMINACION_ARTIFICIAL: 'Inseminación artificial',
  DIAGNOSTICO_GESTACION_POSITIVO: 'Diagnóstico de gestación (positivo)', DIAGNOSTICO_GESTACION_NEGATIVO: 'Diagnóstico de gestación (negativo)',
  ABORTO: 'Aborto', PARTO: 'Parto', SECADO: 'Secado',
};

const AnimalDetallePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [animal, setAnimal] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [showProposito, setShowProposito] = useState(false);
  const [nuevoProposito, setNuevoProposito] = useState('');
  const [showEstatus, setShowEstatus] = useState(false);
  const [nuevoEstatus, setNuevoEstatus] = useState('');
  const [showVenta, setShowVenta] = useState(false);
  const [precio, setPrecio] = useState('');
  const [descripcionVenta, setDescripcionVenta] = useState('');
  const [ofertaActiva, setOfertaActiva] = useState<any>(null);

  const esMVZ = user?.rol === 'MVZ' || user?.rol === 'ADMIN';
  const esProductor = user?.rol === 'PRODUCTOR';

  const [showLoraNode, setShowLoraNode] = useState(false);
  const [loraNodeInput, setLoraNodeInput] = useState('');
  const [loraNodeMsg, setLoraNodeMsg] = useState('');

  // ── Control Ganadero ──
  const [registrosPeso, setRegistrosPeso] = useState<any[]>([]);
  const [registrosLeche, setRegistrosLeche] = useState<any[]>([]);
  const [estadoRepro, setEstadoRepro] = useState<any>(null);
  const [hojaDeVida, setHojaDeVida] = useState<any[]>([]);

  const [showPesoModal, setShowPesoModal] = useState(false);
  const [pesoForm, setPesoForm] = useState({ peso: '', fecha: new Date().toISOString().slice(0, 10), observaciones: '' });
  const [pesoMsg, setPesoMsg] = useState('');

  const [showLecheModal, setShowLecheModal] = useState(false);
  const [lecheForm, setLecheForm] = useState({ litros: '', fecha: new Date().toISOString().slice(0, 10), turno: 'TOTAL_DIA', observaciones: '' });
  const [lecheMsg, setLecheMsg] = useState('');

  const [showReproModal, setShowReproModal] = useState(false);
  const [reproForm, setReproForm] = useState({ tipo: '', fecha: new Date().toISOString().slice(0, 10), resultado: '', toroSemental: '', idSemen: '', observaciones: '' });
  const [reproMsg, setReproMsg] = useState('');

  const fetchControl = async () => {
    if (!id) return;
    try {
      const [pesoR, lecheR, hojaR] = await Promise.all([
        getRegistrosPeso(id, 1, 100),
        getRegistrosLeche(id, { pagina: 1, limite: 100 }),
        getHojaDeVida(id),
      ]);
      // La API devuelve orden desc (más reciente primero); para la gráfica se invierte a asc.
      setRegistrosPeso((pesoR.data?.data || []).slice().reverse());
      setRegistrosLeche((lecheR.data?.data || []).slice().reverse());
      // registrosPeso/registrosLeche quedan en orden ASC (para las gráficas);
      // las listas compactas del JSX usan .slice().reverse() para mostrar DESC.
      setHojaDeVida(hojaR.data || []);
    } catch (e) { console.error(e); }

    if (animal?.sexo === 'HEMBRA') {
      try {
        const er = await getEstadoReproductivo(id);
        setEstadoRepro(er.data);
      } catch (e) { setEstadoRepro(null); }
    }
  };

  const fetchAnimal = async () => {
    try {
      const r = await getAnimal(id!);
      setAnimal(r.data);
      // Verificar si tiene oferta activa
      try {
        const mkt = await getMisOfertas();
        const activa = (mkt.data || []).find((o: any) => o.animalId === id && ['PUBLICADO', 'CON_OFERTA'].includes(o.estatus));
        setOfertaActiva(activa || null);
      } catch (e) { /* no tiene ofertas */ }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchAnimal(); }, [id]);
  useEffect(() => { if (animal) fetchControl(); }, [animal?.id, animal?.sexo]);

  const handleRegistrarPeso = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pesoForm.peso) return;
    setPesoMsg('');
    try {
      await registrarPeso({ animalId: id!, peso: parseFloat(pesoForm.peso), fecha: pesoForm.fecha, observaciones: pesoForm.observaciones || undefined });
      setShowPesoModal(false);
      setPesoForm({ peso: '', fecha: new Date().toISOString().slice(0, 10), observaciones: '' });
      fetchAnimal(); fetchControl();
    } catch (e: any) { setPesoMsg(e.response?.data?.error || 'Error al registrar el peso'); }
  };

  const handleAnularPeso = async (regId: string) => {
    try { await anularRegistroPeso(regId); fetchAnimal(); fetchControl(); }
    catch (e: any) { setMsg(e.response?.data?.error || 'Error al anular'); }
  };

  const handleRegistrarLeche = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lecheForm.litros) return;
    setLecheMsg('');
    try {
      await registrarLeche({ animalId: id!, fecha: lecheForm.fecha, turno: lecheForm.turno, litros: parseFloat(lecheForm.litros), observaciones: lecheForm.observaciones || undefined });
      setShowLecheModal(false);
      setLecheForm({ litros: '', fecha: new Date().toISOString().slice(0, 10), turno: 'TOTAL_DIA', observaciones: '' });
      fetchControl();
    } catch (e: any) { setLecheMsg(e.response?.data?.error || 'Error al registrar la producción'); }
  };

  const handleAnularLeche = async (regId: string) => {
    try { await anularRegistroLeche(regId); fetchControl(); }
    catch (e: any) { setMsg(e.response?.data?.error || 'Error al anular'); }
  };

  const handleRegistrarRepro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reproForm.tipo) return;
    setReproMsg('');
    try {
      await registrarEventoReproductivo({
        animalId: id!, tipo: reproForm.tipo, fecha: reproForm.fecha,
        resultado: reproForm.resultado || undefined, toroSemental: reproForm.toroSemental || undefined,
        idSemen: reproForm.idSemen || undefined, observaciones: reproForm.observaciones || undefined,
      });
      setShowReproModal(false);
      setReproForm({ tipo: '', fecha: new Date().toISOString().slice(0, 10), resultado: '', toroSemental: '', idSemen: '', observaciones: '' });
      fetchControl();
    } catch (e: any) { setReproMsg(e.response?.data?.error || 'Error al registrar el evento'); }
  };

  const handleCambiarProposito = async () => {
    if (!nuevoProposito) return;
    try { const r = await cambiarProposito(id!, nuevoProposito); setMsg(r.data.message); setShowProposito(false); fetchAnimal(); }
    catch (e: any) { setMsg(e.response?.data?.error || 'Error'); }
  };

  const handleCambiarEstatus = async () => {
    if (!nuevoEstatus) return;
    try { const r = await cambiarEstatus(id!, nuevoEstatus); setMsg(r.data.message); setShowEstatus(false); fetchAnimal(); }
    catch (e: any) { setMsg(e.response?.data?.error || 'Error'); }
  };

  const handleVender = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!precio) return;
    setMsg('');
    try {
      await publicarAnimal({ animalId: id, precioSolicitado: parseFloat(precio), descripcion: descripcionVenta });
      setMsg('Animal puesto a la venta exitosamente. Aparecerá en el Marketplace.');
      setShowVenta(false); setPrecio(''); setDescripcionVenta('');
      fetchAnimal();
    } catch (e: any) { setMsg(e.response?.data?.error || 'Error al publicar'); }
  };

  const cancelarVenta = async () => {
    if (!ofertaActiva) return;
    try {
      await cancelarOferta(ofertaActiva.id);
      setMsg('Venta cancelada'); setOfertaActiva(null); fetchAnimal();
    } catch (e: any) { setMsg(e.response?.data?.error || 'Error'); }
  };

  const [generandoPDF, setGenerandoPDF] = useState(false);
  const [showActaModal, setShowActaModal] = useState(false);
  const [mvzLista, setMvzLista] = useState<any[]>([]);
  const [actaForm, setActaForm] = useState({ testigo: '', observaciones: '', mvzUsuarioId: '' });
  const [actaMsg, setActaMsg] = useState('');

  const abrirActaModal = async () => {
    setActaMsg('');
    setActaForm({ testigo: '', observaciones: '', mvzUsuarioId: '' });
    setShowActaModal(true);
    try {
      const r = await getMvzLista();
      setMvzLista(r.data || []);
    } catch { setMvzLista([]); }
  };

  const handleActaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerandoPDF(true);
    setActaMsg('');
    try {
      const body: any = { animalId: id };
      if (actaForm.testigo)     body.testigo     = actaForm.testigo;
      if (actaForm.observaciones) body.observaciones = actaForm.observaciones;
      if (actaForm.mvzUsuarioId)  body.mvzUsuarioId  = actaForm.mvzUsuarioId;

      const res = await generarDocumentoPdf('acta-nacimiento', body);

      if (!res.ok) {
        const e = await res.json().catch(() => ({ error: 'Error al generar PDF' }));
        setActaMsg(e.error || 'Error al generar el acta');
        return;
      }

      // Si mvzUsuarioId → respuesta JSON (enviado para firma)
      if (actaForm.mvzUsuarioId) {
        const data = await res.json();
        setActaMsg(data.message);
        return;
      }

      // Sin mvzUsuarioId → respuesta PDF
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href = url;
      a.download = `acta_nacimiento_${animal?.areteNacional}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      setShowActaModal(false);
    } catch {
      setActaMsg('Error al generar el acta. Intenta de nuevo.');
    } finally {
      setGenerandoPDF(false);
    }
  };

  const handleGuardarLoraNode = async () => {
    const val = parseInt(loraNodeInput, 10);
    if (isNaN(val) || val < 1 || val > 255) { setLoraNodeMsg('Debe ser un número entre 1 y 255'); return; }
    try {
      await updateAnimal(id!, { loraNodeId: val });
      await fetchAnimal();
      setShowLoraNode(false);
      setLoraNodeMsg('');
    } catch (e: any) {
      setLoraNodeMsg(e?.response?.data?.error || 'Error al guardar');
    }
  };

  if (loading) return <div className="flex items-center justify-center h-64 text-slate-500">Cargando...</div>;
  if (!animal) return <div className="text-center text-red-500 py-12">Animal no encontrado</div>;

  return (
    <div className="space-y-5">
      <button onClick={() => navigate('/animales')} className="flex items-center gap-2 text-slate-500 hover:text-slate-700 text-sm font-medium transition-colors"><ArrowLeft size={18} /> Volver</button>
      {msg && <Alert variant="info" onClose={() => setMsg('')}>{msg}</Alert>}

      {/* Banner si está en venta */}
      {ofertaActiva && (
        <Alert variant="warning">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <ShoppingCart size={20} className="shrink-0" />
              <div>
                <p className="font-semibold">Este animal está en venta</p>
                <p className="text-sm">Precio: <span className="font-bold">${ofertaActiva.precioSolicitado?.toLocaleString('es-MX')} MXN</span>
                  {ofertaActiva.estatus === 'CON_OFERTA' && <span className="ml-2 text-emerald-700 font-medium">— Tiene un comprador interesado</span>}
                </p>
              </div>
            </div>
            {esProductor && (
              <Button variant="ghost" size="sm" onClick={cancelarVenta} className="text-red-600 hover:text-red-800">Cancelar venta</Button>
            )}
          </div>
        </Alert>
      )}

      <Card padding="lg">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-2xl font-bold text-slate-900">{animal.nombre || 'Sin nombre'}</h1>
              {showEstatus ? (
                <div className="flex items-center gap-1.5">
                  <Select value={nuevoEstatus} onChange={e => setNuevoEstatus(e.target.value)} className="text-sm py-1.5">
                    <option value="">...</option><option value="SANO">SANO</option><option value="EN_PRUEBA">EN PRUEBA</option><option value="REACTOR">REACTOR</option><option value="CUARENTENADO">CUARENTENADO</option>
                  </Select>
                  <Button size="sm" variant="primary" onClick={handleCambiarEstatus}>OK</Button>
                  <Button size="sm" variant="ghost" onClick={() => setShowEstatus(false)}>Cancelar</Button>
                </div>
              ) : (
                <span onClick={() => esMVZ && setShowEstatus(true)} className={esMVZ ? 'cursor-pointer' : ''} title={esMVZ ? 'Click para cambiar estatus' : ''}>
                  <Badge variant={ESTATUS_VARIANT[animal.estatusSanitario] || 'neutral'}>{animal.estatusSanitario}</Badge>
                </span>
              )}
            </div>
            <p className="text-emerald-600 font-mono text-lg font-medium">{animal.areteNacional}</p>
            {animal.areteExportacion && <p className="text-blue-600 font-mono text-sm">Exportación: {animal.areteExportacion}</p>}
            {animal.rfidTag && <p className="text-slate-400 font-mono text-sm">RFID: {animal.rfidTag}</p>}
            <div className="flex items-center gap-2 mt-1">
              <Wifi size={14} className="text-slate-400" />
              {showLoraNode ? (
                <div className="flex items-center gap-1.5">
                  <Input
                    type="number"
                    value={loraNodeInput}
                    onChange={e => setLoraNodeInput(e.target.value)}
                    placeholder="1-255"
                    className="text-xs py-1 w-24"
                    min={1}
                    max={255}
                  />
                  <Button size="sm" variant="primary" onClick={handleGuardarLoraNode}>OK</Button>
                  <Button size="sm" variant="ghost" onClick={() => { setShowLoraNode(false); setLoraNodeMsg(''); }}>✕</Button>
                  {loraNodeMsg && <span className="text-xs text-red-500">{loraNodeMsg}</span>}
                </div>
              ) : (
                <>
                  <span className="text-slate-400 font-mono text-sm">
                    LoRa Node ID: {animal.loraNodeId != null ? <span className="text-emerald-600 font-semibold">{animal.loraNodeId}</span> : <span className="italic">sin asignar</span>}
                  </span>
                  <button
                      onClick={() => { setShowLoraNode(true); setLoraNodeInput(animal.loraNodeId?.toString() ?? ''); }}
                      className="text-slate-400 hover:text-emerald-600 transition-colors"
                      title="Editar LoRa Node ID"
                    >
                      <RefreshCw size={13} />
                    </button>
                </>
              )}
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm text-slate-500">Propietario</p>
            <p className="font-medium text-slate-800">{animal.propietario?.nombre} {animal.propietario?.apellidos}</p>
            <p className="text-sm text-slate-500 mt-2">UPP</p>
            <p className="font-medium text-slate-800">{animal.upp?.nombre}</p>
            <p className="text-xs text-slate-400">{animal.upp?.claveUPP} • {animal.upp?.municipio}</p>
            <div className="flex flex-col items-end gap-2 mt-3">
              <Button size="sm" variant="primary" icon={<FileText size={16} />} onClick={abrirActaModal}>Acta de Nacimiento</Button>
              {/* Solo PRODUCTOR puede vender, y solo si no tiene oferta activa */}
              {esProductor && !ofertaActiva && (
                <Button size="sm" variant="secondary" className="text-amber-700 border-amber-200 bg-amber-50 hover:bg-amber-100" icon={<DollarSign size={16} />} onClick={() => setShowVenta(!showVenta)}>
                  Poner a la venta
                </Button>
              )}
            </div>
          </div>
        </div>

        {showVenta && (
          <Card padding="md" className="mt-4 bg-amber-50 border-amber-200">
            <h4 className="font-semibold text-amber-900 mb-3">Publicar en Marketplace</h4>
            <form onSubmit={handleVender} className="flex flex-col sm:flex-row gap-3">
              <Input containerClassName="flex-1" label="Precio (MXN) *" type="number" value={precio} onChange={e => setPrecio(e.target.value)} required min="1" placeholder="25000" />
              <Input containerClassName="flex-1" label="Descripción" value={descripcionVenta} onChange={e => setDescripcionVenta(e.target.value)} placeholder="Excelente para cría..." />
              <div className="flex items-end gap-2">
                <Button type="submit" variant="primary" className="bg-amber-600 hover:bg-amber-700 shadow-amber-600/20">Publicar</Button>
                <Button type="button" variant="secondary" onClick={() => setShowVenta(false)}>Cancelar</Button>
              </div>
            </form>
          </Card>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4 mt-6 pt-6 border-t border-slate-100">
          {[
            { label: 'Raza', value: animal.raza },
            { label: 'Sexo', value: animal.sexo === 'MACHO' ? 'Macho' : 'Hembra' },
            { label: 'Color', value: animal.color || '—' },
            { label: 'Peso', value: animal.peso ? `${animal.peso.toFixed(1)} kg` : '—' },
            { label: 'Nacimiento', value: new Date(animal.fechaNacimiento).toLocaleDateString('es-MX') },
          ].map((item, i) => (<div key={i}><p className="text-xs text-slate-500">{item.label}</p><p className="font-medium text-slate-900 mt-0.5">{item.value}</p></div>))}
          <div>
            <p className="text-xs text-slate-500">Propósito</p>
            {showProposito ? (
              <div className="flex items-center gap-1.5 mt-0.5">
                <Select value={nuevoProposito} onChange={e => setNuevoProposito(e.target.value)} className="text-xs py-1">
                  <option value="">...</option><option value="Cría">Cría</option><option value="Engorda">Engorda</option><option value="Leche">Leche</option><option value="Exportación">Exportación</option>
                </Select>
                <Button size="sm" variant="primary" onClick={handleCambiarProposito}>OK</Button>
                <Button size="sm" variant="ghost" onClick={() => setShowProposito(false)}>✕</Button>
              </div>
            ) : (
              <div className="flex items-center gap-1 mt-0.5">
                <p className="font-medium text-slate-900">{animal.proposito || '—'}</p>
                {esMVZ && (
                  <button onClick={() => { setShowProposito(true); setNuevoProposito(animal.proposito || ''); }} className="text-slate-400 hover:text-emerald-600 transition-colors"><RefreshCw size={14} /></button>
                )}
              </div>
            )}
          </div>
        </div>

        {(animal.madre || animal.crias?.length > 0) && (
          <div className="mt-6 pt-6 border-t border-slate-100">
            <h3 className="text-sm font-semibold text-slate-700 mb-2">Genealogía</h3>
            {animal.madre && <p className="text-sm text-slate-600">Madre: <span className="text-emerald-600 cursor-pointer hover:underline" onClick={() => navigate(`/animales/${animal.madre.id}`)}>{animal.madre.nombre || animal.madre.areteNacional}</span></p>}
            {animal.crias?.length > 0 && <p className="text-sm text-slate-600 mt-1">Crías: {animal.crias.map((c: any, i: number) => <span key={c.id}>{i > 0 && ', '}<span className="text-emerald-600 cursor-pointer hover:underline" onClick={() => navigate(`/animales/${c.id}`)}>{c.nombre || c.areteNacional}</span></span>)}</p>}
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card padding="lg">
          <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2"><Syringe size={20} className="text-emerald-600" /> Historial Sanitario</h3>
          {animal.eventos?.length === 0 ? <p className="text-slate-400 text-sm">Sin eventos</p> : (
            <Timeline items={animal.eventos.map((ev: any) => ({
              icon: TIPO_EVENTO_ICON[ev.tipo] || FileText,
              title: ev.tipo.replace('_', ' '),
              description: ev.descripcion ? `${ev.descripcion}${ev.mvzResponsable ? ` — MVZ: ${ev.mvzResponsable}` : ''}` : (ev.mvzResponsable ? `MVZ: ${ev.mvzResponsable}` : undefined),
              timestamp: new Date(ev.fecha).toLocaleDateString('es-MX'),
              badge: ev.resultado ? <Badge variant={RESULTADO_VARIANT[ev.resultado] || 'neutral'}>{ev.resultado}</Badge> : undefined,
            }))} />
          )}
        </Card>
        <Card padding="lg">
          <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2"><Tag size={20} className="text-blue-600" /> Historial de Aretes</h3>
          {animal.aretes?.length === 0 ? <p className="text-slate-400 text-sm">Sin historial</p> : (
            <div className="space-y-3">{animal.aretes?.map((a: any) => (
              <div key={a.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                <Tag size={16} className="text-slate-400" />
                <div className="flex-1"><p className="text-sm font-medium text-slate-800">{a.numeroArete}</p><p className="text-xs text-slate-500">{a.tipoArete} • {a.accion}</p>{a.motivo && <p className="text-xs text-slate-400">{a.motivo}</p>}</div>
                <span className="text-xs text-slate-400">{new Date(a.fecha).toLocaleDateString('es-MX')}</span>
              </div>
            ))}</div>
          )}
        </Card>
        {animal.lecturas?.length > 0 && (
          <Card padding="lg" className="lg:col-span-2">
            <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2"><Thermometer size={20} className="text-orange-600" /> Lecturas IoT</h3>
            <div className="space-y-2">{animal.lecturas.map((l: any) => (
              <div key={l.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg text-sm">
                <div className="flex items-center gap-4"><span className="text-orange-600 font-medium">{l.temperatura?.toFixed(1)}°C</span><span className="text-slate-500 flex items-center gap-1"><MapPin size={14} />{l.latitud.toFixed(4)}, {l.longitud.toFixed(4)}</span></div>
                <span className="text-slate-400 text-xs">{new Date(l.timestamp).toLocaleString('es-MX')}</span>
              </div>
            ))}</div>
          </Card>
        )}
      </div>

      {/* ── Control Ganadero ─────────────────────────────────────────────── */}
      <Card padding="lg">
        <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
          <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2"><ClipboardList size={20} className="text-emerald-600" /> Control Ganadero</h3>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" icon={<PlusCircle size={16} />} onClick={() => { setPesoMsg(''); setShowPesoModal(true); }}>Registrar Peso</Button>
            {animal.sexo === 'HEMBRA' && (
              <Button size="sm" variant="secondary" icon={<PlusCircle size={16} />} onClick={() => { setLecheMsg(''); setShowLecheModal(true); }}>Registrar Leche</Button>
            )}
            {animal.sexo === 'HEMBRA' && (
              <Button size="sm" variant="secondary" icon={<PlusCircle size={16} />} onClick={() => { setReproMsg(''); setShowReproModal(true); }}>Registrar Evento Reproductivo</Button>
            )}
          </div>
        </div>
        <p className="text-xs text-slate-400">Datos de manejo interno reportados por el ganadero — no se registran en la blockchain.</p>
      </Card>

      {animal.sexo === 'HEMBRA' && estadoRepro && (
        <Card padding="lg">
          <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2"><HeartPulse size={20} className="text-pink-600" /> Estado Reproductivo</h3>
          <div className="flex flex-wrap items-center gap-4">
            <Badge variant={ESTADO_REPRO_VARIANT[estadoRepro.estadoReproductivo] || 'neutral'}>{ESTADO_REPRO_LABEL[estadoRepro.estadoReproductivo] || estadoRepro.estadoReproductivo}</Badge>
            {estadoRepro.diasAbiertos != null && (
              <div>
                <p className="text-xs text-slate-500">Días abiertos</p>
                <p className={`font-medium ${estadoRepro.diasAbiertos >= 100 ? 'text-amber-600' : 'text-slate-900'}`}>
                  {estadoRepro.diasAbiertos} {estadoRepro.diasAbiertos >= 100 && <span className="text-xs font-normal">(supera el objetivo de 100)</span>}
                </p>
              </div>
            )}
            {estadoRepro.fechaProbableParto && (
              <div><p className="text-xs text-slate-500">Fecha probable de parto</p><p className="font-medium text-slate-900">{new Date(estadoRepro.fechaProbableParto).toLocaleDateString('es-MX')}</p></div>
            )}
            {estadoRepro.proximoCeloEsperado && (
              <div><p className="text-xs text-slate-500">Próximo celo esperado</p><p className="font-medium text-slate-900">{new Date(estadoRepro.proximoCeloEsperado).toLocaleDateString('es-MX')}</p></div>
            )}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card padding="lg">
          <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2"><Scale size={20} className="text-slate-600" /> Historial de Peso</h3>
          {registrosPeso.length === 0 ? <p className="text-slate-400 text-sm">Sin registros</p> : (
            <>
              <div className="h-48 mb-4">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={registrosPeso.map(r => ({ fecha: new Date(r.fecha).toLocaleDateString('es-MX', { day: '2-digit', month: 'short' }), peso: r.peso }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="fecha" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} width={36} />
                    <Tooltip formatter={(v: any) => [`${v} kg`, 'Peso']} />
                    <Line type="monotone" dataKey="peso" stroke="#059669" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {registrosPeso.slice().reverse().map((r: any) => (
                  <div key={r.id} className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg text-sm">
                    <div><span className="font-medium text-slate-800">{r.peso} kg</span><span className="text-slate-400 ml-2 text-xs">{new Date(r.fecha).toLocaleDateString('es-MX')}</span></div>
                    {(r.registradoPor?.id === user?.id || esMVZ) && (
                      <button onClick={() => handleAnularPeso(r.id)} className="text-xs text-red-500 hover:underline">Anular</button>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>

        {animal.sexo === 'HEMBRA' && <Card padding="lg">
          <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2"><Milk size={20} className="text-blue-500" /> Producción de Leche</h3>
          {registrosLeche.length === 0 ? <p className="text-slate-400 text-sm">Sin registros</p> : (
            <>
              <div className="h-48 mb-4">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={registrosLeche.map(r => ({ fecha: new Date(r.fecha).toLocaleDateString('es-MX', { day: '2-digit', month: 'short' }), litros: r.litros }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="fecha" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} width={36} />
                    <Tooltip formatter={(v: any) => [`${v} L`, 'Litros']} />
                    <Line type="monotone" dataKey="litros" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {registrosLeche.slice().reverse().map((r: any) => (
                  <div key={r.id} className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg text-sm">
                    <div><span className="font-medium text-slate-800">{r.litros} L</span><span className="text-slate-400 ml-2 text-xs">{new Date(r.fecha).toLocaleDateString('es-MX')} • {r.turno.replace('_', ' ')}</span></div>
                    {(r.registradoPor?.id === user?.id || esMVZ) && (
                      <button onClick={() => handleAnularLeche(r.id)} className="text-xs text-red-500 hover:underline">Anular</button>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>}

        <Card padding="lg" className="lg:col-span-2">
          <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2"><ClipboardList size={20} className="text-emerald-600" /> Hoja de Vida</h3>
          {hojaDeVida.length === 0 ? <p className="text-slate-400 text-sm">Sin registros</p> : (
            <Timeline items={hojaDeVida.map((h: any) => ({
              icon: CATEGORIA_ICON[h.categoria] || FileText,
              title: h.resumen,
              description: [h.detalle, h.registradoPor ? `Registrado por: ${h.registradoPor}` : undefined].filter(Boolean).join(' — ') || undefined,
              timestamp: new Date(h.fecha).toLocaleDateString('es-MX'),
            }))} />
          )}
        </Card>
      </div>

      {/* ── MODAL: Registrar Peso ─────────────────────────────────────────── */}
      <Modal
        open={showPesoModal}
        onClose={() => setShowPesoModal(false)}
        title="Registrar Peso"
        footer={<>
          <Button type="button" variant="secondary" onClick={() => setShowPesoModal(false)}>Cancelar</Button>
          <Button type="submit" form="peso-form" variant="primary">Guardar</Button>
        </>}
      >
        {pesoMsg && <Alert variant="danger" className="mb-4">{pesoMsg}</Alert>}
        <form id="peso-form" onSubmit={handleRegistrarPeso} className="space-y-4">
          <Input label="Peso (kg) *" type="number" inputMode="decimal" step="0.1" min="0" required
            value={pesoForm.peso} onChange={e => setPesoForm(p => ({ ...p, peso: e.target.value }))} placeholder="320" />
          <Input label="Fecha *" type="date" required
            value={pesoForm.fecha} onChange={e => setPesoForm(p => ({ ...p, fecha: e.target.value }))} />
          <Input label="Observaciones" value={pesoForm.observaciones}
            onChange={e => setPesoForm(p => ({ ...p, observaciones: e.target.value }))} placeholder="Opcional" />
        </form>
      </Modal>

      {/* ── MODAL: Registrar Producción de Leche ────────────────────────────── */}
      <Modal
        open={showLecheModal}
        onClose={() => setShowLecheModal(false)}
        title="Registrar Producción de Leche"
        footer={<>
          <Button type="button" variant="secondary" onClick={() => setShowLecheModal(false)}>Cancelar</Button>
          <Button type="submit" form="leche-form" variant="primary">Guardar</Button>
        </>}
      >
        {lecheMsg && <Alert variant="danger" className="mb-4">{lecheMsg}</Alert>}
        <form id="leche-form" onSubmit={handleRegistrarLeche} className="space-y-4">
          <Input label="Litros *" type="number" inputMode="decimal" step="0.1" min="0" required
            value={lecheForm.litros} onChange={e => setLecheForm(p => ({ ...p, litros: e.target.value }))} placeholder="12.5" />
          <Input label="Fecha *" type="date" required
            value={lecheForm.fecha} onChange={e => setLecheForm(p => ({ ...p, fecha: e.target.value }))} />
          <Select label="Turno" value={lecheForm.turno} onChange={e => setLecheForm(p => ({ ...p, turno: e.target.value }))}>
            <option value="TOTAL_DIA">Total del día</option>
            <option value="MANANA">Mañana</option>
            <option value="TARDE">Tarde</option>
          </Select>
          <Input label="Observaciones" value={lecheForm.observaciones}
            onChange={e => setLecheForm(p => ({ ...p, observaciones: e.target.value }))} placeholder="Opcional" />
        </form>
      </Modal>

      {/* ── MODAL: Registrar Evento Reproductivo ────────────────────────────── */}
      <Modal
        open={showReproModal}
        onClose={() => setShowReproModal(false)}
        title="Registrar Evento Reproductivo"
        footer={<>
          <Button type="button" variant="secondary" onClick={() => setShowReproModal(false)}>Cancelar</Button>
          <Button type="submit" form="repro-form" variant="primary">Guardar</Button>
        </>}
      >
        {reproMsg && <Alert variant="danger" className="mb-4">{reproMsg}</Alert>}
        <form id="repro-form" onSubmit={handleRegistrarRepro} className="space-y-4">
          <Select label="Tipo de evento *" required value={reproForm.tipo} onChange={e => setReproForm(p => ({ ...p, tipo: e.target.value }))}>
            <option value="">Selecciona un tipo...</option>
            {Object.entries(TIPO_REPRO_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Input label="Fecha *" type="date" required
            value={reproForm.fecha} onChange={e => setReproForm(p => ({ ...p, fecha: e.target.value }))} />
          {(reproForm.tipo === 'DIAGNOSTICO_GESTACION_POSITIVO' || reproForm.tipo === 'DIAGNOSTICO_GESTACION_NEGATIVO') && (
            <Select label="Resultado" value={reproForm.resultado} onChange={e => setReproForm(p => ({ ...p, resultado: e.target.value }))}>
              <option value="">...</option><option value="POSITIVO">Positivo</option><option value="NEGATIVO">Negativo</option>
            </Select>
          )}
          {reproForm.tipo === 'MONTA_NATURAL' && (
            <Input label="Toro / semental" value={reproForm.toroSemental} onChange={e => setReproForm(p => ({ ...p, toroSemental: e.target.value }))} placeholder="Arete o identificador del toro" />
          )}
          {reproForm.tipo === 'INSEMINACION_ARTIFICIAL' && (
            <Input label="Lote / código de semen" value={reproForm.idSemen} onChange={e => setReproForm(p => ({ ...p, idSemen: e.target.value }))} placeholder="Código de la pajilla" />
          )}
          <Input label="Observaciones" value={reproForm.observaciones}
            onChange={e => setReproForm(p => ({ ...p, observaciones: e.target.value }))} placeholder="Opcional" />
          {reproForm.tipo === 'CELO_DETECTADO' && (
            <p className="text-xs text-slate-500 bg-slate-50 rounded-lg p-3">Señal más confiable: la vaca se deja montar sin moverse (monta estática). Señales secundarias: moco cervical claro, inquietud, vulva inflamada.</p>
          )}
        </form>
      </Modal>

      {/* ── MODAL: Acta de Nacimiento ─────────────────────────────────────── */}
      <Modal
        open={showActaModal}
        onClose={() => setShowActaModal(false)}
        title="Acta de Nacimiento"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setShowActaModal(false)}>Cancelar</Button>
            <Button type="submit" form="acta-form" variant="primary" loading={generandoPDF} icon={<Download size={15} />}>
              {actaForm.mvzUsuarioId ? 'Enviar al MVZ' : 'Generar PDF'}
            </Button>
          </>
        }
      >
        <p className="text-xs text-slate-500 -mt-2 mb-3">{animal?.areteNacional}</p>

        {actaMsg && (
          <Alert variant={actaMsg.toLowerCase().includes('error') ? 'danger' : 'success'} className="mb-4">{actaMsg}</Alert>
        )}

        <form id="acta-form" onSubmit={handleActaSubmit} className="space-y-4">
          <Input
            label="Testigo"
            value={actaForm.testigo}
            onChange={e => setActaForm(p => ({ ...p, testigo: e.target.value }))}
            placeholder="Nombre completo del testigo"
          />

          <Select
            label="Médico Veterinario (para firma)"
            value={actaForm.mvzUsuarioId}
            onChange={e => setActaForm(p => ({ ...p, mvzUsuarioId: e.target.value }))}
            hint={actaForm.mvzUsuarioId
              ? 'El MVZ recibirá el acta para firma. Una vez firmada, podrá descargar el PDF desde Formularios.'
              : 'Sin MVZ: el PDF se genera inmediatamente sin firma electrónica.'}
          >
            <option value="">— Sin MVZ (generar PDF directo) —</option>
            {mvzLista.map((m: any) => (
              <option key={m.id} value={m.id}>
                Dr. {m.nombre} {m.apellidos}{m.cedulaProfesional ? ` — Cédula: ${m.cedulaProfesional}` : ''}
              </option>
            ))}
          </Select>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Observaciones</label>
            <textarea
              value={actaForm.observaciones}
              onChange={e => setActaForm(p => ({ ...p, observaciones: e.target.value }))}
              placeholder="Observaciones adicionales..."
              rows={2}
              className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 placeholder:text-slate-400 resize-none" />
          </div>
        </form>
      </Modal>
    </div>
  );
};
export default AnimalDetallePage;
