import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { registroAgricultor, registroMedico, uploadDocumento } from '../services/api';
import { CheckCircle, Upload, X, FileText, Eye, EyeOff, Wheat, Stethoscope } from 'lucide-react';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import Alert from '../components/ui/Alert';
import Badge from '../components/ui/Badge';
const municipiosDurango = ['Canatlán','Canelas','Coneto de Comonfort','Cuencamé','Durango','El Oro','Gómez Palacio','Guadalupe Victoria','Guanaceví','Hidalgo','Indé','Lerdo','Mapimí','Mezquital','Nombre de Dios','Nuevo Ideal','Ocampo','Pánuco de Coronado','Peñón Blanco','Poanas','Pueblo Nuevo','Rodeo','San Bernardo','San Dimas','San Juan de Guadalupe','San Juan del Río','San Luis del Cordero','San Pedro del Gallo','Santa Clara','Santiago Papasquiaro','Súchil','Tamazula','Tepehuanes','Tlahualilo','Topia','Vicente Guerrero'];

interface DocFile { file: File | null; name: string; }

const RegistroPage: React.FC = () => {
  const [tipoRegistro, setTipoRegistro] = useState<'agricultor' | 'medico' | null>(null);
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const [nombre, setNombre] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [telefono, setTelefono] = useState('');
  const [rfc, setRfc] = useState('');
  const [curp, setCurp] = useState('');
  const [direccion, setDireccion] = useState('');
  const [municipio, setMunicipio] = useState('');
  const [estado, setEstado] = useState('Durango');
  const [cedula, setCedula] = useState('');
  const [credSenasica, setCredSenasica] = useState('');
  const [vigencia, setVigencia] = useState('');
  const [ddr, setDdr] = useState('');

  const [docs, setDocs] = useState<Record<string, DocFile>>({
    INE: { file: null, name: '' }, EFIRMA_CER: { file: null, name: '' }, EFIRMA_KEY: { file: null, name: '' },
    REGISTRO_SAT: { file: null, name: '' }, DOCUMENTO_PROPIEDAD: { file: null, name: '' }, RECIBO_COMPROBANTE: { file: null, name: '' },
    CREDENCIAL_SENASICA: { file: null, name: '' }, CEDULA_PROFESIONAL: { file: null, name: '' },
  });
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const handleFileChange = (tipo: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setDocs(prev => ({ ...prev, [tipo]: { file, name: file.name } }));
  };
  const removeFile = (tipo: string) => {
    setDocs(prev => ({ ...prev, [tipo]: { file: null, name: '' } }));
    if (fileRefs.current[tipo]) fileRefs.current[tipo]!.value = '';
  };

  const docsRequeridos = tipoRegistro === 'agricultor'
    ? ['INE', 'EFIRMA_CER', 'EFIRMA_KEY', 'REGISTRO_SAT', 'DOCUMENTO_PROPIEDAD', 'RECIBO_COMPROBANTE']
    : ['INE', 'EFIRMA_CER', 'EFIRMA_KEY', 'CREDENCIAL_SENASICA', 'CEDULA_PROFESIONAL'];

  const docLabels: Record<string, string> = {
    INE: 'Identificación oficial (INE)', EFIRMA_CER: 'E.firma — Archivo .cer', EFIRMA_KEY: 'E.firma — Archivo .key',
    REGISTRO_SAT: 'Constancia de Situación Fiscal (SAT)', DOCUMENTO_PROPIEDAD: 'Documento de propiedad',
    RECIBO_COMPROBANTE: 'Comprobante de domicilio (agua/luz/predial)',
    CREDENCIAL_SENASICA: 'Credencial SENASICA', CEDULA_PROFESIONAL: 'Cédula Profesional',
  };
  const docAccept: Record<string, string> = {
    INE: '.pdf,.jpg,.jpeg,.png', EFIRMA_CER: '.cer', EFIRMA_KEY: '.key',
    REGISTRO_SAT: '.pdf,.jpg,.jpeg,.png', DOCUMENTO_PROPIEDAD: '.pdf,.jpg,.jpeg,.png',
    RECIBO_COMPROBANTE: '.pdf,.jpg,.jpeg,.png', CREDENCIAL_SENASICA: '.pdf,.jpg,.jpeg,.png', CEDULA_PROFESIONAL: '.pdf,.jpg,.jpeg,.png',
  };

  const validateStep2 = () => {
    if (!nombre || !apellidos || !email || !password || !telefono || !rfc) return 'Todos los campos son obligatorios';
    if (password.length < 6) return 'Contraseña mínimo 6 caracteres';
    if (password !== confirmPass) return 'Las contraseñas no coinciden';
    if (rfc.length < 12) return 'RFC mínimo 12 caracteres';
    if (tipoRegistro === 'agricultor' && (!curp || !direccion || !municipio)) return 'CURP, dirección y municipio obligatorios';
    if (tipoRegistro === 'agricultor' && curp.length !== 18) return 'CURP debe tener 18 caracteres';
    if (tipoRegistro === 'medico' && (!cedula || !credSenasica || !vigencia || !ddr)) return 'Cédula, SENASICA, vigencia y DDR obligatorios';
    return null;
  };
  const validateStep3 = () => {
    const f = docsRequeridos.filter(d => !docs[d].file);
    return f.length > 0 ? `Falta: ${f.map(d => docLabels[d]).join(', ')}` : null;
  };

  const handleSubmit = async () => {
    setLoading(true); setError('');
    try {
      const body: any = { email, password, nombre, apellidos, telefono, rfc };
      if (tipoRegistro === 'agricultor') Object.assign(body, { curp, direccion, municipio, estado });
      else Object.assign(body, { cedulaProfesional: cedula, credencialSenasica: credSenasica, vigenciaCredencial: vigencia, ddr });

      const res = tipoRegistro === 'agricultor' ? await registroAgricultor(body) : await registroMedico(body);
      const uid = res.data.usuario.id;
      for (const tipo of docsRequeridos) {
        if (docs[tipo].file) {
          await uploadDocumento(uid, docs[tipo].file!, tipo);
        }
      }
      setSuccess(true); setStep(4);
    } catch (err: any) { setError(err.response?.data?.error || 'Error al registrar'); }
    finally { setLoading(false); }
  };

  if (step === 1) return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8 fade-up"><h1 className="text-4xl font-bold text-white mb-2">BIMAT</h1><p className="text-emerald-300">Registro de usuario</p></div>
        <Card padding="lg" className="fade-up delay-100">
          <h2 className="text-lg font-bold text-slate-800 mb-2 text-center">¿Cómo deseas registrarte?</h2>
          <p className="text-sm text-slate-500 mb-6 text-center">Selecciona tu rol</p>
          <div className="space-y-4">
            <Card hoverable padding="md" onClick={() => { setTipoRegistro('agricultor'); setStep(2); }}>
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0"><Wheat size={22} className="text-emerald-600" /></div>
                <div><p className="font-bold text-slate-800">Agricultor / Productor</p><p className="text-xs text-slate-500">Propietario de ganado bovino</p></div>
              </div>
            </Card>
            <Card hoverable padding="md" onClick={() => { setTipoRegistro('medico'); setStep(2); }}>
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-lg bg-blue-50 flex items-center justify-center shrink-0"><Stethoscope size={22} className="text-blue-600" /></div>
                <div><p className="font-bold text-slate-800">Médico Veterinario</p><p className="text-xs text-slate-500">MVZ con cédula profesional</p></div>
              </div>
            </Card>
          </div>
          <div className="mt-6 text-center"><Link to="/login" className="text-emerald-600 hover:underline text-sm">← Volver al login</Link></div>
        </Card>
      </div>
    </div>
  );

  if (step === 4 && success) return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Card padding="lg" className="text-center fade-up">
          <CheckCircle size={64} className="text-emerald-500 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-slate-800 mb-2">¡Registro exitoso!</h2>
          <p className="text-slate-600 mb-6">Tu cuenta está <strong>pendiente de aprobación</strong> por un administrador.</p>
          <Alert variant="warning" title="Estado: PENDIENTE" className="mb-6 text-left">
            Un administrador revisará tus datos y documentos.
          </Alert>
          <Link to="/login"><Button variant="primary" size="lg">Ir al Login</Button></Link>
        </Card>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold text-white">BIMAT</h1>
          <p className="text-emerald-300 text-sm">Registro: {tipoRegistro === 'agricultor' ? '🌾 Agricultor' : '🩺 MVZ'}</p>
        </div>
        <div className="flex items-center justify-center gap-4 mb-6">
          {['Tipo', 'Datos', 'Documentos'].map((l, i) => (
            <div key={i} className="flex items-center gap-2">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${step > i+1 ? 'bg-emerald-500 text-white' : step === i+1 ? 'bg-white text-emerald-700' : 'bg-white/10 text-white/50'}`}>{i+1}</div>
              <span className={`text-xs ${step === i+1 ? 'text-white' : 'text-white/50'}`}>{l}</span>
              {i < 2 && <div className={`w-8 h-0.5 ${step > i+1 ? 'bg-emerald-400' : 'bg-white/20'}`} />}
            </div>
          ))}
        </div>
        <Card padding="lg">
          {error && <Alert variant="danger" className="mb-4">{error}</Alert>}

          {step === 2 && (<div>
            <h3 className="text-lg font-bold text-slate-800 mb-4">Datos personales</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input label="Nombre(s) *" value={nombre} onChange={e => setNombre(e.target.value)} />
              <Input label="Apellidos *" value={apellidos} onChange={e => setApellidos(e.target.value)} />
              <Input label="Email *" type="email" value={email} onChange={e => setEmail(e.target.value)} />
              <Input label="Teléfono *" value={telefono} onChange={e => setTelefono(e.target.value)} />
              <Input
                label="Contraseña *"
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                icon={
                  <button type="button" onClick={() => setShowPass(p => !p)} className="pointer-events-auto text-slate-400 hover:text-slate-600 transition-colors">
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                }
                iconPosition="right"
              />
              <Input label="Confirmar contraseña *" type="password" value={confirmPass} onChange={e => setConfirmPass(e.target.value)} />
              <Input label="RFC *" value={rfc} onChange={e => setRfc(e.target.value.toUpperCase())} maxLength={13} className="uppercase" />
              {tipoRegistro === 'agricultor' && (<>
                <Input label="CURP *" value={curp} onChange={e => setCurp(e.target.value.toUpperCase())} maxLength={18} className="uppercase" />
                <div className="md:col-span-2"><Input label="Dirección *" value={direccion} onChange={e => setDireccion(e.target.value)} /></div>
                <Select label="Municipio *" value={municipio} onChange={e => setMunicipio(e.target.value)}>
                  <option value="">Seleccionar...</option>
                  {municipiosDurango.map(m => <option key={m} value={m}>{m}</option>)}
                </Select>
                <Input label="Estado" value={estado} onChange={e => setEstado(e.target.value)} disabled className="bg-slate-50" />
              </>)}
              {tipoRegistro === 'medico' && (<>
                <Input label="No. Cédula Profesional *" value={cedula} onChange={e => setCedula(e.target.value)} />
                <Input label="No. Credencial SENASICA *" value={credSenasica} onChange={e => setCredSenasica(e.target.value)} />
                <Input label="Vigencia credencial *" type="date" value={vigencia} onChange={e => setVigencia(e.target.value)} />
                <Input label="D.D.R. *" value={ddr} onChange={e => setDdr(e.target.value)} placeholder="DDR 01 Durango" />
              </>)}
            </div>
            <div className="flex gap-3 mt-6">
              <Button variant="secondary" onClick={() => { setStep(1); setTipoRegistro(null); }}>← Atrás</Button>
              <Button variant="primary" className="flex-1" onClick={() => { const e = validateStep2(); if (e) setError(e); else { setError(''); setStep(3); } }}>Siguiente: Documentos →</Button>
            </div>
          </div>)}

          {step === 3 && (<div>
            <h3 className="text-lg font-bold text-slate-800 mb-2">Documentos requeridos</h3>
            <p className="text-sm text-slate-500 mb-4">PDF, JPG, PNG (máx. 10MB). E.firma: .cer y .key</p>
            <div className="space-y-3">
              {docsRequeridos.map(tipo => (
                <Card key={tipo} padding="sm" className={docs[tipo].file ? 'border-emerald-200 bg-emerald-50/50' : ''}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-700">{docLabels[tipo]}</p>
                      {docs[tipo].file ? (
                        <div className="flex items-center gap-2 mt-1">
                          <FileText size={14} className="text-emerald-600 shrink-0" />
                          <span className="text-xs text-emerald-700 truncate">{docs[tipo].name}</span>
                          <span className="text-[10px] text-slate-400 shrink-0">({(docs[tipo].file!.size / 1024).toFixed(0)} KB)</span>
                        </div>
                      ) : (
                        <Badge variant="danger" className="mt-1">Obligatorio</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {docs[tipo].file && (
                        <button onClick={() => removeFile(tipo)} className="text-red-400 hover:text-red-600 transition-colors"><X size={16} /></button>
                      )}
                      <Button variant={docs[tipo].file ? 'secondary' : 'ghost'} size="sm" icon={<Upload size={12} />} onClick={() => fileRefs.current[tipo]?.click()}>
                        {docs[tipo].file ? 'Cambiar' : 'Subir'}
                      </Button>
                    </div>
                  </div>
                  <input ref={(el) => { fileRefs.current[tipo] = el; }} type="file" accept={docAccept[tipo]} onChange={e => handleFileChange(tipo, e)} className="hidden" />
                </Card>
              ))}
            </div>
            <div className="flex gap-3 mt-6">
              <Button variant="secondary" onClick={() => setStep(2)}>← Atrás</Button>
              <Button
                variant="primary"
                className="flex-1"
                loading={loading}
                onClick={() => { const e = validateStep3(); if (e) setError(e); else { setError(''); handleSubmit(); } }}
              >
                {loading ? 'Registrando...' : 'Completar Registro'}
              </Button>
            </div>
          </div>)}
        </Card>
        <div className="text-center mt-4"><Link to="/login" className="text-white/60 hover:text-white text-sm">← Volver al login</Link></div>
      </div>
    </div>
  );
};
export default RegistroPage;
