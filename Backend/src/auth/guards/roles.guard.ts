import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { getRequest } from '../get-request';

/**
 * Reemplaza requireRol (middleware/auth.ts:39-58). Debe correr después de SessionGuard
 * (que llena req.user). Preserva exactamente la regla "SUPER_ADMIN hereda todo lo que
 * ADMIN puede hacer".
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.get<string[]>(ROLES_KEY, context.getHandler());
    if (!required || required.length === 0) return true;

    const req = getRequest(context);
    const userRol: string | undefined = req.user?.rol;
    if (!userRol) {
      throw new ForbiddenException('No autenticado');
    }

    const effective = [...required];
    if (required.includes('ADMIN') && !required.includes('SUPER_ADMIN')) {
      effective.push('SUPER_ADMIN');
    }

    if (!effective.includes(userRol)) {
      throw new ForbiddenException(`Acceso denegado. Se requiere rol: ${required.join(' o ')}`);
    }

    return true;
  }
}
