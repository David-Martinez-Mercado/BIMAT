import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/decorators/current-user.decorator';
import { CreateRegistroLecheInput } from './dto/create-registro-leche.input';
import { PesoService } from './peso.service';

const REGISTRADO_POR_RESUMEN = { select: { id: true, nombre: true, apellidos: true } } as const;

// Deliberadamente SIN BlockchainService: datos autoreportados por el productor,
// no verificados — no se registran en BlockchainSimulada.
@Injectable()
export class LecheService {
  constructor(private readonly prisma: PrismaService, private readonly acceso: PesoService) {}

  async findAll(user: AuthUser, animalId: string, fechaDesde?: Date, fechaHasta?: Date, page = 1, limit = 50) {
    await this.acceso.assertAccesoAnimal(user, animalId);

    const where: Prisma.RegistroLecheWhereInput = { animalId, activo: true };
    if (fechaDesde || fechaHasta) {
      where.fecha = {};
      if (fechaDesde) where.fecha.gte = fechaDesde;
      if (fechaHasta) where.fecha.lte = fechaHasta;
    }

    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.registroLeche.findMany({
        where, skip, take: limit, include: { registradoPor: REGISTRADO_POR_RESUMEN }, orderBy: { fecha: 'desc' },
      }),
      this.prisma.registroLeche.count({ where }),
    ]);

    return { data, total, pagina: page, totalPaginas: Math.ceil(total / limit) };
  }

  async registrar(user: AuthUser, input: CreateRegistroLecheInput) {
    await this.acceso.assertAccesoAnimal(user, input.animalId);

    return this.prisma.registroLeche.create({
      data: { ...input, fecha: new Date(input.fecha), registradoPorId: user.id },
      include: { registradoPor: REGISTRADO_POR_RESUMEN },
    }).catch((error) => {
      if (error.code === 'P2002') throw new ForbiddenException('Ya existe un registro de leche para ese animal, fecha y turno');
      throw error;
    });
  }

  async anular(user: AuthUser, id: string) {
    const registro = await this.prisma.registroLeche.findUnique({ where: { id } });
    if (!registro) throw new NotFoundException('Registro no encontrado');

    await this.acceso.assertAccesoAnimal(user, registro.animalId);
    if (registro.registradoPorId !== user.id && !['ADMIN', 'MVZ', 'SUPER_ADMIN'].includes(user.rol)) {
      throw new ForbiddenException('No puedes anular un registro que no capturaste');
    }

    await this.prisma.registroLeche.update({ where: { id }, data: { activo: false } });
    return { mensaje: 'Registro de leche anulado' };
  }
}
