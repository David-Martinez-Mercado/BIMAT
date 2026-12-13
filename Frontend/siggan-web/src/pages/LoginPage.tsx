import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Shield, Eye, EyeOff } from 'lucide-react';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Badge, { BadgeVariant } from '../components/ui/Badge';
import Alert from '../components/ui/Alert';
import MallaDecorativa from '../components/MallaDecorativa';

const TEST_CREDENTIALS: { email: string; pass: string; rol: string; variant: BadgeVariant }[] = [
  { email: 'superadmin@siggan.mx', pass: 'super123', rol: 'SUPER_ADMIN', variant: 'primary' },
  { email: 'admin@siggan.mx', pass: 'admin123', rol: 'ADMIN', variant: 'info' },
  { email: 'mvz@siggan.mx', pass: 'mvz123', rol: 'MVZ', variant: 'success' },
  { email: 'juan@email.com', pass: 'prod123', rol: 'PRODUCTOR', variant: 'neutral' },
  { email: 'maria@email.com', pass: 'prod123', rol: 'PRODUCTOR', variant: 'neutral' },
  { email: 'pendiente@email.com', pass: 'pend123', rol: 'PENDIENTE', variant: 'warning' },
  // Ventanillas oficiales de los trámites multi-actor. Una por rol; el seed
  // crea además union.regional@ y juez.canatlan@, que comparten contraseña con
  // la de su rol y no se listan aquí para no alargar la tarjeta.
  { email: 'siniiga.durango@example.com', pass: 'siniiga123', rol: 'SINIIGA', variant: 'accent' },
  { email: 'union.durango@example.com', pass: 'union123', rol: 'UNIÓN GANADERA', variant: 'accent' },
  { email: 'juez.durango@example.com', pass: 'juez123', rol: 'JUEZ', variant: 'accent' },
];

const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await login(email, password);
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Credenciales incorrectas');
    } finally {
      setLoading(false);
    }
  };

  const fillCredentials = (e: string, p: string) => {
    setEmail(e);
    setPassword(p);
    setError('');
  };

  return (
    <div className="min-h-screen bg-stage text-white relative overflow-hidden">

      {/* Malla de balizas: la "M" de BIMAT. Solo en pantallas anchas, donde hay sitio. */}
      <MallaDecorativa
        className="hidden md:block absolute top-1/2 left-[-12%] -translate-y-1/2 w-[920px] max-w-none pointer-events-none"
        style={{
          maskImage: 'radial-gradient(circle at 50% 50%, #000 20%, transparent 68%)',
          WebkitMaskImage: 'radial-gradient(circle at 50% 50%, #000 20%, transparent 68%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-[1180px] min-h-screen px-5 py-10 lg:py-14 grid lg:grid-cols-[1.1fr_0.9fr] gap-10 lg:gap-16 items-center">

        {/* Identidad */}
        <section className="fade-up">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400 mb-5">
            Trazabilidad bovina · Durango
          </p>
          <h1 className="text-[64px] sm:text-[88px] lg:text-[112px] font-semibold leading-[0.92] tracking-display">
            BIMAT
          </h1>
          <p className="mt-6 max-w-md text-lg text-slate-300">
            Identidad biométrica por iris y trazabilidad verificable para ganado bovino.
          </p>
          <p className="mt-8 text-[11px] uppercase tracking-[0.2em] text-slate-500">
            Blockchain · Iris · Mesh · AI · Traceability
          </p>
        </section>

        {/* Acceso */}
        <section className="fade-up delay-100">
          <div className="bg-white text-slate-900 rounded-2xl p-7 border border-white/10">
            <h2 className="text-xl font-semibold text-slate-900 mb-5">Iniciar Sesión</h2>

            {error && (
              <Alert variant="danger" className="mb-5">{error}</Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                type="email"
                label="Correo electrónico"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                placeholder="correo@ejemplo.com"
              />

              <Input
                type={showPass ? 'text' : 'password'}
                label="Contraseña"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                icon={
                  <button type="button" onClick={() => setShowPass(p => !p)} aria-label={showPass ? 'Ocultar contraseña' : 'Mostrar contraseña'} className="pointer-events-auto text-slate-400 hover:text-slate-600 transition-colors">
                    {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                }
                iconPosition="right"
              />

              <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
                {loading ? 'Ingresando...' : 'Ingresar al Sistema'}
              </Button>
            </form>

            <div className="flex items-center gap-3 my-5">
              <div className="flex-1 h-px bg-slate-200" />
              <span className="text-xs text-slate-400">o</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            {/* Verificar Ganado — acceso público */}
            <Link to="/verificar" className="block">
              <Button variant="secondary" size="lg" icon={<Shield size={18} />} className="w-full">
                Verificar Ganado — Policía Ganadera
              </Button>
            </Link>
            <p className="text-center text-xs text-slate-500 mt-2">Acceso público · sin cuenta requerida</p>

            <div className="mt-5 text-center">
              <Link to="/registro" className="text-emerald-700 hover:text-emerald-800 text-sm font-medium transition-colors">
                ¿No tienes cuenta? <span className="underline">Regístrate aquí</span>
              </Link>
            </div>
          </div>

          {/* Credenciales de prueba */}
          <div className="mt-4 bg-stage-raised border border-white/10 rounded-2xl p-4 fade-up delay-300">
            <p className="text-slate-400 text-[11px] font-semibold mb-2 text-center uppercase tracking-[0.16em]">Credenciales de prueba</p>
            <div className="space-y-0.5">
              {TEST_CREDENTIALS.map(c => (
                <button
                  key={c.email}
                  onClick={() => fillCredentials(c.email, c.pass)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-white/5 transition-colors text-xs group">
                  <span className="text-slate-400 font-mono group-hover:text-white transition-colors">{c.email}</span>
                  <Badge variant={c.variant}>{c.rol}</Badge>
                </button>
              ))}
            </div>
          </div>
        </section>

      </div>
    </div>
  );
};

export default LoginPage;
