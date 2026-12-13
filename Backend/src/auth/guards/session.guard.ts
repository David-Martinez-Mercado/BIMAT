import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { fromNodeHeaders } from 'better-auth/node';
import { auth } from '../better-auth.config';
import { getRequest } from '../get-request';
import { AuthUser } from '../decorators/current-user.decorator';

/**
 * Reemplaza authMiddleware (middleware/auth.ts). A diferencia del JWT viejo, no decodifica
 * nada localmente — delega en Better Auth, que resuelve la cookie de sesión contra la BD
 * (sessions son server-side, no stateless).
 */
@Injectable()
export class SessionGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = getRequest(context);

    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (!session?.user) {
      throw new UnauthorizedException('No autenticado');
    }

    // session.user llega tipado como BetterAuth User genérico (sin conocer nuestros
    // additionalFields); se castea explícitamente al cruzar hacia nuestro propio AuthUser.
    type RawSessionUser = {
      id: string; email: string; name: string; apellidos: string; rol: string;
      estatus: string; esSuperAdmin: boolean; esPrimario: boolean;
    };
    const u = session.user as unknown as RawSessionUser;
    req.user = {
      id: u.id,
      email: u.email,
      // "name" es la clave conceptual de Better Auth (mapeada a la columna `nombre` vía
      // user.fields en better-auth.config.ts) — el mapeo de fields es transparente a nivel
      // de API, session.user sigue expuesto como `name`, no como `nombre`.
      nombre: u.name,
      apellidos: u.apellidos,
      rol: u.rol,
      estatus: u.estatus,
      esSuperAdmin: u.esSuperAdmin,
      esPrimario: u.esPrimario,
    } satisfies AuthUser;

    return true;
  }
}
