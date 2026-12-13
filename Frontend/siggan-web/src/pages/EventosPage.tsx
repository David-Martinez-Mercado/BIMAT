import React, { useEffect, useState } from 'react';
import { getEventos, getAnimales, createEvento, createEventoLote, getReactores } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Syringe, Plus, AlertTriangle, Filter, X, ClipboardList } from 'lucide-react';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge, { BadgeVariant } from '../components/ui/Badge';
import Alert from '../components/ui/Alert';
import Tabs from '../components/ui/Tabs';
import EmptyState from '../components/ui/EmptyState';
import DataTable, { DataTableColumn } from '../components/ui/DataTable';

const TIPOS = [
  { value: 'VACUNACION', label: '💉 Vacunación' }, { value: 'PRUEBA_TB', label: '🔬 Prueba TB' },
  { value: 'PRUEBA_BR', label: '🔬 Prueba BR' }, { value: 'DESPARASITACION', label: '💊 Desparasitación' },
  { value: 'TRATAMIENTO', label: '🩺 Tratamiento' }, { value: 'PESAJE', label: '⚖️ Pesaje' },
  { value: 'INSPECCION', label: '📋 Inspección' }, { value: 'OTRO', label: '📝 Otro' },
];
const tipoIcon: Record<string, string> = { VACUNACION:'💉', PRUEBA_TB:'🔬', PRUEBA_BR:'🔬', DESPARASITACION:'💊', TRATAMIENTO:'🩺', PESAJE:'⚖️', INSPECCION:'📋', OTRO:'📝' };
const RESULTADO_VARIANT: Record<string, BadgeVariant> = { POSITIVO: 'danger', NEGATIVO: 'success', APLICADA: 'info' };

