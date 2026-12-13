import { ArgumentsHost, Catch, ConflictException, ExceptionFilter, NotFoundException } from '@nestjs/common';
import { GqlExceptionFilter } from '@nestjs/graphql';
import { Prisma } from '@prisma/client';

/**
 * Red de seguridad transversal — espejo de middleware/errorHandler.ts (P2002→409,
 * P2025→404). La mayoría de los services ya mapean estos códigos explícitamente
 * (ver .catch() en cada mutation), pero este filtro cubre cualquier ruta que no lo
 * haga, evitando que un error crudo de Prisma se filtre como 500 genérico.
 */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter, GqlExceptionFilter {
  catch(exception: Prisma.PrismaClientKnownRequestError, _host: ArgumentsHost) {
    if (exception.code === 'P2002') {
      throw new ConflictException('Ya existe un registro con ese valor único');
    }
    if (exception.code === 'P2025') {
      throw new NotFoundException('Registro no encontrado');
    }
    throw exception;
  }
}
