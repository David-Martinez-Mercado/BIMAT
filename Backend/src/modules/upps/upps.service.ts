import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/decorators/current-user.decorator';
import { CreateUppInput } from './dto/create-upp.input';
import { UpdateUppInput } from './dto/update-upp.input';

const PROPIETARIO_RESUMEN = { select: { id: true, nombre: true, apellidos: true } } as const;

@Injectable()
export class UppsService {
  constructor(private readonly prisma: PrismaService) {}

  private async propietarioIdDe(usuarioId: string): Promise<string | null> {
    const prop = await this.prisma.propietario.findFirst({ where: { usuarioId }, select: { id: true } });
    return prop?.id ?? null;
  }

  async findAll(user: AuthUser, buscar?: string, municipio?: string, estatus?: string, propietarioId?: string) {
    const where: Prisma.UPPWhereInput = { activa: true };

    if (user.rol === 'PRODUCTOR') {
      const propId = await this.propietarioIdDe(user.id);
      if (!propId) return [];
      where.propietarioId = propId;
    } else if (propietarioId) {
      where.propietarioId = propietarioId;
    }

    if (buscar) {
      where.OR = [
        { claveUPP: { contains: buscar, mode: 'insensitive' } },
        { nombre: { contains: buscar, mode: 'insensitive' } },
      ];
    }
    if (municipio) where.municipio = municipio;
    if (estatus) where.estatusSanitario = estatus;

    const upps = await this.prisma.uPP.findMany({
      where,
      include: { propietario: PROPIETARIO_RESUMEN, _count: { select: { animales: true } } },
      orderBy: { nombre: 'asc' },
    });
    return upps.map(({ _count, ...upp }) => ({ ...upp, totalAnimales: _count.animales }));
  }

  async findOne(id: string) {
    const upp = await this.prisma.uPP.findUnique({ where: { id }, include: { propietario: true } });
    if (!upp) throw new NotFoundException('UPP no encontrada');
    return upp;
  }

  async create(user: AuthUser, input: CreateUppInput) {
    const { propietarioId: propietarioIdInput, ...data } = input;
    let propietarioId = propietarioIdInput;

    if (user.rol === 'PRODUCTOR') {
      const propId = await this.propietarioIdDe(user.id);
      if (!propId) throw new BadRequestException('No tienes un perfil de propietario vinculado');
      propietarioId = propId;
    } else if (!propietarioId) {
      throw new BadRequestException('propietarioId es requerido');
    }

    // Espejo del registro de usuarios: cuando un PRODUCTOR registra su propia UPP, queda
    // PENDIENTE hasta que un admin la apruebe. Si la crea un ADMIN/MVZ directamente (de parte
    // de un productor), no necesita ese paso — nace ya aprobada.
    const estatusAprobacion = user.rol === 'PRODUCTOR' ? 'PENDIENTE' : 'APROBADA';

    return this.prisma.uPP.create({
      data: { ...data, propietarioId, estatusAprobacion, loraNetworkKey: randomUUID() },
      include: { propietario: PROPIETARIO_RESUMEN },
    });
  }

  async update(id: string, input: UpdateUppInput) {
    return this.prisma.uPP.update({ where: { id }, data: input }).catch((error) => {
      if (error.code === 'P2025') throw new NotFoundException('UPP no encontrada');
      throw error;
    });
  }

  async uppsPendientes() {
    return this.prisma.uPP.findMany({
      where: { estatusAprobacion: 'PENDIENTE' },
      include: { propietario: PROPIETARIO_RESUMEN },
      orderBy: { createdAt: 'asc' },
    });
  }

  async aprobar(id: string) {
    const upp = await this.prisma.uPP.update({ where: { id }, data: { estatusAprobacion: 'APROBADA', motivoRechazo: null } }).catch((error) => {
      if (error.code === 'P2025') throw new NotFoundException('UPP no encontrada');
      throw error;
    });
    return { mensaje: `UPP "${upp.nombre}" aprobada correctamente` };
  }

  async rechazar(id: string, motivo?: string) {
    const upp = await this.prisma.uPP.update({ where: { id }, data: { estatusAprobacion: 'RECHAZADA', motivoRechazo: motivo ?? null } }).catch((error) => {
      if (error.code === 'P2025') throw new NotFoundException('UPP no encontrada');
      throw error;
    });
    return { mensaje: `UPP "${upp.nombre}" rechazada` };
  }
}
