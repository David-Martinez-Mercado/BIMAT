import { ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';

/**
 * SessionGuard/RolesGuard/CurrentUser se reusan tanto en resolvers GraphQL como en
 * controllers REST (Fase 7/8: documentos, generar-documentos, biometria). Esta función
 * abstrae de cuál transporte vino la request para no duplicar guards por transporte.
 */
export function getRequest(context: ExecutionContext) {
  if (context.getType() === 'http') {
    return context.switchToHttp().getRequest();
  }
  return GqlExecutionContext.create(context).getContext().req;
}
