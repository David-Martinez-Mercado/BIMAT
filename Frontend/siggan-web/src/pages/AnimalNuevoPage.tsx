import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createAnimal, getUPPs, getAnimales } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useUpp } from '../context/UppContext';
import { ArrowLeft, Save } from 'lucide-react';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Button from '../components/ui/Button';
import Alert from '../components/ui/Alert';

const RAZAS = ['Hereford', 'Angus', 'Charolais', 'Simmental', 'Brahman', 'Beefmaster', 'Brangus', 'Criollo', 'Holstein', 'Suizo'];
const COLORES = ['Negro', 'Rojo', 'Blanco', 'Pinto', 'Bayo', 'Colorado', 'Hosco', 'Gris', 'Amarillo', 'Manchado'];
const TIPOS_PARTO = ['Natural', 'Inducido', 'Cesárea', 'Distócico'];

const AnimalNuevoPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { selectedUppId } = useUpp();
  const esProductor = user?.rol === 'PRODUCTOR';
  const [upps, setUpps] = useState<any[]>([]);
  const [hembras, setHembras] = useState<any[]>([]);
  const [madreArete, setMadreArete] = useState('');
  const [madreSeleccionada, setMadreSeleccionada] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState({
    // Básicos
    nombre: '',
    raza: '',
    sexo: '',
    fechaNacimiento: '',
    horaNacimiento: '',
    color: '',
    pesoNacimiento: '',
    peso: '',
    condicionCorporal: '',
    proposito: '',
    uppId: selectedUppId || '',
    areteNacional: '',
    areteExportacion: '',
    // Genealogía
    madreId: '',
    areteNacionalPadre: '',
    razaPadre: '',
    tipoParto: '',
    esGemelar: '',
    numCriaCamada: '',
  });

  // Actualiza uppId cuando el contexto carga el selectedUppId (puede llegar después del render inicial)
  useEffect(() => {
    if (selectedUppId) setForm(prev => ({ ...prev, uppId: selectedUppId }));
  }, [selectedUppId]);

  useEffect(() => {
    getUPPs().then(r => setUpps(r.data)).catch(console.error);
    getAnimales({ limit: 500 }).then(r => {
      const todas = r.data?.data || r.data || [];
      setHembras(todas.filter((a: any) => a.sexo === 'HEMBRA'));
    }).catch(console.error);
  }, []);

  const handleMadreInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setMadreArete(val);
    const match = hembras.find(h => h.areteNacional === val.trim());
    if (match) {
      setMadreSeleccionada(match);
      setForm(prev => ({ ...prev, madreId: match.id }));
    } else {
      setMadreSeleccionada(null);
      setForm(prev => ({ ...prev, madreId: '' }));
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const data: any = {
        ...form,
        pesoNacimiento:   form.pesoNacimiento    ? parseFloat(form.pesoNacimiento)   : undefined,
        peso:             form.peso             ? parseFloat(form.peso)             : undefined,
        condicionCorporal: form.condicionCorporal ? parseFloat(form.condicionCorporal) : undefined,
        numCriaCamada:    form.numCriaCamada     ? parseInt(form.numCriaCamada)       : undefined,
        esGemelar:        form.esGemelar !== ''  ? form.esGemelar === 'true'          : undefined,
        nombre:           form.nombre            || undefined,
        color:            form.color             || undefined,
        proposito:        form.proposito         || undefined,
        horaNacimiento:   form.horaNacimiento     || undefined,
        madreId:          form.madreId            || undefined,
        areteNacionalPadre: form.areteNacionalPadre || undefined,
        razaPadre:        form.razaPadre          || undefined,
        tipoParto:        form.tipoParto          || undefined,
        areteNacional:    form.areteNacional      || undefined,
        areteExportacion: form.areteExportacion   || undefined,
      };
      const res = await createAnimal(data);
      setSuccess(`Animal registrado. Arete: ${res.data.areteNacional} | RFID: ${res.data.rfidTag}${res.data.areteExportacion ? ` | Exportación: ${res.data.areteExportacion}` : ''}`);
      setTimeout(() => navigate(`/animales/${res.data.id}`), 2000);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Error al registrar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto pb-20 sm:pb-0">
      <button onClick={() => navigate('/animales')} className="flex items-center gap-2 text-slate-500 hover:text-slate-700 mb-4 text-sm font-medium transition-colors">
        <ArrowLeft size={18} /> Volver
      </button>

      <Card padding="lg">
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Registrar Nuevo Animal</h1>
        <p className="text-sm text-slate-500 mb-6">Puedes ingresar el arete nacional manualmente o dejarlo vacío para que el sistema lo asigne automáticamente. El RFID siempre se genera automáticamente.</p>

        {error && <Alert variant="danger" className="mb-4" onClose={() => setError('')}>{error}</Alert>}
        {success && <Alert variant="success" className="mb-4">{success}</Alert>}

        <form onSubmit={handleSubmit} className="space-y-6">

          {/* ── SECCIÓN 1: Identificación ── */}
          <div>
            <h3 className="text-xs font-semibold text-slate-500 mb-3 uppercase tracking-wide">Identificación</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <Input
                label="Arete Nacional"
                name="areteNacional" value={form.areteNacional} onChange={handleChange}
                placeholder="Dejar vacío para asignación automática"
                hint="Si no se ingresa, el sistema asigna uno del pool o lo genera."
              />
            </div>
          </div>

          {/* ── SECCIÓN 2: Características ── */}
          <div>
            <h3 className="text-xs font-semibold text-slate-500 mb-3 uppercase tracking-wide">Características</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input label="Nombre" name="nombre" value={form.nombre} onChange={handleChange} placeholder="Nombre del animal" />
              <Select label="Raza *" name="raza" value={form.raza} onChange={handleChange} required>
                <option value="">Seleccionar...</option>
                {RAZAS.map(r => <option key={r} value={r}>{r}</option>)}
              </Select>
              <Select label="Sexo *" name="sexo" value={form.sexo} onChange={handleChange} required>
                <option value="">Seleccionar...</option>
                <option value="MACHO">Macho</option>
                <option value="HEMBRA">Hembra</option>
              </Select>
              <Input label="Fecha de Nacimiento *" type="date" name="fechaNacimiento" value={form.fechaNacimiento} onChange={handleChange} required />
              <Input label="Hora de Nacimiento" type="time" name="horaNacimiento" value={form.horaNacimiento} onChange={handleChange} />
              <Select label="Color" name="color" value={form.color} onChange={handleChange}>
                <option value="">Seleccionar...</option>
                {COLORES.map(c => <option key={c} value={c}>{c}</option>)}
              </Select>
              <Input label="Peso al Nacer (kg) — máx. 60" type="number" step="0.1" min="0" max="60" name="pesoNacimiento" value={form.pesoNacimiento} onChange={handleChange} placeholder="ej. 35.5" />
              <Input label="Peso Actual (kg)" type="number" step="0.5" name="peso" value={form.peso} onChange={handleChange} placeholder="ej. 450" />
              <Input label="Condición Corporal (1–5)" type="number" step="0.5" min="1" max="5" name="condicionCorporal" value={form.condicionCorporal} onChange={handleChange} placeholder="ej. 3.5" />
            </div>
          </div>

          {/* ── SECCIÓN 3: Ubicación y Propósito ── */}
          <div>
            <h3 className="text-xs font-semibold text-slate-500 mb-3 uppercase tracking-wide">Ubicación y Propósito</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="UPP *"
                name="uppId"
                value={form.uppId}
                onChange={handleChange}
                required
                hint={esProductor && form.uppId ? 'UPP activa — cambia en "Mis UPPs"' : undefined}
              >
                <option value="">Seleccionar UPP...</option>
                {upps.map((u: any) => (
                  <option key={u.id} value={u.id}>
                    {u.id === selectedUppId ? '★ ' : ''}{u.nombre} ({u.claveUPP}) — {u.municipio}
                  </option>
                ))}
              </Select>
              <Select label="Propósito" name="proposito" value={form.proposito} onChange={handleChange}>
                <option value="">Seleccionar...</option>
                <option value="Cría">Cría</option>
                <option value="Engorda">Engorda</option>
                <option value="Leche">Leche</option>
                <option value="Exportación">Exportación</option>
              </Select>
              {form.proposito === 'Exportación' && (
                <Input
                  label="Arete de Exportación"
                  name="areteExportacion" value={form.areteExportacion} onChange={handleChange}
                  placeholder="Código arete azul (opcional)"
                  hint="Si no se ingresa, se creará una solicitud pendiente de aprobación."
                />
              )}
            </div>
          </div>

          {/* ── SECCIÓN 4: Genealogía ── */}
          <div>
            <h3 className="text-xs font-semibold text-slate-500 mb-3 uppercase tracking-wide">Genealogía y Parto</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Madre */}
              <Input
                label="Arete de la Madre"
                list="hembras-list"
                value={madreArete}
                onChange={handleMadreInput}
                placeholder="Buscar por arete..."
                hint={madreSeleccionada ? `✓ Madre: ${madreSeleccionada.nombre || madreSeleccionada.areteNacional}` : undefined}
              />
              <datalist id="hembras-list">
                {hembras.map(h => (
                  <option key={h.id} value={h.areteNacional}>{h.areteNacional} — {h.raza} {h.nombre ? `(${h.nombre})` : ''}</option>
                ))}
              </datalist>
              <Input
                label="Raza de la Madre"
                value={madreSeleccionada?.raza || ''}
                readOnly
                placeholder="Se llena al seleccionar madre"
                className="bg-slate-50 text-slate-500"
              />
              {/* Padre */}
              <Input label="Arete del Padre" name="areteNacionalPadre" value={form.areteNacionalPadre} onChange={handleChange} placeholder="Núm. arete del padre" />
              <Select label="Raza del Padre" name="razaPadre" value={form.razaPadre} onChange={handleChange}>
                <option value="">Seleccionar...</option>
                {RAZAS.map(r => <option key={r} value={r}>{r}</option>)}
              </Select>
              <Select label="Tipo de Parto" name="tipoParto" value={form.tipoParto} onChange={handleChange}>
                <option value="">Seleccionar...</option>
                {TIPOS_PARTO.map(t => <option key={t} value={t}>{t}</option>)}
              </Select>
              <Select label="¿Es gemelar?" name="esGemelar" value={form.esGemelar} onChange={handleChange}>
                <option value="">No especificado</option>
                <option value="false">No</option>
                <option value="true">Sí</option>
              </Select>
              <Input label="Núm. Cría en Camada" type="number" min="1" name="numCriaCamada" value={form.numCriaCamada} onChange={handleChange} placeholder="ej. 1" />
            </div>
          </div>

          <div className="bg-slate-50 rounded-lg p-4 border border-slate-100">
            <p className="text-sm text-slate-600">
              <strong>Identificación:</strong> El RFID se genera automáticamente.
              {form.areteNacional ? ` Arete nacional: ${form.areteNacional} (ingresado manualmente).` : ' El arete nacional se asignará del pool o se generará si no se especifica.'}
              {form.proposito === 'Exportación' && (form.areteExportacion ? ` Arete de exportación: ${form.areteExportacion} (ingresado manualmente).` : ' Se creará una solicitud de arete de exportación pendiente.')}
            </p>
          </div>

          <div className="hidden sm:flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="secondary" onClick={() => navigate('/animales')}>Cancelar</Button>
            <Button type="submit" variant="primary" loading={loading} icon={<Save size={18} />}>Registrar Animal</Button>
          </div>
        </form>
      </Card>

      {/* Mobile sticky action bar */}
      <div className="sm:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 shadow-[var(--shadow-elevated)] p-3 flex gap-3 z-30">
        <Button type="button" variant="secondary" className="flex-1" onClick={() => navigate('/animales')}>Cancelar</Button>
        <Button type="button" variant="primary" className="flex-1" loading={loading} icon={<Save size={18} />} onClick={handleSubmit as any}>Registrar</Button>
      </div>
    </div>
  );
};

export default AnimalNuevoPage;
