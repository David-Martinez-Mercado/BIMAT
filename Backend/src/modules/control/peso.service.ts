import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/decorators/current-user.decorator';
import { CreateRegistroPesoInput } from './dto/create-registro-peso.input';

const REGISTRADO_POR_RESUMEN = { select: { id: true, nombre: true, apellidos: true } } as const;

// Deliberadamente SIN BlockchainService: datos autoreportados por el productor,
// no verificados — no se registran en BlockchainSimulada.
@Injectable()
export class PesoService {
  constructor(private readonly prisma: PrismaService) {}

  private async propietarioIdDe(usuarioId: string): Promise<string | null> {
    const prop = await this.prisma.propietario.findFirst({ where: { usuarioId }, select: { id: true } });
    return prop?.id ?? null;
  }

  async assertAccesoAnimal(user: AuthUser, animalId: string) {
    const animal = await this.prisma.animal.findUnique({ where: { id: animalId } });
    if (!animal) throw new NotFoundException('Animal no encontrado');
    if (user.rol === 'PRODUCTOR') {
      const miId = await this.propietarioIdDe(user.id);
      if (animal.propietarioId !== miId) throw new ForbiddenException('No tienes acceso a este animal');
    }
    return animal;
  }

  async findAll(user: AuthUser, animalId: string, page = 1, limit = 50) {
    await this.assertAccesoAnimal(user, animalId);

    const where = { animalId, activo: true };
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.registroPeso.findMany({
        where, skip, take: limit, include: { registradoPor: REGISTRADO_POR_RESUMEN }, orderBy: { fecha: 'desc' },
      }),
      this.prisma.registroPeso.count({ where }),
    ]);

    return { data, total, pagina: page, totalPaginas: Math.ceil(total / limit) };
  }

  async registrar(user: AuthUser, input: CreateRegistroPesoInput) {
    await this.assertAccesoAnimal(user, input.animalId);

    const fecha = new Date(input.fecha);
    const ultimo = await this.prisma.registroPeso.findFirst({
      where: { animalId: input.animalId, activo: true },
      orderBy: { fecha: 'desc' },
    });

    const [registro] = await this.prisma.$transaction([
      this.prisma.registroPeso.create({
        data: { ...input, fecha, registradoPorId: user.id },
        include: { registradoPor: REGISTRADO_POR_RESUMEN },
      }),
      ...(!ultimo || fecha >= ultimo.fecha
        ? [this.prisma.animal.update({ where: { id: input.animalId }, data: { peso: input.peso } })]
        : []),
    ]);

    return registro;
  }

  async anular(user: AuthUser, id: string) {
    const registro = await this.prisma.registroPeso.findUnique({ where: { id } });
    if (!registro) throw new NotFoundException('Registro no encontrado');

    await this.assertAccesoAnimal(user, registro.animalId);
    if (registro.registradoPorId !== user.id && !['ADMIN', 'MVZ', 'SUPER_ADMIN'].includes(user.rol)) {
      throw new ForbiddenException('No puedes anular un registro que no capturaste');
    }

    await this.prisma.registroPeso.update({ where: { id }, data: { activo: false } });

    const nuevoUltimo = await this.prisma.registroPeso.findFirst({
      where: { animalId: registro.animalId, activo: true },
      orderBy: { fecha: 'desc' },
    });
    await this.prisma.animal.update({
      where: { id: registro.animalId },
      data: { peso: nuevoUltimo?.peso ?? null },
    });

    return { mensaje: 'Registro de peso anulado' };
  }
}
