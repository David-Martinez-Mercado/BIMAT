import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/decorators/current-user.decorator';
import { BlockchainService } from '../blockchain/blockchain.service';
import { CreateEventoInput } from './dto/create-evento.input';
import { CreateEventoLoteInput } from './dto/create-evento-lote.input';

const ANIMAL_RESUMEN = {
  select: {
    id: true, areteNacional: true, nombre: true, raza: true,
    propietario: { select: { nombre: true, apellidos: true } },
    upp: { select: { claveUPP: true, nombre: true, municipio: true } },
  },
} as const;

const ANIMAL_RESUMEN_REACTOR = {
  select: {
    id: true, areteNacional: true, nombre: true, raza: true, estatusSanitario: true,
    propietario: { select: { nombre: true, apellidos: true, telefono: true } },
    upp: { select: { claveUPP: true, nombre: true, municipio: true } },
  },
} as const;

@Injectable()
export class EventosService {
  constructor(private readonly prisma: PrismaService, private readonly blockchain: BlockchainService) {}

  private async propietarioIdDe(usuarioId: string): Promise<string | null> {
    const prop = await this.prisma.propietario.findFirst({ where: { usuarioId }, select: { id: true } });
    return prop?.id ?? null;
  }

  async findAll(
    user: AuthUser,
    page = 1,
    limit = 50,
    animalId?: string,
    tipo?: string,
    resultado?: string,
    fechaDesde?: Date,
    fechaHasta?: Date,
  ) {
    const where: Prisma.EventoSanitarioWhereInput = {};

    if (user.rol === 'PRODUCTOR') {
      const miId = await this.propietarioIdDe(user.id);
      if (!miId) return { data: [], total: 0, pagina: 1, totalPaginas: 0 };
      where.animal = { propietarioId: miId };
    }

    if (animalId) where.animalId = animalId;
    if (tipo) where.tipo = tipo as Prisma.EventoSanitarioWhereInput['tipo'];
    if (resultado) where.resultado = resultado;
    if (fechaDesde || fechaHasta) {
      where.fecha = {};
      if (fechaDesde) where.fecha.gte = fechaDesde;
      if (fechaHasta) where.fecha.lte = fechaHasta;
    }

    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.eventoSanitario.findMany({
        where, skip, take: limit, include: { animal: ANIMAL_RESUMEN }, orderBy: { fecha: 'desc' },
      }),
      this.prisma.eventoSanitario.count({ where }),
    ]);

    return { data, total, pagina: page, totalPaginas: Math.ceil(total / limit) };
  }

  async findReactores(user: AuthUser) {
    const where: Prisma.EventoSanitarioWhereInput = {
      tipo: { in: ['PRUEBA_TB', 'PRUEBA_BR'] },
      resultado: 'POSITIVO',
    };

    if (user.rol === 'PRODUCTOR') {
      const miId = await this.propietarioIdDe(user.id);
      if (miId) where.animal = { propietarioId: miId };
    }

    return this.prisma.eventoSanitario.findMany({
      where,
      include: { animal: ANIMAL_RESUMEN_REACTOR },
      orderBy: { fecha: 'desc' },
    });
  }

  // ─── Mutations de escritura (diferidas hasta que BlockchainModule existiera) ──

  async create(input: CreateEventoInput) {
    const animal = await this.prisma.animal.findUnique({ where: { id: input.animalId } });
    if (!animal) throw new NotFoundException('Animal no encontrado');

    const evento = await this.prisma.eventoSanitario.create({
      data: { ...input, fecha: new Date(input.fecha), proximaFecha: input.proximaFecha ? new Date(input.proximaFecha) : undefined },
      include: { animal: { select: { id: true, areteNacional: true, nombre: true } } },
    });

    if ((input.tipo === 'PRUEBA_TB' || input.tipo === 'PRUEBA_BR') && input.resultado === 'POSITIVO') {
      await this.prisma.animal.update({ where: { id: input.animalId }, data: { estatusSanitario: 'REACTOR' } });
    }

    try {
      await this.blockchain.registrarPorId('evento', evento.id);
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : String(e);
      console.error('[blockchain] error registrar evento:', mensaje);
      await this.prisma.logIntegridad.create({
        data: { tipoAlerta: 'MANIPULACION', tipoRegistro: 'evento', referenciaId: evento.id, detalles: `Registro blockchain fallido al crear evento: ${mensaje}` },
      }).catch(() => undefined);
    }

    return evento;
  }

  async createLote(input: CreateEventoLoteInput) {
    const { animalIds, ...eventoData } = input;
    const eventos = await this.prisma.$transaction(
      animalIds.map((animalId) =>
        this.prisma.eventoSanitario.create({
          data: { ...eventoData, animalId, fecha: new Date(eventoData.fecha), proximaFecha: eventoData.proximaFecha ? new Date(eventoData.proximaFecha) : undefined },
        }),
      ),
    );
    return { mensaje: `${eventos.length} eventos creados exitosamente`, total: eventos.length };
  }

  async remove(id: string) {
    await this.prisma.eventoSanitario.delete({ where: { id } }).catch((error) => {
      if (error.code === 'P2025') throw new NotFoundException('Evento no encontrado');
      throw error;
    });
    return { mensaje: 'Evento eliminado' };
  }
}
