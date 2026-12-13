import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePropietarioInput } from './dto/create-propietario.input';
import { UpdatePropietarioInput } from './dto/update-propietario.input';

const CON_CONTEOS = { _count: { select: { animales: true, upps: true } } } as const;

function aPropietarioConConteo<T extends { _count: { animales: number; upps: number } }>(p: T) {
  const { _count, ...resto } = p;
  return { ...resto, totalAnimales: _count.animales, totalUpps: _count.upps };
}

@Injectable()
export class PropietariosService {
  constructor(private readonly prisma: PrismaService) {}

  async miPropietario(usuarioId: string) {
    const propietario = await this.prisma.propietario.findFirst({
      where: { usuarioId },
      include: CON_CONTEOS,
    });
    if (!propietario) throw new NotFoundException('No tienes un perfil de propietario asociado');
    return aPropietarioConConteo(propietario);
  }

  async findAll(buscar?: string, municipio?: string) {
    const where: Prisma.PropietarioWhereInput = {};
    if (buscar) {
      where.OR = [
        { nombre: { contains: buscar, mode: 'insensitive' } },
        { apellidos: { contains: buscar, mode: 'insensitive' } },
        { curp: { contains: buscar, mode: 'insensitive' } },
      ];
    }
    if (municipio) where.municipio = municipio;

    const propietarios = await this.prisma.propietario.findMany({
      where,
      include: CON_CONTEOS,
      orderBy: { nombre: 'asc' },
    });
    return propietarios.map(aPropietarioConConteo);
  }

  async findOne(id: string) {
    const propietario = await this.prisma.propietario.findUnique({ where: { id }, include: CON_CONTEOS });
    if (!propietario) throw new NotFoundException('Propietario no encontrado');
    return aPropietarioConConteo(propietario);
  }

  async create(input: CreatePropietarioInput) {
    const propietario = await this.prisma.propietario.create({ data: input, include: CON_CONTEOS });
    return aPropietarioConConteo(propietario);
  }

  async update(id: string, input: UpdatePropietarioInput) {
    const propietario = await this.prisma.propietario
      .update({ where: { id }, data: input, include: CON_CONTEOS })
      .catch((error) => {
        if (error.code === 'P2025') throw new NotFoundException('Propietario no encontrado');
        throw error;
      });
    return aPropietarioConConteo(propietario);
  }
}