const EventosPage: React.FC = () => {
  const { user } = useAuth();
  const esMVZ = user?.rol === 'MVZ' || user?.rol === 'ADMIN';
  const [eventos, setEventos] = useState<any[]>([]);
  const [reactores, setReactores] = useState<any[]>([]);
  const [animales, setAnimales] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtroTipo, setFiltroTipo] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [showLote, setShowLote] = useState(false);
  const [tab, setTab] = useState<'eventos' | 'reactores'>('eventos');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    animalId: '', tipo: 'VACUNACION', descripcion: '', fecha: new Date().toISOString().split('T')[0],
    resultado: '', mvzResponsable: '', cedulaMvz: '', lote: '', observaciones: '', pesoKg: '',
  });

  const [loteForm, setLoteForm] = useState({
    selectedIds: [] as string[], tipo: 'VACUNACION', descripcion: '', fecha: new Date().toISOString().split('T')[0],
    resultado: '', mvzResponsable: '', lote: '',
  });

  const fetchEventos = async () => {
    setLoading(true);
    try {
      const params: any = { limit: 50 };
      if (filtroTipo) params.tipo = filtroTipo;
      const [evRes, reactRes] = await Promise.all([getEventos(params), getReactores()]);
      setEventos(evRes.data.data || []);
      setReactores(reactRes.data || []);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  const fetchAnimales = async () => {
    try { const res = await getAnimales({ limit: 100 }); setAnimales(res.data.data || []); }
    catch (e) { console.error(e); }
  };

  useEffect(() => { fetchEventos(); }, [filtroTipo]);
  useEffect(() => { if (showForm || showLote) fetchAnimales(); }, [showForm, showLote]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setMsg('');
    try {
      const data = { ...form };
      if (form.tipo === 'PESAJE' && form.pesoKg) {
        data.resultado = `${form.pesoKg} kg`;
        data.descripcion = data.descripcion || `Pesaje en báscula: ${form.pesoKg} kg`;
      }
      await createEvento(data);
      setMsg('Evento registrado exitosamente');
      setShowForm(false);
      setForm({ animalId: '', tipo: 'VACUNACION', descripcion: '', fecha: new Date().toISOString().split('T')[0], resultado: '', mvzResponsable: '', cedulaMvz: '', lote: '', observaciones: '', pesoKg: '' });
      fetchEventos();
    } catch (err: any) { setError(err.response?.data?.error || 'Error al registrar'); }
  };

  const handleLoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setMsg('');
    if (loteForm.selectedIds.length === 0) { setError('Selecciona al menos un animal'); return; }
    try {
      const { selectedIds, ...data } = loteForm;
      await createEventoLote({ animalIds: selectedIds, ...data });
      setMsg(`Evento aplicado a ${selectedIds.length} animales`);
      setShowLote(false);
      setLoteForm({ selectedIds: [], tipo: 'VACUNACION', descripcion: '', fecha: new Date().toISOString().split('T')[0], resultado: '', mvzResponsable: '', lote: '' });
      fetchEventos();
    } catch (err: any) { setError(err.response?.data?.error || 'Error'); }
  };

  const toggleAnimal = (id: string) => setLoteForm(p => ({ ...p, selectedIds: p.selectedIds.includes(id) ? p.selectedIds.filter(x => x !== id) : [...p.selectedIds, id] }));
  const selectAll = () => setLoteForm(p => ({ ...p, selectedIds: p.selectedIds.length === animales.length ? [] : animales.map(a => a.id) }));

  const columns: DataTableColumn<any>[] = [
    { key: 'tipo', header: 'Tipo', render: ev => <span><span className="mr-1">{tipoIcon[ev.tipo]}</span>{ev.tipo.replace('_', ' ')}</span> },
    {
      key: 'animal', header: 'Animal', render: ev => (
        <div>
          <span className="font-mono text-sm text-emerald-600">{ev.animal?.areteNacional}</span>
          <span className="text-xs text-slate-400 block">{ev.animal?.nombre || ev.animal?.raza}</span>
        </div>
      )
    },
    { key: 'descripcion', header: 'Descripción', className: 'max-w-xs truncate', render: ev => ev.descripcion || '—' },
    {
      key: 'resultado', header: 'Resultado', render: ev => ev.resultado
        ? <Badge variant={RESULTADO_VARIANT[ev.resultado] || 'neutral'}>{ev.resultado}</Badge>
        : <span className="text-slate-300">—</span>
    },
    { key: 'mvz', header: 'MVZ', render: ev => ev.mvzResponsable || '—' },
    { key: 'fecha', header: 'Fecha', render: ev => <span className="text-slate-400">{new Date(ev.fecha).toLocaleDateString('es-MX')}</span> },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Eventos Sanitarios</h1>
        {esMVZ && (
          <div className="flex gap-2">
            <Button variant="secondary" icon={<Syringe size={18} />} className="text-blue-700 border-blue-200 bg-blue-50 hover:bg-blue-100" onClick={() => { setShowLote(true); setShowForm(false); }}>
              Vacunación en Lote
            </Button>
            <Button variant="primary" icon={<Plus size={18} />} onClick={() => { setShowForm(true); setShowLote(false); }}>
              Nuevo Evento
            </Button>
          </div>
        )}
      </div>

      {!esMVZ && <Alert variant="info">Solo los Médicos Veterinarios (MVZ) pueden registrar eventos sanitarios. Aquí puedes consultar el historial de tus animales.</Alert>}
      {msg && <Alert variant="success">{msg}</Alert>}
      {error && <Alert variant="danger">{error}</Alert>}

      <Tabs
        tabs={[
          { key: 'eventos', label: 'Todos los Eventos', icon: ClipboardList },
          { key: 'reactores', label: 'Reactores', icon: AlertTriangle, badge: reactores.length },
        ]}
        active={tab}
        onChange={k => setTab(k as 'eventos' | 'reactores')}
      />

      {/* Form individual - solo MVZ */}
      {showForm && esMVZ && (
        <Card padding="lg">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-slate-900">Registrar Evento Sanitario</h3>
            <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
          </div>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Select label="Animal *" value={form.animalId} onChange={e => setForm(p => ({ ...p, animalId: e.target.value }))} required>
              <option value="">Seleccionar...</option>
              {animales.map(a => <option key={a.id} value={a.id}>{a.areteNacional} — {a.nombre || a.raza}</option>)}
            </Select>
            <Select label="Tipo *" value={form.tipo} onChange={e => setForm(p => ({ ...p, tipo: e.target.value, resultado: '', pesoKg: '' }))}>
              {TIPOS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
            <Input label="Fecha *" type="date" value={form.fecha} onChange={e => setForm(p => ({ ...p, fecha: e.target.value }))} required />
            <Input label="Descripción" value={form.descripcion} onChange={e => setForm(p => ({ ...p, descripcion: e.target.value }))} placeholder={form.tipo === 'PESAJE' ? 'Pesaje en báscula' : 'Vacuna contra Brucela (RB51)'} />

            {form.tipo === 'PESAJE' ? (
              <Input label="Peso (kg) *" type="number" step="0.1" min="0" value={form.pesoKg} onChange={e => setForm(p => ({ ...p, pesoKg: e.target.value }))} required placeholder="450.5" />
            ) : (
              <Select label="Resultado" value={form.resultado} onChange={e => setForm(p => ({ ...p, resultado: e.target.value }))}>
                <option value="">Sin resultado</option><option value="APLICADA">Aplicada</option><option value="NEGATIVO">Negativo</option><option value="POSITIVO">Positivo</option>
              </Select>
            )}

            <Input label="MVZ Responsable" value={form.mvzResponsable} onChange={e => setForm(p => ({ ...p, mvzResponsable: e.target.value }))} />
            <Input label="Cédula MVZ" value={form.cedulaMvz} onChange={e => setForm(p => ({ ...p, cedulaMvz: e.target.value }))} />
            <Input label="Lote" value={form.lote} onChange={e => setForm(p => ({ ...p, lote: e.target.value }))} />
            <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>Cancelar</Button>
              <Button type="submit" variant="primary">Guardar</Button>
            </div>
          </form>
        </Card>
      )}

      {/* Form lote - solo MVZ */}
      {showLote && esMVZ && (
        <Card padding="lg" className="border-blue-200">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-blue-900">Evento en Lote</h3>
            <button onClick={() => setShowLote(false)} className="text-slate-400 hover:text-slate-600"><X size={20} /></button>
          </div>
          <form onSubmit={handleLoteSubmit}>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
              <Select label="Tipo *" value={loteForm.tipo} onChange={e => setLoteForm(p => ({ ...p, tipo: e.target.value }))}>
                {TIPOS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </Select>
              <Input label="Fecha *" type="date" value={loteForm.fecha} onChange={e => setLoteForm(p => ({ ...p, fecha: e.target.value }))} required />
              <Select label="Resultado" value={loteForm.resultado} onChange={e => setLoteForm(p => ({ ...p, resultado: e.target.value }))}>
                <option value="">Sin resultado</option><option value="APLICADA">Aplicada</option><option value="NEGATIVO">Negativo</option><option value="POSITIVO">Positivo</option>
              </Select>
              <Input label="Descripción" value={loteForm.descripcion} onChange={e => setLoteForm(p => ({ ...p, descripcion: e.target.value }))} />
              <Input label="MVZ" value={loteForm.mvzResponsable} onChange={e => setLoteForm(p => ({ ...p, mvzResponsable: e.target.value }))} />
              <Input label="Lote" value={loteForm.lote} onChange={e => setLoteForm(p => ({ ...p, lote: e.target.value }))} />
            </div>
            <div className="border border-slate-200 rounded-lg p-3 mb-4 max-h-64 overflow-y-auto">
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-slate-700">Seleccionados: <span className="text-blue-600">{loteForm.selectedIds.length}</span> de {animales.length}</label>
                <button type="button" onClick={selectAll} className="text-xs text-blue-600 hover:underline">{loteForm.selectedIds.length === animales.length ? 'Deseleccionar' : 'Seleccionar todos'}</button>
              </div>
              {animales.map(a => (
                <label key={a.id} className={`flex items-center gap-2 p-2 rounded-lg cursor-pointer text-sm ${loteForm.selectedIds.includes(a.id) ? 'bg-blue-50' : 'hover:bg-slate-50'}`}>
                  <input type="checkbox" checked={loteForm.selectedIds.includes(a.id)} onChange={() => toggleAnimal(a.id)} className="rounded accent-emerald-600" />
                  <span className="font-mono text-emerald-600">{a.areteNacional}</span>
                  <span className="text-slate-600">{a.nombre || a.raza}</span>
                  <span className="text-slate-400 text-xs ml-auto">{a.upp?.nombre}</span>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setShowLote(false)}>Cancelar</Button>
              <Button type="submit" variant="primary" disabled={loteForm.selectedIds.length === 0} className="bg-blue-600 hover:bg-blue-700 shadow-blue-600/20">
                Aplicar a {loteForm.selectedIds.length} animales
              </Button>
            </div>
          </form>
        </Card>
      )}

      {tab === 'eventos' ? (
        <>
          <Card padding="sm" className="flex items-center gap-3">
            <Filter size={18} className="text-slate-400 shrink-0" />
            <Select containerClassName="flex-1 sm:flex-none sm:w-64" value={filtroTipo} onChange={e => setFiltroTipo(e.target.value)}>
              <option value="">Todos los tipos</option>{TIPOS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
          </Card>
          <DataTable
            columns={columns}
            data={eventos}
            loading={loading}
            keyExtractor={ev => ev.id}
            emptyState={<EmptyState icon={Syringe} title="No hay eventos" />}
          />
        </>
      ) : (
        <div className="space-y-3">
          {reactores.length === 0 ? <EmptyState icon={AlertTriangle} title="No hay reactores" /> :
            reactores.map((r: any) => (
              <Card key={r.id} padding="lg" className="border-red-200">
                <div className="flex items-start justify-between flex-wrap gap-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1"><AlertTriangle size={16} className="text-red-500" /><span className="font-mono text-emerald-600 font-medium">{r.animal?.areteNacional}</span><span className="text-slate-600">{r.animal?.nombre} — {r.animal?.raza}</span></div>
                    <p className="text-sm text-slate-600">{r.tipo.replace('_', ' ')} — <span className="text-red-600 font-medium">POSITIVO</span></p>
                    <p className="text-sm text-slate-400">{new Date(r.fecha).toLocaleDateString('es-MX')}</p>
                  </div>
                  <div className="text-right text-sm">
                    <p className="text-slate-600">{r.animal?.propietario?.nombre} {r.animal?.propietario?.apellidos}</p>
                    <p className="text-slate-400">{r.animal?.upp?.nombre} — {r.animal?.upp?.municipio}</p>
                  </div>
                </div>
              </Card>
            ))}
        </div>
      )}
    </div>
  );
};
export default EventosPage;
