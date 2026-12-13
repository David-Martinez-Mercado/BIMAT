import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/decorators/current-user.decorator';
import { TransferirInput } from './dto/transferir.input';
import { AgregarPoolInput } from './dto/agregar-pool.input';

const ANIMAL_RESUMEN_BUSQUEDA = {
  select: {
    id: true, areteNacional: true, nombre: true, raza: true, activo: true,
    propietario: { select: { nombre: true, apellidos: true } },
    upp: { select: { claveUPP: true, nombre: true } },
  },
} as const;

@Injectable()
export class AretesService {
  constructor(private readonly prisma: PrismaService) {}

  private async propietarioIdDe(usuarioId: string): Promise<string | null> {
    const prop = await this.prisma.propietario.findFirst({ where: { usuarioId }, select: { id: true } });
    return prop?.id ?? null;
  }

  historialDeAnimal(animalId: string) {
    return this.prisma.historialArete.findMany({ where: { animalId }, orderBy: { fecha: 'desc' } });
  }

  buscarPorNumero(numero: string) {
    return this.prisma.historialArete.findMany({
      where: { numeroArete: { contains: numero, mode: 'insensitive' } },
      include: { animal: ANIMAL_RESUMEN_BUSQUEDA },
      orderBy: { fecha: 'desc' },
    });
  }

  async transferir(user: AuthUser, input: TransferirInput) {
    const animal = await this.prisma.animal.findUnique({ where: { id: input.animalId } });
    if (!animal) throw new NotFoundException('Animal no encontrado');

    if (user.rol === 'PRODUCTOR') {
      const miId = await this.propietarioIdDe(user.id);
      if (animal.propietarioId !== miId) throw new ForbiddenException('Solo puedes transferir tus propios animales');
    }

    const [propietario, upp] = await Promise.all([
      this.prisma.propietario.findUnique({ where: { id: input.nuevoPropietarioId } }),
      this.prisma.uPP.findUnique({ where: { id: input.nuevaUppId } }),
    ]);
    if (!propietario) throw new NotFoundException('Nuevo propietario no encontrado');
    if (!upp) throw new NotFoundException('Nueva UPP no encontrada');

    const [, animalActualizado] = await this.prisma.$transaction([
      this.prisma.historialArete.create({
        data: {
          animalId: input.animalId, tipoArete: 'NACIONAL', numeroArete: animal.areteNacional,
          accion: 'TRANSFERIDO', motivo: input.motivo || `Transferido a ${propietario.nombre} ${propietario.apellidos}`,
        },
      }),
      this.prisma.animal.update({
        where: { id: input.animalId },
        data: { propietarioId: input.nuevoPropietarioId, uppId: input.nuevaUppId },
        include: {
          propietario: { select: { nombre: true, apellidos: true } },
          upp: { select: { claveUPP: true, nombre: true } },
        },
      }),
    ]);

    return animalActualizado;
  }

  // ─── Pool de aretes (ADMIN) ──────────────────────────────────────────────

  poolList(tipo?: string, soloDisponibles?: boolean) {
    const where: Prisma.AreteDisponibleWhereInput = {};
    if (tipo) where.tipo = tipo;
    if (soloDisponibles) where.asignado = false;
    return this.prisma.areteDisponible.findMany({ where, orderBy: { numero: 'asc' } });
  }

  async poolAgregar(input: AgregarPoolInput) {
    let lista: string[] = [];
    if (input.numeros?.length) {
      lista = input.numeros.map((n) => String(n).trim()).filter(Boolean);
    } else if (input.desde && input.hasta) {
      const d = parseInt(input.desde, 10);
      const h = parseInt(input.hasta, 10);
      if (isNaN(d) || isNaN(h) || d > h) throw new BadRequestException('Rango inválido');
      const pref = input.prefijo || (input.tipo === 'NACIONAL' ? 'MX10-' : 'EXP-MX-');
      for (let i = d; i <= h; i++) lista.push(`${pref}${String(i).padStart(7, '0')}`);
    }
    if (!lista.length) throw new BadRequestException('Proporciona numeros[] o rango desde/hasta');

    const creados = await this.prisma.areteDisponible.createMany({
      data: lista.map((n) => ({ numero: n, tipo: input.tipo, asignado: false })),
      skipDuplicates: true,
    });
    return { mensaje: `${creados.count} aretes agregados al pool`, tipo: input.tipo, total: lista.length };
  }

