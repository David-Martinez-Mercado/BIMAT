import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  FileText, Send, CheckCircle, XCircle, Eye, Edit, Printer, X,
  ShoppingCart, Truck, ClipboardCheck, Microscope, CalendarClock, Plane,
} from 'lucide-react';
import {
  getFormularios, getAnimales, getUPPs, getAllUpps, getMvzLista,
  crearGuiaReemo, crearConstanciaZoosanitaria, crearSolicitudTbBr,
  cambiarEstatusFormulario as cambiarEstatusFormularioApi, editarFormulario,
  enviarCompraventa, aceptarCompraventa, rechazarCompraventa, completarDatosMvzCompraventa, crearCompraventa,
  generarDocumentoPdf, formularioPdfUrl,
} from '../services/api';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge, { BadgeVariant } from '../components/ui/Badge';
import Alert from '../components/ui/Alert';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Modal from '../components/ui/Modal';
import EmptyState from '../components/ui/EmptyState';
import DataTable, { DataTableColumn } from '../components/ui/DataTable';
import { useToast } from '../context/ToastContext';
import { cn } from '../utils/cn';

const TIPOS: Record<string, string> = {
  GUIA_REEMO: 'Guía de Tránsito REEMO',
  CERTIFICADO_ZOOSANITARIO: 'Constancia Zoosanitaria',
  SOLICITUD_TB_BR: 'Solicitud Pruebas TB/BR',
  ACTA_NACIMIENTO: 'Acta de Nacimiento Bovina',
  CONTRATO_COMPRAVENTA: 'Contrato de Compraventa',
};
const ESTATUS_VARIANT: Record<string, BadgeVariant> = {
  BORRADOR: 'neutral',
  ENVIADO: 'info',
  APROBADO: 'success',
  RECHAZADO: 'danger',
  PENDIENTE_FIRMA: 'warning',
};
const MVZ_BTN = 'text-blue-700 border-blue-200 bg-blue-50 hover:bg-blue-100';
const AMBER_BTN = 'text-amber-700 border-amber-200 bg-amber-50 hover:bg-amber-100';

const FormulariosPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const esMVZ = user?.rol === 'MVZ' || user?.rol === 'ADMIN';
  const esAdmin = user?.rol === 'ADMIN';
  const [formularios, setFormularios] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState<string | null>(null);
  const [viewForm, setViewForm] = useState<any>(null);
  const [editForm, setEditForm] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [animales, setAnimales] = useState<any[]>([]);
  const [misUpps, setMisUpps] = useState<any[]>([]);
  const [todasUpps, setTodasUpps] = useState<any[]>([]);
  const [selectedAnimals, setSelectedAnimals] = useState<string[]>([]);
  const [formData, setFormData] = useState<any>({});

  // Estado para generación de PDF con nuevos formatos
  const [generandoPDF, setGenerandoPDF] = useState(''); // clave del PDF en generación
  const [motiModal, setMotiModal] = useState<{ formulario: any } | null>(null);
  const [motiNumero, setMotiNumero] = useState<number>(1);

  // Estado para compraventa workflow
  const [mvzLista, setMvzLista] = useState<any[]>([]);
  const [rechazarModal, setRechazarModal] = useState<{ id: string } | null>(null);
  const [mvzModal, setMvzModal] = useState<{ id: string } | null>(null);
  const [mvzDatos, setMvzDatos] = useState<any>({});
  const [savingCV, setSavingCV] = useState('');

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [formRes, animRes, uppRes] = await Promise.all([
        getFormularios(),
        getAnimales({ limit: 100 }),
        getUPPs(),
      ]);
      setFormularios(formRes.data || []);
      setAnimales(animRes.data.data || []);
      setMisUpps(Array.isArray(uppRes.data) ? uppRes.data : uppRes.data.data || []);
      try { const allRes = await getAllUpps(); setTodasUpps(allRes.data || []); }
      catch { setTodasUpps([]); }
      // Cargar lista MVZ para compraventa
      try { const mvzRes = await getMvzLista(); setMvzLista(mvzRes.data || []); }
      catch { setMvzLista([]); }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };
  useEffect(() => { fetchAll(); }, []);

  const toggleAnimal = (id: string) => setSelectedAnimals(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const set = (k: string, v: any) => setFormData((p: any) => ({ ...p, [k]: v }));

  // ── Handlers existentes (guardan en DB) ────────────────────────────────────
  const handleGuiaReemo = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(''); setError('');
    try {
      const res = await crearGuiaReemo({ ...formData, animalIds: selectedAnimals });
      setMsg(`Guía REEMO creada: ${res.data.folio}`);
      toast.success(`Guía REEMO creada: ${res.data.folio}`);
      setShowForm(null); setSelectedAnimals([]); setFormData({}); fetchAll();
    } catch (err: any) { setError(err.response?.data?.error || 'Error'); }
  };
  const handleConstancia = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(''); setError('');
    try {
      const res = await crearConstanciaZoosanitaria({ ...formData, animalIds: selectedAnimals });
      setMsg(`Constancia creada: ${res.data.folio}`);
      toast.success(`Constancia creada: ${res.data.folio}`);
      setShowForm(null); setSelectedAnimals([]); setFormData({}); fetchAll();
    } catch (err: any) { setError(err.response?.data?.error || 'Error'); }
  };
  const handleSolicitudTB = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(''); setError('');
    try {
      const res = await crearSolicitudTbBr(formData);
      setMsg(`Solicitud creada: ${res.data.folio}`);
      toast.success(`Solicitud creada: ${res.data.folio}`);
      setShowForm(null); setFormData({}); fetchAll();
    } catch (err: any) { setError(err.response?.data?.error || 'Error'); }
  };

  const cambiarEstatus = async (id: string, estatus: string) => {
    try {
      await cambiarEstatusFormularioApi(id, estatus);
      setMsg(`Formulario ${estatus.toLowerCase()}`);
      toast.success(`Formulario ${estatus.toLowerCase()}`);
      setViewForm(null); fetchAll();
    }
    catch (err: any) { setError(err.response?.data?.error || 'Error'); }
  };
  const guardarEdicion = async () => {
    if (!editForm) return;
    try {
      await editarFormulario(editForm.id, editForm.datos);
      setMsg('Formulario actualizado');
      toast.success('Formulario actualizado');
      setEditForm(null); fetchAll();
    } catch (err: any) { setError(err.response?.data?.error || 'Error'); }
  };

  // Aprobar acta de nacimiento (MVZ)
  const aprobarActa = async (formularioId: string) => {
    setMsg(''); setError('');
    const ok = await descargarPDF(
      `acta-nacimiento/${formularioId}/aprobar`,
      {},
      `acta_nacimiento_aprobada`,
      `acta_${formularioId}`
    );
    if (ok) {
      setViewForm(null); fetchAll(); setMsg('Acta aprobada y PDF generado');
      toast.success('Acta aprobada y PDF generado');
    }
  };

  // ── Compraventa workflow handlers ─────────────────────────────────────────
  const cvEnviar = async (id: string) => {
    setSavingCV(id); setMsg(''); setError('');
    try { await enviarCompraventa(id); fetchAll(); setViewForm(null); setMsg('Contrato enviado al vendedor'); toast.success('Contrato enviado al vendedor'); }
    catch (e: any) { setError(e.response?.data?.error || 'Error'); }
    finally { setSavingCV(''); }
  };
  const cvAceptar = async (id: string) => {
    setSavingCV(id); setMsg(''); setError('');
    try { await aceptarCompraventa(id); fetchAll(); setViewForm(null); setMsg('Contrato aceptado. El MVZ debe completar los datos.'); toast.success('Contrato aceptado'); }
    catch (e: any) { setError(e.response?.data?.error || 'Error'); }
    finally { setSavingCV(''); }
  };
  const cvRechazar = async (id: string, motivo: string) => {
    setSavingCV(id); setMsg(''); setError('');
    try { await rechazarCompraventa(id, motivo); fetchAll(); setRechazarModal(null); setViewForm(null); setMsg('Contrato rechazado.'); }
    catch (e: any) { setError(e.response?.data?.error || 'Error'); }
    finally { setSavingCV(''); }
  };
  const cvMvzGuardar = async (id: string) => {
    setSavingCV(id); setMsg(''); setError('');
    try {
      await completarDatosMvzCompraventa(id, mvzDatos);
      fetchAll(); setMvzModal(null); setMvzDatos({});
      setMsg('Datos veterinarios guardados. Ahora puedes generar el PDF.');
      toast.success('Datos veterinarios guardados');
    }
    catch (e: any) { setError(e.response?.data?.error || 'Error'); }
    finally { setSavingCV(''); }
  };
  const cvGenerarPDF = async (id: string, folio: string) => {
    await descargarPDF(`compraventa-firmada/${id}`, {}, `compraventa_${folio}`, `cv_${id}`);
  };

  // Reimprimir acta ya aprobada
  const reimprimirActa = async (formularioId: string, folio: string) => {
    setMsg(''); setError('');
    await descargarPDF(
      `acta-nacimiento/${formularioId}/reimprimir`,
      {},
      `acta_nacimiento_${folio}`,
      `reimp_${formularioId}`
    );
  };

  // PDF HTML antiguo — solo GUIA_REEMO y CERTIFICADO_ZOOSANITARIO
  const verPDF = (id: string) => {
    window.open(formularioPdfUrl(id), '_blank');
  };

  // ── Helper: genera PDF desde los nuevos endpoints con plantillas .docx ────
  const descargarPDF = async (
    endpoint: string,
    body: object,
    nombre: string,
    clave: string
  ): Promise<boolean> => {
    setGenerandoPDF(clave);
    try {
      const res = await generarDocumentoPdf(endpoint, body);
      if (!res.ok) {
        const e = await res.json().catch(() => ({ error: 'Error al generar PDF' }));
        setError(e.error || 'Error al generar PDF');
        return false;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `${nombre}.pdf`; a.click();
      URL.revokeObjectURL(url);
      return true;
    } catch {
      setError('Error al generar PDF. Intenta de nuevo.');
      return false;
    } finally {
      setGenerandoPDF('');
    }
  };

  // ── Handlers nuevos (generan PDF directo sin guardar en DB) ───────────────
  const handleProgPruebas = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(''); setError('');
    if (!formData.uppId) { setError('Selecciona una UPP'); return; }
    const ok = await descargarPDF(
      'programacion-pruebas',
      { uppId: formData.uppId, datos_programacion: formData },
      'programacion_pruebas',
      'prog'
    );
    if (ok) { setShowForm(null); setFormData({}); toast.success('Formato 1 generado correctamente'); }
  };

  const handleSolicitudExp = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(''); setError('');
    if (!selectedAnimals.length) { setError('Selecciona al menos un animal'); return; }
    const ok = await descargarPDF(
      'solicitud-exportacion',
      { animalIds: selectedAnimals.slice(0, 10), datos_exportacion: formData },
      'solicitud_exportacion',
      'exp'
    );
    if (ok) { setShowForm(null); setSelectedAnimals([]); setFormData({}); toast.success('Solicitud de exportación generada'); }
  };

  // PDF Formato 1 desde formulario SOLICITUD_TB_BR ya guardado en DB
  const descargarF1 = async (f: any) => {
    const uppId = f.datos?.uppId;
    if (!uppId) { setError('Este formulario no tiene UPP asociada'); return; }
    await descargarPDF('programacion-pruebas', { uppId }, `formato1_${f.folio}`, `f1_${f.id}`);
  };

  // PDF Formato 2 (solicitud de prueba con checkboxes del motivo)
  const descargarF2 = async (motivo: number) => {
    if (!motiModal) return;
    const uppId = motiModal.formulario.datos?.uppId;
    const formularioId = motiModal.formulario.id;
    const folio = motiModal.formulario.folio;
    if (!uppId) { setError('Este formulario no tiene UPP asociada'); setMotiModal(null); return; }
    setMotiModal(null); // cerrar modal antes de generar
    await descargarPDF(
      'solicitud-prueba',
      { uppId, motivo_numero: motivo },
      `formato2_${folio}`,
      `f2_${formularioId}`
    );
  };

  // Selector de animales reutilizable
  const AnimalSelector: React.FC = () => (
    <div className="border border-slate-200 rounded-lg p-3 max-h-48 overflow-y-auto">
      <label className="text-sm font-medium text-slate-700 mb-2 block">Animales a incluir ({selectedAnimals.length})</label>
      <div className="space-y-1">
        {animales.map(a => (
          <label key={a.id} className={cn('flex items-center gap-2 p-1.5 rounded cursor-pointer text-sm', selectedAnimals.includes(a.id) && 'bg-emerald-50')}>
            <input type="checkbox" checked={selectedAnimals.includes(a.id)} onChange={() => toggleAnimal(a.id)} className="rounded accent-emerald-600" />
            <span className="font-mono text-emerald-600">{a.areteNacional}</span>
            <span className="text-slate-600">{a.nombre || a.raza} — {a.sexo}</span>
            <Badge variant={a.estatusSanitario === 'SANO' ? 'success' : 'danger'} className="ml-auto">{a.estatusSanitario}</Badge>
          </label>
        ))}
      </div>
    </div>
  );

  // ── Acciones por formulario (tabla + tarjeta móvil) ───────────────────────
  const renderAcciones = (f: any) => (
    <div className="flex gap-1.5 flex-wrap items-center">
      <Button variant="ghost" size="sm" icon={<Eye size={14} />} onClick={() => setViewForm(f)}>Ver</Button>

      {['GUIA_REEMO', 'CERTIFICADO_ZOOSANITARIO'].includes(f.tipo) && (
        <Button variant="secondary" size="sm" icon={<Printer size={14} />} title="Ver / imprimir PDF" onClick={() => verPDF(f.id)} />
      )}

      {f.tipo === 'SOLICITUD_TB_BR' && (
        <>
          <Button variant="secondary" size="sm" className={MVZ_BTN} icon={<FileText size={13} />} loading={generandoPDF === `f1_${f.id}`} onClick={() => descargarF1(f)}>F1</Button>
          <Button variant="secondary" size="sm" className={AMBER_BTN} icon={<FileText size={13} />} onClick={() => { setMotiModal({ formulario: f }); setMotiNumero(1); }}>F2</Button>
        </>
      )}

      {f.tipo === 'ACTA_NACIMIENTO' && f.estatus === 'PENDIENTE_FIRMA' &&
        (user?.id === f.datos?.mvzUsuarioId || user?.rol === 'ADMIN') && (
          <Button variant="primary" size="sm" icon={<CheckCircle size={13} />} loading={generandoPDF === `acta_${f.id}`} onClick={() => aprobarActa(f.id)}>Firmar</Button>
      )}

      {f.tipo === 'CONTRATO_COMPRAVENTA' && f.estatus === 'BORRADOR' && f.usuarioId === user?.id && (
        <Button variant="secondary" size="sm" className={MVZ_BTN} icon={<Send size={13} />} loading={savingCV === f.id} onClick={() => cvEnviar(f.id)}>Vendedor</Button>
      )}
      {f.tipo === 'CONTRATO_COMPRAVENTA' && f.estatus === 'ENVIADO' &&
        (user?.id === f.datos?.vendedorUsuarioId || user?.rol === 'ADMIN') && (
          <>
            <Button variant="primary" size="sm" icon={<CheckCircle size={13} />} loading={savingCV === f.id} onClick={() => cvAceptar(f.id)} />
            <Button variant="danger" size="sm" icon={<XCircle size={13} />} onClick={() => setRechazarModal({ id: f.id })} />
          </>
      )}
      {f.tipo === 'CONTRATO_COMPRAVENTA' && f.estatus === 'PENDIENTE_FIRMA' &&
        (user?.id === f.datos?.mvzUsuarioId || user?.rol === 'ADMIN') && (
          <Button variant="secondary" size="sm" className={MVZ_BTN} icon={<Edit size={13} />} title="Completar datos veterinarios" onClick={() => { setMvzModal({ id: f.id }); setMvzDatos({ cedulaMVZ: f.datos?.mvzCedula || '' }); }}>MVZ</Button>
      )}
      {f.tipo === 'CONTRATO_COMPRAVENTA' && f.estatus === 'APROBADO' && (
        <Button variant="secondary" size="sm" icon={<Printer size={13} />} loading={generandoPDF === `cv_${f.id}`} onClick={() => cvGenerarPDF(f.id, f.folio)}>PDF</Button>
      )}
      {f.tipo === 'ACTA_NACIMIENTO' && f.estatus === 'APROBADO' && (
        <Button variant="secondary" size="sm" icon={<Printer size={13} />} loading={generandoPDF === `reimp_${f.id}`} onClick={() => reimprimirActa(f.id, f.folio)}>PDF</Button>
      )}
      {f.estatus === 'BORRADOR' && f.usuarioId === user?.id && (
        <Button variant="secondary" size="sm" className={AMBER_BTN} icon={<Edit size={13} />} title="Editar borrador" onClick={() => setEditForm({ ...f, datos: { ...f.datos } })} />
      )}
    </div>
  );

  const columns: DataTableColumn<any>[] = [
    { key: 'folio', header: 'Folio', render: f => <span className="font-mono text-emerald-600 font-medium">{f.folio}</span> },
    { key: 'tipo', header: 'Tipo', render: f => TIPOS[f.tipo] || f.tipo },
    { key: 'estatus', header: 'Estatus', render: f => <Badge variant={ESTATUS_VARIANT[f.estatus] || 'neutral'}>{f.estatus}</Badge> },
    { key: 'usuario', header: 'Creado por', render: f => `${f.usuario?.nombre || ''} ${f.usuario?.apellidos || ''}` },
    { key: 'fecha', header: 'Fecha', render: f => <span className="text-slate-400">{new Date(f.createdAt).toLocaleDateString('es-MX')}</span> },
    { key: 'acciones', header: 'Acciones', render: renderAcciones },
  ];

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Formularios SENASICA</h1>
          <p className="text-slate-500 text-sm mt-1">Guías de tránsito, constancias y solicitudes oficiales</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="primary" size="sm" icon={<Truck size={16} />} onClick={() => { setShowForm('GUIA'); setSelectedAnimals([]); setFormData({}); }}>Guía REEMO</Button>
          {esMVZ && <Button variant="secondary" size="sm" className={MVZ_BTN} icon={<ClipboardCheck size={16} />} onClick={() => { setShowForm('CONST'); setSelectedAnimals([]); setFormData({}); }}>Constancia</Button>}
          <Button variant="secondary" size="sm" icon={<Microscope size={16} />} onClick={() => { setShowForm('TB'); setFormData({}); }}>Solicitud TB/BR</Button>
          {esMVZ && <Button variant="secondary" size="sm" className={MVZ_BTN} icon={<CalendarClock size={16} />} onClick={() => { setShowForm('PROG'); setFormData({}); }}>Programación Pruebas</Button>}
          <Button variant="secondary" size="sm" icon={<Plane size={16} />} onClick={() => { setShowForm('EXP'); setSelectedAnimals([]); setFormData({}); }}>Solicitud Exportación</Button>
          <Button variant="secondary" size="sm" icon={<ShoppingCart size={16} />} onClick={() => { setShowForm('CV'); setFormData({}); }}>Compraventa</Button>
        </div>
      </div>

      {msg && <Alert variant="success" className="mb-4" onClose={() => setMsg('')}>{msg}</Alert>}
      {error && <Alert variant="danger" className="mb-4" onClose={() => setError('')}>{error}</Alert>}

      {/* ── GUIA REEMO ─────────────────────────────────────────────────────── */}
      {showForm === 'GUIA' && (
        <Card padding="lg" className="mb-6">
          <div className="flex items-start justify-between mb-4">
            <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2"><Truck size={18} className="text-emerald-600" /> Nueva Guía de Tránsito REEMO</h3>
            <Button variant="ghost" size="sm" icon={<X size={18} />} onClick={() => setShowForm(null)} />
          </div>
          <form onSubmit={handleGuiaReemo} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select label="UPP Origen (mía) *" value={formData.uppOrigenId || ''} onChange={e => set('uppOrigenId', e.target.value)} required>
                <option value="">Seleccionar...</option>{misUpps.map((u: any) => <option key={u.id} value={u.id}>{u.nombre} ({u.claveUPP})</option>)}
              </Select>
              <Select label="UPP Destino (cualquiera)" value={formData.uppDestinoId || ''} onChange={e => set('uppDestinoId', e.target.value)}>
                <option value="">Seleccionar...</option>{todasUpps.map((u: any) => <option key={u.id} value={u.id}>{u.nombre} ({u.claveUPP}) — {u.propietario?.nombre} {u.propietario?.apellidos}</option>)}
              </Select>
              <Select label="Motivo" value={formData.motivoMovimiento || 'Movilización'} onChange={e => set('motivoMovimiento', e.target.value)}>
                <option>Movilización</option><option>Venta</option><option>Feria/Exposición</option><option>Sacrificio</option><option>Exportación</option>
              </Select>
              <Input label="Transportista" value={formData.transportista || ''} onChange={e => set('transportista', e.target.value)} placeholder="Nombre" />
              <Input label="Placas" value={formData.placas || ''} onChange={e => set('placas', e.target.value)} placeholder="DGO-123-A" />
            </div>
            <AnimalSelector />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setShowForm(null)}>Cancelar</Button>
              <Button type="submit" variant="primary" disabled={selectedAnimals.length === 0}>Generar Guía</Button>
            </div>
          </form>
        </Card>
      )}

      {/* ── CONSTANCIA ZOOSANITARIA ─────────────────────────────────────────── */}
      {showForm === 'CONST' && esMVZ && (
        <Card padding="lg" className="mb-6">
          <div className="flex items-start justify-between mb-4">
            <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2"><ClipboardCheck size={18} className="text-blue-600" /> Nueva Constancia Zoosanitaria</h3>
            <Button variant="ghost" size="sm" icon={<X size={18} />} onClick={() => setShowForm(null)} />
          </div>
          <form onSubmit={handleConstancia} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select label="UPP *" value={formData.uppId || ''} onChange={e => set('uppId', e.target.value)} required>
                <option value="">Seleccionar...</option>{todasUpps.map((u: any) => <option key={u.id} value={u.id}>{u.nombre} ({u.claveUPP}) — {u.propietario?.nombre}</option>)}
              </Select>
              <Select label="Dictamen" value={formData.dictamen || 'FAVORABLE'} onChange={e => set('dictamen', e.target.value)}>
                <option value="FAVORABLE">Favorable</option><option value="NO_FAVORABLE">No Favorable</option><option value="PENDIENTE">Pendiente</option>
              </Select>
              <Input label="MVZ Nombre" value={formData.mvzNombre || ''} onChange={e => set('mvzNombre', e.target.value)} />
              <Input label="Cédula MVZ" value={formData.mvzCedula || ''} onChange={e => set('mvzCedula', e.target.value)} />
              <Input label="Observaciones" containerClassName="sm:col-span-2" value={formData.observaciones || ''} onChange={e => set('observaciones', e.target.value)} />
            </div>
            <AnimalSelector />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setShowForm(null)}>Cancelar</Button>
              <Button type="submit" variant="secondary" className={MVZ_BTN} disabled={selectedAnimals.length === 0}>Generar Constancia</Button>
            </div>
          </form>
        </Card>
      )}

      {/* ── SOLICITUD TB/BR ────────────────────────────────────────────────── */}
      {showForm === 'TB' && (
        <Card padding="lg" className="mb-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2"><Microscope size={18} className="text-emerald-600" /> Solicitud de Pruebas TB/BR</h3>
              <p className="text-xs text-slate-400 mt-0.5">Se incluirán automáticamente todos los animales activos de la UPP seleccionada</p>
            </div>
            <Button variant="ghost" size="sm" icon={<X size={18} />} onClick={() => setShowForm(null)} />
          </div>
          <form onSubmit={handleSolicitudTB} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select label="UPP *" value={formData.uppId || ''} onChange={e => set('uppId', e.target.value)} required>
              <option value="">Seleccionar...</option>
              {(esMVZ ? todasUpps : misUpps).map((u: any) => <option key={u.id} value={u.id}>{u.nombre} ({u.claveUPP}){u.propietario ? ` — ${u.propietario.nombre}` : ''}</option>)}
            </Select>
            <Select label="MVZ responsable" value={formData.mvzUsuarioId || ''} onChange={e => set('mvzUsuarioId', e.target.value)}>
              <option value="">Sin asignar</option>
              {mvzLista.map((m: any) => <option key={m.id} value={m.id}>{m.nombre} {m.apellidos}{m.cedulaProfesional ? ` — Céd. ${m.cedulaProfesional}` : ''}</option>)}
            </Select>
            <Select label="Motivo (Formato 2 — Checkbox)" value={formData.motivo_numero ?? ''} onChange={e => set('motivo_numero', e.target.value ? parseInt(e.target.value) : undefined)}>
              <option value="">Sin especificar</option>
              <option value="1">1 — Campaña oficial TB/BR</option>
              <option value="2">2 — Movimiento pecuario</option>
              <option value="3">3 — Exportación</option>
              <option value="4">4 — Control de foco</option>
              <option value="5">5 — Nuevos ingresos</option>
              <option value="6">6 — Diagnóstico</option>
              <option value="7">7 — Compra-venta</option>
              <option value="8">8 — Reposición de vientres</option>
              <option value="9">9 — Ganadería certificada</option>
              <option value="10">10 — Concurso/Exposición</option>
              <option value="11">11 — Pastoreo</option>
              <option value="12">12 — Certificación hato</option>
              <option value="13">13 — Semen/embriones</option>
              <option value="14">14 — Otro</option>
            </Select>
            <Input label="Fecha solicitada" type="date" value={formData.fechaSolicitada || ''} onChange={e => set('fechaSolicitada', e.target.value)} />
            <Input label="Observaciones" containerClassName="sm:col-span-2" value={formData.observaciones || ''} onChange={e => set('observaciones', e.target.value)} />
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setShowForm(null)}>Cancelar</Button>
              <Button type="submit" variant="primary">Crear Solicitud</Button>
            </div>
          </form>
        </Card>
      )}

      {/* ── PROGRAMACIÓN DE PRUEBAS — Formato 1 (genera PDF directo) ─────────── */}
      {showForm === 'PROG' && esMVZ && (
        <Card padding="lg" className="mb-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2"><CalendarClock size={18} className="text-blue-600" /> Programación de Pruebas — Formato 1</h3>
              <p className="text-xs text-slate-400 mt-0.5">Genera el PDF con la plantilla oficial • No guarda registro en el sistema</p>
            </div>
            <Button variant="ghost" size="sm" icon={<X size={18} />} onClick={() => setShowForm(null)} />
          </div>
          <form onSubmit={handleProgPruebas} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select label="UPP *" value={formData.uppId || ''} onChange={e => set('uppId', e.target.value)} required>
                <option value="">Seleccionar...</option>{todasUpps.map((u: any) => <option key={u.id} value={u.id}>{u.nombre} ({u.claveUPP}) — {u.propietario?.nombre}</option>)}
              </Select>
              <Input label="No. Solicitud" value={formData.num_solicitud || ''} onChange={e => set('num_solicitud', e.target.value)} />
              <Input label="DDR No." value={formData.ddr_no || ''} onChange={e => set('ddr_no', e.target.value)} placeholder="01" />
              <Input label="Motivo de Prueba" value={formData.motivo_prueba || ''} onChange={e => set('motivo_prueba', e.target.value)} placeholder="Campaña anual TB/BR..." />
              <Input label="Fecha de Prueba" type="date" value={formData.fecha_prueba || ''} onChange={e => set('fecha_prueba', e.target.value)} />
              <Input label="Hora de Inicio" type="time" value={formData.hora_inicio || ''} onChange={e => set('hora_inicio', e.target.value)} />
              <Input label="Nombre MVZ Aprobado" value={formData.nombre_mvz_aprobado || ''} onChange={e => set('nombre_mvz_aprobado', e.target.value)} />
              <Input label="Credencial MVZ" value={formData.credencial_mvz_aprobado || ''} onChange={e => set('credencial_mvz_aprobado', e.target.value)} />
              <Input label="Vigencia MVZ" type="date" value={formData.vigencia_mvz_aprobado || ''} onChange={e => set('vigencia_mvz_aprobado', e.target.value)} />
              <Input label="MVZ Supervisor" value={formData.nombre_mvz_supervisor || ''} onChange={e => set('nombre_mvz_supervisor', e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setShowForm(null)}>Cancelar</Button>
              <Button type="submit" variant="secondary" className={MVZ_BTN} icon={<FileText size={15} />} loading={generandoPDF === 'prog'}>Generar Formato 1 PDF</Button>
            </div>
          </form>
        </Card>
      )}

      {/* ── SOLICITUD DE EXPORTACIÓN (tabla de animales, genera PDF directo) ─── */}
      {showForm === 'EXP' && (
        <Card padding="lg" className="mb-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2"><Plane size={18} className="text-emerald-600" /> Solicitud de Exportación de Ganado</h3>
              <p className="text-xs text-slate-400 mt-0.5">Genera el PDF con la plantilla oficial • No guarda registro en el sistema</p>
            </div>
            <Button variant="ghost" size="sm" icon={<X size={18} />} onClick={() => setShowForm(null)} />
          </div>
          <form onSubmit={handleSolicitudExp} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input label="DDR No." value={formData.ddr_no || ''} onChange={e => set('ddr_no', e.target.value)} placeholder="01" />
              <Input label="Motivo" value={formData.motivo_prueba || ''} onChange={e => set('motivo_prueba', e.target.value)} placeholder="Exportación comercial" />
              <Input label="Fecha de Prueba" type="date" value={formData.fecha_prueba || ''} onChange={e => set('fecha_prueba', e.target.value)} />
              <Input label="Hora de Inicio" type="time" value={formData.hora_inicio || ''} onChange={e => set('hora_inicio', e.target.value)} />
              <Input label="Nombre MVZ Aprobado" value={formData.nombre_mvz_aprobado || ''} onChange={e => set('nombre_mvz_aprobado', e.target.value)} />
              <Input label="Credencial MVZ" value={formData.credencial_mvz_aprobado || ''} onChange={e => set('credencial_mvz_aprobado', e.target.value)} />
              <Input label="Observaciones" containerClassName="sm:col-span-2" value={formData.observaciones || ''} onChange={e => set('observaciones', e.target.value)} />
            </div>
            <AnimalSelector />
            <p className="text-xs text-slate-400">Selecciona hasta 10 animales. Las filas sin animal quedarán vacías en el documento.</p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setShowForm(null)}>Cancelar</Button>
              <Button type="submit" variant="primary" icon={<FileText size={15} />} loading={generandoPDF === 'exp'} disabled={selectedAnimals.length === 0}>Generar Solicitud PDF</Button>
            </div>
          </form>
        </Card>
      )}

      {/* ── COMPRAVENTA — Nuevo contrato ────────────────────────────────────── */}
      {showForm === 'CV' && (
        <Card padding="lg" className="mb-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-slate-900 flex items-center gap-2"><ShoppingCart size={18} className="text-emerald-600" /> Nuevo Contrato de Compraventa</h3>
              <p className="text-xs text-slate-400 mt-0.5">El contrato se envía al vendedor para aceptar, luego al MVZ para firmar</p>
            </div>
            <Button variant="ghost" size="sm" icon={<X size={18} />} onClick={() => setShowForm(null)} />
          </div>
          <form onSubmit={async e => {
            e.preventDefault(); setMsg(''); setError('');
            try {
              const res = await crearCompraventa(formData);
              setMsg(res.data.message);
              toast.success(res.data.message || 'Contrato creado');
              setShowForm(null); setFormData({}); fetchAll();
            } catch (err: any) { setError(err.response?.data?.error || 'Error'); }
          }} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select label="Animal a comprar *" value={formData.animalId || ''} onChange={e => set('animalId', e.target.value)} required>
                <option value="">Seleccionar animal...</option>
                {animales.map((a: any) => <option key={a.id} value={a.id}>{a.areteNacional} — {a.raza} {a.nombre ? `(${a.nombre})` : ''} | {a.sexo}</option>)}
              </Select>
              <Select label="Tu UPP destino (dónde lo recibirás)" value={formData.compradorUPPId || ''} onChange={e => set('compradorUPPId', e.target.value)}>
                <option value="">Seleccionar UPP...</option>
                {misUpps.map((u: any) => <option key={u.id} value={u.id}>{u.nombre} ({u.claveUPP})</option>)}
              </Select>
              <Select label="MVZ responsable *" value={formData.mvzUsuarioId || ''} onChange={e => set('mvzUsuarioId', e.target.value)} required>
                <option value="">Seleccionar MVZ...</option>
                {mvzLista.map((m: any) => <option key={m.id} value={m.id}>{m.nombre} {m.apellidos} {m.cedulaProfesional ? `— Céd. ${m.cedulaProfesional}` : ''}</option>)}
              </Select>
              <Input label="Precio por animal (MXN) *" type="number" min="0" step="0.01" value={formData.precioUnitario || ''} onChange={e => set('precioUnitario', e.target.value)} required placeholder="ej. 25000" />
              <Select label="Forma de pago" value={formData.formaPago || ''} onChange={e => set('formaPago', e.target.value)}>
                <option value="">Seleccionar...</option>
                <option>Transferencia bancaria</option><option>Efectivo</option><option>Cheque</option><option>Depósito bancario</option>
              </Select>
              <Input label="Fecha de celebración" type="date" value={formData.fechaCelebracion || ''} onChange={e => set('fechaCelebracion', e.target.value)} />
              <Input label="Lugar de celebración" value={formData.lugarCelebracion || ''} onChange={e => set('lugarCelebracion', e.target.value)} placeholder="Municipio, Durango" />
              <Input label="Fecha de entrega" type="date" value={formData.fechaEntrega || ''} onChange={e => set('fechaEntrega', e.target.value)} />
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">Cláusulas adicionales</label>
                <textarea
                  value={formData.clausulasAdicionales || ''} onChange={e => set('clausulasAdicionales', e.target.value)} rows={3}
                  placeholder="Condiciones especiales, garantías, etc."
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 placeholder:text-slate-400 resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setShowForm(null)}>Cancelar</Button>
              <Button type="submit" variant="primary" icon={<ShoppingCart size={15} />}>Crear borrador</Button>
            </div>
          </form>
        </Card>
      )}

      {/* ── MODAL: Vista previa formulario ──────────────────────────────────── */}
      <Modal
        open={!!viewForm}
        onClose={() => setViewForm(null)}
        title={viewForm ? (TIPOS[viewForm.tipo] || viewForm.tipo) : ''}
        size="lg"
        footer={viewForm && (
          <div className="flex flex-wrap gap-2 justify-end w-full">
            {['GUIA_REEMO', 'CERTIFICADO_ZOOSANITARIO'].includes(viewForm.tipo) && (
              <Button variant="secondary" icon={<Printer size={14} />} onClick={() => verPDF(viewForm.id)}>Ver / Imprimir PDF</Button>
            )}
            {viewForm.tipo === 'SOLICITUD_TB_BR' && (
              <>
                <Button variant="secondary" className={MVZ_BTN} icon={<FileText size={14} />} loading={generandoPDF === `f1_${viewForm.id}`} onClick={() => descargarF1(viewForm)}>Formato 1 — Programación</Button>
                <Button variant="secondary" className={AMBER_BTN} icon={<FileText size={14} />} onClick={() => { setViewForm(null); setMotiModal({ formulario: viewForm }); setMotiNumero(1); }}>Formato 2 — Solicitud</Button>
              </>
            )}
            {viewForm.estatus === 'BORRADOR' && viewForm.usuarioId === user?.id && (
              <>
                <Button variant="secondary" className={AMBER_BTN} icon={<Edit size={14} />} onClick={() => { setEditForm({ ...viewForm, datos: { ...viewForm.datos } }); setViewForm(null); }}>Editar</Button>
                <Button variant="secondary" className={MVZ_BTN} icon={<Send size={14} />} onClick={() => cambiarEstatus(viewForm.id, 'ENVIADO')}>Enviar a revisión</Button>
              </>
            )}
            {esAdmin && viewForm.estatus === 'ENVIADO' && (
              <>
                <Button variant="primary" icon={<CheckCircle size={14} />} onClick={() => cambiarEstatus(viewForm.id, 'APROBADO')}>Aprobar</Button>
                <Button variant="danger" icon={<XCircle size={14} />} onClick={() => cambiarEstatus(viewForm.id, 'RECHAZADO')}>Rechazar</Button>
              </>
            )}
            {viewForm.tipo === 'ACTA_NACIMIENTO' && viewForm.estatus === 'PENDIENTE_FIRMA' &&
              (user?.id === viewForm.datos?.mvzUsuarioId || user?.rol === 'ADMIN') && (
                <Button variant="primary" icon={<CheckCircle size={14} />} loading={generandoPDF === `acta_${viewForm.id}`} onClick={() => aprobarActa(viewForm.id)}>Firmar y generar PDF</Button>
            )}
            {viewForm.tipo === 'CONTRATO_COMPRAVENTA' && viewForm.estatus === 'BORRADOR' && viewForm.usuarioId === user?.id && (
              <Button variant="secondary" className={MVZ_BTN} icon={<Send size={14} />} loading={savingCV === viewForm.id} onClick={() => cvEnviar(viewForm.id)}>Enviar al vendedor</Button>
            )}
            {viewForm.tipo === 'CONTRATO_COMPRAVENTA' && viewForm.estatus === 'ENVIADO' &&
              (user?.id === viewForm.datos?.vendedorUsuarioId || user?.rol === 'ADMIN') && (
                <>
                  <Button variant="primary" icon={<CheckCircle size={14} />} loading={savingCV === viewForm.id} onClick={() => cvAceptar(viewForm.id)}>Aceptar</Button>
                  <Button variant="danger" icon={<XCircle size={14} />} onClick={() => { setViewForm(null); setRechazarModal({ id: viewForm.id }); }}>Rechazar</Button>
                </>
            )}
            {viewForm.tipo === 'CONTRATO_COMPRAVENTA' && viewForm.estatus === 'PENDIENTE_FIRMA' &&
              (user?.id === viewForm.datos?.mvzUsuarioId || user?.rol === 'ADMIN') && (
                <Button variant="secondary" className={MVZ_BTN} icon={<Edit size={14} />} onClick={() => { setViewForm(null); setMvzModal({ id: viewForm.id }); setMvzDatos({ cedulaMVZ: viewForm.datos?.mvzCedula || '' }); }}>Completar datos veterinarios</Button>
            )}
            {viewForm.tipo === 'CONTRATO_COMPRAVENTA' && viewForm.estatus === 'APROBADO' && (
              <Button variant="secondary" icon={<Printer size={14} />} loading={generandoPDF === `cv_${viewForm.id}`} onClick={() => cvGenerarPDF(viewForm.id, viewForm.folio)}>Generar PDF</Button>
            )}
            {viewForm.tipo === 'ACTA_NACIMIENTO' && viewForm.estatus === 'APROBADO' && (
              <Button variant="secondary" icon={<Printer size={14} />} loading={generandoPDF === `reimp_${viewForm.id}`} onClick={() => reimprimirActa(viewForm.id, viewForm.folio)}>Reimprimir PDF</Button>
            )}
          </div>
        )}
      >
        {viewForm && (
          <div>
            <div className="flex items-center gap-2 mb-4 flex-wrap">
              <span className="font-mono text-sm text-emerald-600">{viewForm.folio}</span>
              <Badge variant={ESTATUS_VARIANT[viewForm.estatus] || 'neutral'}>{viewForm.estatus}</Badge>
              <span className="text-xs text-slate-400">por {viewForm.usuario?.nombre} {viewForm.usuario?.apellidos}</span>
            </div>
            <div className="bg-slate-50 rounded-lg p-4 space-y-2 max-h-64 overflow-y-auto">
              {Object.entries((viewForm.datos || {}) as Record<string, any>)
                .filter(([k]) => !k.toLowerCase().endsWith('id') && !['tipo', 'folio', 'fechaEmision', 'fechaSolicitud'].includes(k))
                .map(([k, v]) => (
                  <div key={k} className="flex gap-2 text-xs">
                    <span className="font-medium text-slate-500 capitalize min-w-[120px]">{k.replace(/([A-Z])/g, ' $1')}:</span>
                    <span className="text-slate-800">{typeof v === 'boolean' ? (v ? 'Sí' : 'No') : Array.isArray(v) ? v.join(', ') : String(v ?? '—')}</span>
                  </div>
                ))}
            </div>
          </div>
        )}
      </Modal>

      {/* ── MODAL: Editar borrador ──────────────────────────────────────────── */}
      <Modal
        open={!!editForm}
        onClose={() => setEditForm(null)}
        title={editForm ? `Editar Borrador — ${editForm.folio}` : ''}
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditForm(null)}>Cancelar</Button>
            <Button variant="primary" onClick={guardarEdicion}>Guardar cambios</Button>
          </>
        }
      >
        {editForm && (
          <div className="space-y-3">
            {Object.entries(editForm.datos as Record<string, any>).filter(([k]) => !['tipo', 'folio', 'animales', 'fechaEmision', 'fechaSolicitud', 'requiereAprobacionDestino', 'estatusSanitarioOrigen'].includes(k)).map(([key, val]) => (
              <Input
                key={key}
                label={key.replace(/([A-Z])/g, ' $1')}
                value={typeof val === 'string' ? val : JSON.stringify(val)}
                onChange={e => setEditForm((prev: any) => ({ ...prev, datos: { ...prev.datos, [key]: e.target.value } }))}
              />
            ))}
          </div>
        )}
      </Modal>

      {/* ── MODAL: Seleccionar motivo para Formato 2 ────────────────────────── */}
      <Modal
        open={!!motiModal}
        onClose={() => setMotiModal(null)}
        title="Formato 2 — Motivo de Solicitud"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setMotiModal(null)}>Cancelar</Button>
            <Button variant="primary" icon={<FileText size={15} />} loading={generandoPDF.startsWith('f2_')} onClick={() => descargarF2(motiNumero)}>Generar PDF</Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 mb-4">
          Selecciona el número de motivo que aplica.<br />
          Se marcará en el formato; los demás quedarán en blanco.
        </p>
        <div className="grid grid-cols-7 gap-2">
          {Array.from({ length: 14 }, (_, i) => i + 1).map(n => (
            <button
              key={n}
              type="button"
              onClick={() => setMotiNumero(n)}
              className={cn('py-2 rounded-lg text-sm font-bold transition-colors', motiNumero === n ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700')}>
              {n}
            </button>
          ))}
        </div>
      </Modal>

      {/* ── MODAL: Rechazar contrato (vendedor) ─────────────────────────────── */}
      <Modal
        open={!!rechazarModal}
        onClose={() => setRechazarModal(null)}
        title="Rechazar contrato"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRechazarModal(null)}>Cancelar</Button>
            <Button
              variant="danger"
              loading={savingCV === rechazarModal?.id}
              onClick={() => {
                const motivo = (document.getElementById('motivo-rechazo') as HTMLTextAreaElement)?.value || '';
                if (rechazarModal) cvRechazar(rechazarModal.id, motivo);
              }}
            >
              Confirmar rechazo
            </Button>
          </>
        }
      >
        <label className="block text-sm font-medium text-slate-700 mb-1">Motivo del rechazo</label>
        <textarea
          id="motivo-rechazo" rows={3} placeholder="Ej. Precio no acordado, condiciones no aceptables..."
          className="w-full px-4 py-2.5 border border-slate-200 rounded-lg text-sm outline-none transition-colors focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 placeholder:text-slate-400 resize-none"
        />
      </Modal>

      {/* ── MODAL: MVZ completa datos veterinarios ───────────────────────────── */}
      <Modal
        open={!!mvzModal}
        onClose={() => setMvzModal(null)}
        title="Datos Veterinarios — Compraventa"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setMvzModal(null)}>Cancelar</Button>
            <Button variant="primary" icon={<CheckCircle size={14} />} loading={savingCV === mvzModal?.id} onClick={() => mvzModal && cvMvzGuardar(mvzModal.id)}>Guardar y aprobar</Button>
          </>
        }
      >
        <p className="text-xs text-slate-400 mb-4 -mt-1">Completa la información sanitaria del animal</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Núm. Certificado Zoosanitario" value={mvzDatos.numCertificado || ''} onChange={e => setMvzDatos((p: any) => ({ ...p, numCertificado: e.target.value }))} />
          <Input label="Fecha del Certificado" type="date" value={mvzDatos.fechaCertificado || ''} onChange={e => setMvzDatos((p: any) => ({ ...p, fechaCertificado: e.target.value }))} />
          <Select label="Resultado Prueba TB" value={mvzDatos.resultadoTB || ''} onChange={e => setMvzDatos((p: any) => ({ ...p, resultadoTB: e.target.value }))}>
            <option value="">Seleccionar...</option><option>Negativo</option><option>Positivo</option><option>Sospechoso</option>
          </Select>
          <Input label="Fecha Prueba TB" type="date" value={mvzDatos.fechaTB || ''} onChange={e => setMvzDatos((p: any) => ({ ...p, fechaTB: e.target.value }))} />
          <Select label="Resultado Prueba Brucelosis" value={mvzDatos.resultadoBR || ''} onChange={e => setMvzDatos((p: any) => ({ ...p, resultadoBR: e.target.value }))}>
            <option value="">Seleccionar...</option><option>Negativo</option><option>Positivo</option><option>Sospechoso</option>
          </Select>
          <Input label="Fecha Prueba Brucelosis" type="date" value={mvzDatos.fechaBR || ''} onChange={e => setMvzDatos((p: any) => ({ ...p, fechaBR: e.target.value }))} />
          <Input label="Cédula Profesional MVZ" value={mvzDatos.cedulaMVZ || ''} onChange={e => setMvzDatos((p: any) => ({ ...p, cedulaMVZ: e.target.value }))} />
          <Input label="Vigencia de credencial" type="date" value={mvzDatos.vigenciaMVZ || ''} onChange={e => setMvzDatos((p: any) => ({ ...p, vigenciaMVZ: e.target.value }))} />
        </div>
      </Modal>

      {/* ── TABLA DE FORMULARIOS ─────────────────────────────────────────────── */}
      <DataTable
        columns={columns}
        data={formularios}
        loading={loading}
        keyExtractor={f => f.id}
        emptyState={<EmptyState icon={FileText} title="No hay formularios" />}
        mobileCard={f => (
          <Card padding="md">
            <div className="flex items-start justify-between mb-2">
              <div>
                <p className="font-mono text-emerald-600 font-medium text-sm">{f.folio}</p>
                <p className="text-sm text-slate-700">{TIPOS[f.tipo] || f.tipo}</p>
              </div>
              <Badge variant={ESTATUS_VARIANT[f.estatus] || 'neutral'}>{f.estatus}</Badge>
            </div>
            <p className="text-xs text-slate-400 mb-3">{f.usuario?.nombre} {f.usuario?.apellidos} · {new Date(f.createdAt).toLocaleDateString('es-MX')}</p>
            <div className="pt-2 border-t border-slate-100">{renderAcciones(f)}</div>
          </Card>
        )}
      />
    </div>
  );
};
export default FormulariosPage;
