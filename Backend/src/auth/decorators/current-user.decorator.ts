import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { getRequest } from '../get-request';

export interface AuthUser {
  id: string;
  email: string;
  nombre: string;
  apellidos: string;
  rol: string;
  estatus: string;
  esSuperAdmin: boolean;
  esPrimario: boolean;
}

export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext): AuthUser => {
  return getRequest(context).user;
});
