import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { ShoppingCart, MapPin, Heart, CheckCircle, XCircle, FileText, ClipboardList, Weight, Calendar, Palette, Target } from 'lucide-react';
import { getMarketplace, getMisOfertas, ofertarAnimal, aceptarOferta, cancelarOferta, generarDocumentoPdf } from '../services/api';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge, { BadgeVariant } from '../components/ui/Badge';
import Alert from '../components/ui/Alert';
import Tabs from '../components/ui/Tabs';
import EmptyState from '../components/ui/EmptyState';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useToast } from '../context/ToastContext';

const ESTATUS_VARIANT: Record<string, BadgeVariant> = {
  PUBLICADO: 'info',
  CON_OFERTA: 'warning',
  TRANSFERIDA: 'success',
  CANCELADA: 'neutral',
};

type ConfirmAction = { type: 'comprar' | 'aceptar' | 'cancelar'; id: string } | null;

const MarketplacePage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const esProductor = user?.rol === 'PRODUCTOR';
  const [ofertas, setOfertas] = useState<any[]>([]);
  const [misOfertas, setMisOfertas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'catalogo' | 'mis-ofertas'>('catalogo');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const [generandoPDF, setGenerandoPDF] = useState(''); // ID de la oferta que se está generando

  const descargarCompraventa = async (oferta: any) => {
    if (!oferta.animalId || !oferta.compradorId) {
      setError('No se puede generar la compraventa: faltan datos del comprador'); return;
    }
    setGenerandoPDF(oferta.id);
    try {
      const res = await generarDocumentoPdf('compraventa', { animalId: oferta.animalId, compradorId: oferta.compradorId });
      if (!res.ok) {
        const e = await res.json().catch(() => ({ error: 'Error al generar PDF' }));
        setError(e.error || 'Error al generar el contrato'); return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `compraventa_${oferta.animal?.areteNacional || oferta.id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('Error al generar el contrato. Intenta de nuevo.');
    } finally {
      setGenerandoPDF('');
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const ofertasRes = await getMarketplace();
      setOfertas(ofertasRes.data || []);
      if (esProductor) {
        const misRes = await getMisOfertas();
        setMisOfertas(misRes.data || []);
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };
  useEffect(() => { fetchData(); }, []);

  const ejecutarAccion = async () => {
    if (!confirmAction) return;
    const { type, id } = confirmAction;
    setMsg(''); setError('');
    setConfirmLoading(true);
    try {
      const r = type === 'comprar' ? await ofertarAnimal(id, 0) : type === 'aceptar' ? await aceptarOferta(id) : await cancelarOferta(id);
      setMsg(r.data.message);
      toast.success(r.data.message || 'Acción realizada correctamente');
      fetchData();
    } catch (e: any) {
      setError(e.response?.data?.error || 'Error');
    } finally {
      setConfirmLoading(false);
      setConfirmAction(null);
    }
  };

  const CONFIRM_CONFIG: Record<string, { title: string; message: string; confirmLabel: string; danger?: boolean }> = {
    comprar: { title: 'Comprar animal', message: '¿Deseas comprar este animal al precio publicado?', confirmLabel: 'Comprar' },
    aceptar: { title: 'Aceptar oferta', message: 'El animal será transferido al comprador. ¿Continuar?', confirmLabel: 'Aceptar' },
    cancelar: { title: 'Cancelar oferta', message: '¿Deseas cancelar esta oferta/publicación?', confirmLabel: 'Cancelar oferta', danger: true },
  };

  const edad = (f: string) => {
    const y = Math.floor((Date.now() - new Date(f).getTime()) / (365.25*24*60*60*1000));
    const m = Math.floor(((Date.now() - new Date(f).getTime()) % (365.25*24*60*60*1000)) / (30.44*24*60*60*1000));
    return y > 0 ? `${y} año${y>1?'s':''} ${m} mes${m!==1?'es':''}` : `${m} meses`;
  };

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2"><ShoppingCart size={26} className="text-emerald-600" /> Marketplace</h1>
        <p className="text-slate-500 text-sm mt-1">Compra y venta de ganado entre productores</p>
      </div>

      {msg && <Alert variant="success" className="mb-4" onClose={() => setMsg('')}>{msg}</Alert>}
      {error && <Alert variant="danger" className="mb-4" onClose={() => setError('')}>{error}</Alert>}

      <Tabs
        className="mb-5"
        tabs={[
          { key: 'catalogo', label: 'Catálogo', icon: ShoppingCart, badge: ofertas.length },
          ...(esProductor ? [{ key: 'mis-ofertas', label: 'Mis Transacciones', icon: ClipboardList, badge: misOfertas.length }] : []),
        ]}
        active={tab}
        onChange={(k) => setTab(k as 'catalogo' | 'mis-ofertas')}
      />

      {loading ? (
        <div className="text-center py-12 text-slate-400 text-sm">Cargando...</div>
      ) : tab === 'catalogo' ? (
        ofertas.length === 0 ? (
          <EmptyState
            icon={ShoppingCart}
            title="No hay animales a la venta"
            description={esProductor ? 'Puedes poner a la venta desde el detalle de tus animales.' : undefined}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ofertas.map((o: any) => (
              <Card key={o.id} padding="none" hoverable className="overflow-hidden">
                <div className="bg-emerald-50 px-5 py-3 border-b border-emerald-100 flex items-center justify-between">
                  <span className="text-2xl font-bold text-emerald-700">${o.precioSolicitado?.toLocaleString('es-MX')}</span>
                  <Badge variant={o.animal?.estatusSanitario === 'SANO' ? 'success' : 'danger'}>{o.animal?.estatusSanitario}</Badge>
                </div>
                <div className="p-5">
                  <h3 className="font-bold text-slate-900">{o.animal?.nombre || 'Sin nombre'}</h3>
                  <p className="text-emerald-600 font-mono text-sm">{o.animal?.areteNacional}</p>
                  <div className="grid grid-cols-2 gap-2 mt-3 text-sm text-slate-600">
                    <span>{o.animal?.raza}</span>
                    <span>{o.animal?.sexo === 'MACHO' ? '♂ Macho' : '♀ Hembra'}</span>
                    <span className="flex items-center gap-1"><Weight size={13} className="text-slate-400" /> {o.animal?.peso ? `${o.animal.peso.toFixed(0)} kg` : '—'}</span>
                    <span className="flex items-center gap-1"><Calendar size={13} className="text-slate-400" /> {edad(o.animal?.fechaNacimiento)}</span>
                    {o.animal?.color && <span className="flex items-center gap-1"><Palette size={13} className="text-slate-400" /> {o.animal.color}</span>}
                    {o.animal?.proposito && <span className="flex items-center gap-1"><Target size={13} className="text-slate-400" /> {o.animal.proposito}</span>}
                  </div>
                  {o.descripcion && <p className="text-sm text-slate-500 mt-3 italic">"{o.descripcion}"</p>}
                  <div className="flex items-center gap-1 mt-3 text-xs text-slate-400">
                    <MapPin size={12} /> {o.vendedor?.municipio} — {o.vendedor?.nombre} {o.vendedor?.apellidos}
                  </div>
                  {esProductor && (
                    <Button variant="primary" className="w-full mt-4" icon={<Heart size={16} />} onClick={() => setConfirmAction({ type: 'comprar', id: o.id })}>
                      Comprar
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-3">
          {misOfertas.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No tienes transacciones" />
          ) : misOfertas.map((o: any) => (
            <Card key={o.id} padding="md">
              <div className="flex items-start justify-between flex-wrap gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="font-mono text-emerald-600 font-medium">{o.animal?.areteNacional}</span>
                    <span className="text-slate-600">{o.animal?.nombre} — {o.animal?.raza}</span>
                  </div>
                  <span className="font-bold text-emerald-700">${o.precioSolicitado?.toLocaleString('es-MX')}</span>
                  {o.comprador && <p className="text-sm text-slate-500 mt-1">Comprador: {o.comprador.nombre} {o.comprador.apellidos}</p>}
                  {o.vendedor && <p className="text-sm text-slate-500">Vendedor: {o.vendedor.nombre} {o.vendedor.apellidos}</p>}
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Badge variant={ESTATUS_VARIANT[o.estatus] || 'neutral'}>{o.estatus === 'TRANSFERIDA' ? 'VENDIDO' : o.estatus}</Badge>
                  {o.estatus === 'CON_OFERTA' && (
                    <div className="flex gap-2">
                      <Button variant="primary" size="sm" icon={<CheckCircle size={14} />} onClick={() => setConfirmAction({ type: 'aceptar', id: o.id })}>Aceptar</Button>
                      <Button variant="danger" size="sm" icon={<XCircle size={14} />} onClick={() => setConfirmAction({ type: 'cancelar', id: o.id })}>Rechazar</Button>
                    </div>
                  )}
                  {o.estatus === 'PUBLICADO' && (
                    <Button variant="ghost" size="sm" className="text-red-500 hover:bg-red-50" onClick={() => setConfirmAction({ type: 'cancelar', id: o.id })}>Cancelar venta</Button>
                  )}
                  {o.estatus === 'TRANSFERIDA' && (
                    <Button
                      variant="primary"
                      size="sm"
                      className="bg-emerald-700 hover:bg-emerald-800"
                      icon={<FileText size={13} />}
                      loading={generandoPDF === o.id}
                      onClick={() => descargarCompraventa(o)}
                    >
                      Contrato PDF
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!confirmAction}
        title={confirmAction ? CONFIRM_CONFIG[confirmAction.type].title : ''}
        message={confirmAction ? CONFIRM_CONFIG[confirmAction.type].message : ''}
        confirmLabel={confirmAction ? CONFIRM_CONFIG[confirmAction.type].confirmLabel : 'Confirmar'}
        danger={confirmAction ? CONFIRM_CONFIG[confirmAction.type].danger : false}
        loading={confirmLoading}
        onConfirm={ejecutarAccion}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
};
export default MarketplacePage;