  async poolEliminar(id: string) {
    const a = await this.prisma.areteDisponible.findUnique({ where: { id } });
    if (!a) throw new NotFoundException('No encontrado');
    if (a.asignado) throw new BadRequestException('No se puede eliminar un arete ya asignado');
    await this.prisma.areteDisponible.delete({ where: { id } });
    return true;
  }

  // ─── Solicitudes de exportación (ADMIN) ─────────────────────────────────

  exportacionPendientes() {
    return this.prisma.formulario.findMany({
      where: { tipo: 'SOLICITUD_ARETES_EXPORTACION', estatus: { in: ['ENVIADO', 'BORRADOR'] } },
      orderBy: { createdAt: 'asc' },
      include: { usuario: { select: { nombre: true, apellidos: true, email: true } } },
    });
  }

  async exportacionAprobar(userId: string, formularioId: string, areteNumero?: string) {
    const formulario = await this.prisma.formulario.findUnique({ where: { id: formularioId } });
    if (!formulario || formulario.tipo !== 'SOLICITUD_ARETES_EXPORTACION') {
      throw new NotFoundException('Solicitud no encontrada');
    }
    if (!['ENVIADO', 'BORRADOR'].includes(formulario.estatus)) {
      throw new BadRequestException('Solicitud ya procesada');
    }

    const d = formulario.datos as Record<string, unknown>;

    let areteObj;
    if (areteNumero) {
      areteObj = await this.prisma.areteDisponible.findUnique({ where: { numero: areteNumero } });
      if (!areteObj) throw new NotFoundException(`Arete ${areteNumero} no está en el pool`);
      if (areteObj.asignado) throw new BadRequestException(`Arete ${areteNumero} ya está asignado`);
    } else {
      areteObj = await this.prisma.areteDisponible.findFirst({
        where: { tipo: 'EXPORTACION', asignado: false },
        orderBy: { numero: 'asc' },
      });
      if (!areteObj) throw new BadRequestException('No hay aretes de exportación disponibles en el pool');
    }

    await this.prisma.$transaction([
      this.prisma.animal.update({
        where: { id: d.animalId as string },
        data: { areteExportacion: areteObj.numero, proposito: 'Exportación' },
      }),
      this.prisma.areteDisponible.update({
        where: { id: areteObj.id },
        data: { asignado: true, animalId: d.animalId as string },
      }),
      this.prisma.formulario.update({
        where: { id: formulario.id },
        data: { estatus: 'APROBADO', datos: { ...d, areteAsignado: areteObj.numero, aprobadoPor: userId, aprobadoEn: new Date().toISOString() } },
      }),
      this.prisma.historialArete.create({
        data: { animalId: d.animalId as string, tipoArete: 'EXPORTACION', numeroArete: areteObj.numero, accion: 'ASIGNADO', motivo: `Solicitud aprobada por admin. Folio: ${formulario.folio}` },
      }),
    ]);

    await this.prisma.alertaIoT.create({
      data: {
        tipo: 'EXPORTACION_APROBADA',
        mensaje: `Tu solicitud de exportación para el animal ${d.areteAnimal} fue APROBADA. Arete de exportación asignado: ${areteObj.numero}`,
        severidad: 'MEDIA', animalId: d.animalId as string, leida: false,
      },
    });

    return { mensaje: 'Solicitud aprobada', areteAsignado: areteObj.numero };
  }

  async exportacionRechazar(formularioId: string, motivo?: string) {
    const formulario = await this.prisma.formulario.findUnique({ where: { id: formularioId } });
    if (!formulario || formulario.tipo !== 'SOLICITUD_ARETES_EXPORTACION') {
      throw new NotFoundException('Solicitud no encontrada');
    }
    const d = formulario.datos as Record<string, unknown>;

    await this.prisma.$transaction([
      this.prisma.animal.update({
        where: { id: d.animalId as string },
        data: { proposito: (d.propositoAnterior as string) || null },
      }),
      this.prisma.formulario.update({
        where: { id: formulario.id },
        data: { estatus: 'RECHAZADO', datos: { ...d, motivoRechazo: motivo || '', rechazadoEn: new Date().toISOString() } },
      }),
    ]);

    await this.prisma.alertaIoT.create({
      data: {
        tipo: 'EXPORTACION_RECHAZADA',
        mensaje: `Tu solicitud de exportación para el animal ${d.areteAnimal} fue RECHAZADA${motivo ? ': ' + motivo : ''}. El animal vuelve a su propósito anterior.`,
        severidad: 'MEDIA', animalId: d.animalId as string, leida: false,
      },
    });

    return true;
  }
}
