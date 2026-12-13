import bcrypt from 'bcrypt';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { createAuthMiddleware, APIError } from 'better-auth/api';
import { PrismaClient } from '@prisma/client';

// Better Auth necesita su propia instancia de PrismaClient en el momento de construir
// la config (se ejecuta antes de que Nest arme su árbol de inyección de dependencias).
// Convive sin problema con el PrismaClient de PrismaService — misma DATABASE_URL.
const prisma = new PrismaClient();

const MENSAJES_SUSPENSION: Record<string, string> = {
  TEMPORAL: 'Tu cuenta ha sido suspendida temporalmente',
  DEFINITIVO: 'Tu cuenta ha sido suspendida definitivamente',
};

// FRONTEND_URL admite varios origenes separados por coma: desde que la web se
// publica en Firebase Hosting hay que confiar a la vez en el localhost del
// desarrollo y en los dos dominios que Firebase asigna a cada proyecto
// (.web.app y .firebaseapp.com, ambos sirven la misma app). Con un solo valor
// habia que elegir, y el que quedara fuera recibia 403 al iniciar sesion.
export const origenesConfiables = (process.env.FRONTEND_URL || 'http://localhost:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: 'postgresql' }),

  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL || `http://localhost:${process.env.NEST_PORT || 4000}`,
  trustedOrigins: origenesConfiables,

  user: {
    modelName: 'usuario',
    fields: {
      name: 'nombre',
    },
    additionalFields: {
      apellidos: { type: 'string', required: true },
      rol: { type: 'string', required: true, defaultValue: 'PRODUCTOR' },
      estatus: { type: 'string', required: true, defaultValue: 'PENDIENTE' },
      activo: { type: 'boolean', required: false, defaultValue: true },
      telefono: { type: 'string', required: false },
      rfc: { type: 'string', required: false },
      curp: { type: 'string', required: false },
      direccion: { type: 'string', required: false },
      municipio: { type: 'string', required: false },
      estado: { type: 'string', required: false, defaultValue: 'Durango' },
      cedulaProfesional: { type: 'string', required: false },
      credencialSenasica: { type: 'string', required: false },
      vigenciaCredencial: { type: 'date', required: false },
      ddr: { type: 'string', required: false },
      creadoPorId: { type: 'string', required: false },
      esSuperAdmin: { type: 'boolean', required: false, defaultValue: false },
      esPrimario: { type: 'boolean', required: false, defaultValue: false },
      motivoSuspension: { type: 'string', required: false },
      tipoSuspension: { type: 'string', required: false },
      suspendidoAt: { type: 'date', required: false },
      suspendidoPorId: { type: 'string', required: false },
    },
  },

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
    // Compatibilidad con los hashes bcrypt ya existentes (creados por routes/auth.ts) —
    // evita forzar un reset de contraseña para los usuarios existentes en el cutover.
    password: {
      hash: (password: string) => bcrypt.hash(password, 10),
      verify: ({ hash, password }: { hash: string; password: string }) => bcrypt.compare(password, hash),
    },
  },

  databaseHooks: {
    user: {
      create: {
        // Replica routes/auth.ts: todo registro público (agricultor o médico) nace PENDIENTE.
        // El rol específico (PRODUCTOR/MVZ) lo decide el resolver antes de llamar a signUp,
        // pasándolo como additionalField — aquí solo se fuerza el estatus, nunca confiar en
        // el cliente para esto.
        before: async (user) => {
          return { data: { ...user, estatus: 'PENDIENTE' } };
        },
      },
    },
    session: {
      create: {
        // Defensa autoritativa: bloquea CUALQUIER creación de sesión para una cuenta
        // PENDIENTE/SUSPENDIDA, sin importar el camino que la origine. El hook de abajo
        // (hooks.before en '/sign-in/email') da un mensaje más específico en el login
        // normal, pero por sí solo NO cubre emailAndPassword.autoSignIn — que crea sesión
        // automáticamente justo después de signUp y no pasa por ese path. Sin este hook,
        // un usuario recién auto-registrado (PENDIENTE) quedaría con sesión válida.
        before: async (session) => {
          const usuario = await prisma.usuario.findUnique({ where: { id: session.userId } });
          if (!usuario) return;
          if (usuario.estatus !== 'ACTIVO') return false;
        },
      },
    },
  },

  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== '/sign-in/email') return;

      const email = ctx.body?.email as string | undefined;
      if (!email) return;

      const usuario = await prisma.usuario.findUnique({ where: { email } });
      if (!usuario) return; // credenciales inválidas: que Better Auth responda su error genérico

      if (usuario.estatus === 'PENDIENTE') {
        throw new APIError('FORBIDDEN', {
          message: 'Tu cuenta está pendiente de aprobación por un administrador',
        });
      }
      if (usuario.estatus === 'SUSPENDIDO_TEMPORAL' || usuario.estatus === 'SUSPENDIDO_DEFINITIVO') {
        throw new APIError('FORBIDDEN', {
          message: MENSAJES_SUSPENSION[usuario.tipoSuspension ?? 'TEMPORAL'],
          motivo: usuario.motivoSuspension ?? undefined,
        });
      }
    }),
  },

  advanced: {
    // localhost:3000 (frontend) y localhost:<puerto-backend> son same-site (mismo dominio
    // registrable, distinto puerto) → SameSite=Lax alcanza en dev.
    //
    // Con la web publicada en Firebase Hosting y el backend detrás de un túnel, ya NO es
    // así: son dominios registrables distintos (siggan-5e6ba.web.app vs el .ts.net del
    // túnel), la petición es cross-site y el navegador solo manda la cookie si es
    // SameSite=None; Secure. Sin esto el login responde 200 y todo parece bien, pero el
    // navegador descarta la cookie en silencio y la siguiente petición sale sin sesión —
    // se ve como "inicié sesión y me volvió a sacar".
    //
    // Va detrás de una bandera porque Secure exige HTTPS: sirve para el despliegue, no
    // para el `npm start` local por http.
    useSecureCookies: process.env.SECURE_COOKIES === 'true' || process.env.COOKIES_CROSS_SITE === 'true',
    ...(process.env.COOKIES_CROSS_SITE === 'true'
      ? { defaultCookieAttributes: { sameSite: 'none' as const, secure: true } }
      : {}),
  },
});
