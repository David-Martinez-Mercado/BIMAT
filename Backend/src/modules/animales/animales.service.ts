import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/decorators/current-user.decorator';
import { BlockchainService } from '../blockchain/blockchain.service';
import { FoliosService } from './folios.service';
import { CreateAnimalInput } from './dto/create-animal.input';
import { UpdateAnimalInput } from './dto/update-animal.input';
import { CambiarPropositoInput } from './dto/cambiar-proposito.input';
import { CambiarEstatusInput } from './dto/cambiar-estatus.input';

const PROPIETARIO_RESUMEN = { select: { id: true, nombre: true, apellidos: true } } as const;
const UPP_RESUMEN = { select: { id: true, claveUPP: true, nombre: true } } as const;

@Injectable()
export class AnimalesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly blockchain: BlockchainService,
    private readonly folios: FoliosService,
  ) {}

  private async propietarioIdDe(usuarioId: string): Promise<string | null> {
    const prop = await this.prisma.propietario.findFirst({ where: { usuarioId }, select: { id: true } });
    return prop?.id ?? null;
  }

  async findAll(
    user: AuthUser,
    page = 1,
    limit = 20,
    buscar?: string,
    raza?: string,
    sexo?: string,
    estatus?: string,
    uppId?: string,
    propietarioId?: string,
  ) {
    const where: Prisma.AnimalWhereInput = { activo: true };

    if (user.rol === 'PRODUCTOR') {
      const miId = await this.propietarioIdDe(user.id);
      if (!miId) return { data: [], total: 0, pagina: 1, totalPaginas: 0 };
      where.propietarioId = miId;
    } else if (propietarioId) {
      where.propietarioId = propietarioId;
    }

    if (buscar) {
      where.OR = [
        { areteNacional: { contains: buscar, mode: 'insensitive' } },
        { nombre: { contains: buscar, mode: 'insensitive' } },
        { rfidTag: { contains: buscar, mode: 'insensitive' } },
      ];
    }
    if (raza) where.raza = raza;
    if (sexo) where.sexo = sexo as Prisma.AnimalWhereInput['sexo'];
    if (estatus) where.estatusSanitario = estatus;
    if (uppId) where.uppId = uppId;

    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.animal.findMany({
        where,
        skip,
        take: limit,
        include: { propietario: PROPIETARIO_RESUMEN, upp: UPP_RESUMEN },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.animal.count({ where }),
    ]);

    return { data, total, pagina: page, totalPaginas: Math.ceil(total / limit) };
  }

  async findOne(id: string, user: AuthUser) {
    const animal = await this.prisma.animal.findUnique({
      where: { id },
      include: {
        propietario: true,
        upp: true,
        madre: { select: { id: true, areteNacional: true, nombre: true } },
        crias: { select: { id: true, areteNacional: true, nombre: true, sexo: true } },
      },
    });
    if (!animal) throw new NotFoundException('Animal no encontrado');

    if (user.rol === 'PRODUCTOR') {
      const miId = await this.propietarioIdDe(user.id);
      if (animal.propietarioId !== miId) throw new ForbiddenException('No tienes acceso a este animal');
    }
    return animal;
  }

  // GET /api/animales/arete/:arete — pública en el Express viejo (sin auth). Se mantiene
  // sin guard en el resolver.
  async findByArete(arete: string) {
    const animal = await this.prisma.animal.findFirst({
      where: { OR: [{ areteNacional: arete }, { areteExportacion: arete }] },
      include: {
        propietario: { select: { id: true, nombre: true, apellidos: true, municipio: true, telefono: true } },
        upp: { select: { id: true, claveUPP: true, nombre: true, municipio: true } },
      },
    });
    if (!animal) throw new NotFoundException('Animal no encontrado con ese arete');
    return animal;
  }

  // ─── Mutations de escritura (diferidas hasta que BlockchainModule existiera) ──

  async create(user: AuthUser, input: CreateAnimalInput) {
    let propietarioId: string;

    if (user.rol === 'PRODUCTOR') {
      const miId = await this.propietarioIdDe(user.id);
      if (!miId) throw new BadRequestException('No tienes un perfil de propietario vinculado');
      propietarioId = miId;

      const upp = await this.prisma.uPP.findFirst({ where: { id: input.uppId, propietarioId: miId } });
      if (!upp) throw new ForbiddenException('Esa UPP no te pertenece');
      if (upp.estatusAprobacion !== 'APROBADA') throw new ForbiddenException('Esta UPP todavía no ha sido aprobada por un administrador');
    } else {
      if (!input.propietarioId) throw new BadRequestException('propietarioId es requerido');
      propietarioId = input.propietarioId;

      const upp = await this.prisma.uPP.findUnique({ where: { id: input.uppId } });
      if (!upp) throw new BadRequestException('UPP no encontrada');
      if (upp.estatusAprobacion !== 'APROBADA') throw new ForbiddenException('Esta UPP todavía no ha sido aprobada');
    }

    const areteManual = input.areteNacional?.trim() || undefined;
    const areteExpManual = input.areteExportacion?.trim() || undefined;

    let areteNacional: string;
    let areteDelPool: { id: string; numero: string } | null = null;

    if (areteManual) {
      const existe = await this.prisma.animal.findFirst({ where: { areteNacional: areteManual } });
      if (existe) throw new ConflictException(`El arete nacional "${areteManual}" ya está registrado`);
      areteNacional = areteManual;
    } else {
      areteDelPool = await this.prisma.areteDisponible.findFirst({ where: { tipo: 'NACIONAL', asignado: false }, orderBy: { numero: 'asc' } });
      areteNacional = areteDelPool ? areteDelPool.numero : await this.folios.generarAreteNacional();
    }

    if (areteExpManual) {
      const existeExp = await this.prisma.animal.findFirst({ where: { areteExportacion: areteExpManual } });
      if (existeExp) throw new ConflictException(`El arete de exportación "${areteExpManual}" ya está registrado`);
    }

    const rfidTag = await this.folios.generarRFIDTag();
    const esExportacion = input.proposito === 'Exportación';

    const { propietarioId: _omit1, areteNacional: _omit2, areteExportacion: _omit3, ...data } = input;
    const animal = await this.prisma.animal.create({
      data: {
        ...data,
        fechaNacimiento: new Date(input.fechaNacimiento),
        areteNacional, rfidTag, propietarioId,
        ...(areteExpManual ? { areteExportacion: areteExpManual } : {}),
      },
      include: { propietario: PROPIETARIO_RESUMEN, upp: UPP_RESUMEN },
    });

    try {
      await this.blockchain.registrarPorId('animal', animal.id);
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : String(e);
      console.error('[blockchain] error registrar animal:', mensaje);
      await this.prisma.logIntegridad.create({
        data: { tipoAlerta: 'MANIPULACION', tipoRegistro: 'animal', referenciaId: animal.id, detalles: `Registro blockchain fallido al crear animal: ${mensaje}` },
      }).catch(() => undefined);
    }

    if (areteDelPool) {
      await this.prisma.areteDisponible.update({ where: { id: areteDelPool.id }, data: { asignado: true, animalId: animal.id } });
    }

    await this.prisma.historialArete.createMany({
      data: [
        { animalId: animal.id, tipoArete: 'NACIONAL', numeroArete: areteNacional, accion: 'ASIGNADO', motivo: areteManual ? 'Ingresado manualmente' : areteDelPool ? 'Asignado desde pool' : 'Generado automáticamente' },
        { animalId: animal.id, tipoArete: 'RFID', numeroArete: rfidTag, accion: 'ASIGNADO', motivo: 'Asignación automática' },
      ],
    });

    if (esExportacion && !areteExpManual) {
      const folio = `SOL-EXP-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 90000) + 10000)}`;
      await this.prisma.formulario.create({
        data: {
          tipo: 'SOLICITUD_ARETES_EXPORTACION', folio, estatus: 'ENVIADO', usuarioId: user.id,
          datos: {
            animalId: animal.id, areteAnimal: animal.areteNacional, razaAnimal: animal.raza, sexoAnimal: animal.sexo,
            uppId: animal.uppId, uppNombre: animal.upp.nombre, uppClave: animal.upp.claveUPP,
            propietarioNombre: `${animal.propietario.nombre} ${animal.propietario.apellidos}`,
            propietarioId: animal.propietarioId, propositoAnterior: null,
          },
        },
      });
      await this.prisma.alertaIoT.create({
        data: { tipo: 'EXPORTACION_PENDIENTE', mensaje: `Nueva solicitud de exportación para el animal ${animal.areteNacional}. Pendiente de asignar arete y aprobar.`, severidad: 'MEDIA', animalId: animal.id, leida: false },
      });
    }

    return { animal, solicitudExportacionPendiente: esExportacion && !areteExpManual };
  }

  async cambiarProposito(user: AuthUser, id: string, input: CambiarPropositoInput) {
    const animal = await this.prisma.animal.findUnique({ where: { id } });
    if (!animal) throw new NotFoundException('Animal no encontrado');

    if (user.rol === 'PRODUCTOR') {
      const miId = await this.propietarioIdDe(user.id);
      if (animal.propietarioId !== miId) throw new ForbiddenException('No tienes acceso a este animal');
    }

    if (input.proposito === 'Exportación' && !animal.areteExportacion) {
      const areteExpManual = input.areteExportacion?.trim();
      if (areteExpManual) {
        const existeExp = await this.prisma.animal.findFirst({ where: { areteExportacion: areteExpManual } });
        if (existeExp) throw new ConflictException(`El arete de exportación "${areteExpManual}" ya está registrado`);
        const actualizado = await this.prisma.animal.update({
          where: { id }, data: { proposito: input.proposito, areteExportacion: areteExpManual },
          include: { propietario: PROPIETARIO_RESUMEN, upp: UPP_RESUMEN },
        });
        return { mensaje: 'Propósito actualizado y arete de exportación asignado.', animal: actualizado, solicitudPendiente: false };
      }

      const solPendiente = await this.prisma.formulario.findFirst({
        where: { tipo: 'SOLICITUD_ARETES_EXPORTACION', estatus: { in: ['ENVIADO', 'BORRADOR'] }, datos: { path: ['animalId'], equals: animal.id } },
      });
      if (!solPendiente) {
        const folio = `SOL-EXP-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 90000) + 10000)}`;
        await this.prisma.formulario.create({
          data: {
            tipo: 'SOLICITUD_ARETES_EXPORTACION', folio, estatus: 'ENVIADO', usuarioId: user.id,
            datos: { animalId: animal.id, areteAnimal: animal.areteNacional, razaAnimal: animal.raza, sexoAnimal: animal.sexo, uppId: animal.uppId, propietarioId: animal.propietarioId, propositoAnterior: animal.proposito },
          },
        });
        await this.prisma.alertaIoT.create({
          data: { tipo: 'EXPORTACION_PENDIENTE', mensaje: `Solicitud de exportación para ${animal.areteNacional}. Pendiente de asignar arete y aprobación del admin.`, severidad: 'MEDIA', animalId: animal.id, leida: false },
        });
      }

      const actualizado = await this.prisma.animal.update({
        where: { id }, data: { proposito: input.proposito },
        include: { propietario: PROPIETARIO_RESUMEN, upp: UPP_RESUMEN },
      });
      return { mensaje: 'Solicitud de exportación creada. El admin asignará el arete cuando la apruebe.', animal: actualizado, solicitudPendiente: true };
    }

    const actualizado = await this.prisma.animal.update({
      where: { id }, data: { proposito: input.proposito },
      include: { propietario: PROPIETARIO_RESUMEN, upp: UPP_RESUMEN },
    });
    return { mensaje: 'Propósito actualizado', animal: actualizado };
  }

  // Solo MVZ/ADMIN — preservado vía @Roles() en el resolver, no aquí.
  async cambiarEstatus(id: string, input: CambiarEstatusInput) {
    const animal = await this.prisma.animal.findUnique({ where: { id } });
    if (!animal) throw new NotFoundException('Animal no encontrado');

    const actualizado = await this.prisma.animal.update({
      where: { id }, data: { estatusSanitario: input.estatusSanitario },
      include: { propietario: PROPIETARIO_RESUMEN, upp: UPP_RESUMEN },
    });
    await this.prisma.eventoSanitario.create({
      data: { animalId: id, tipo: 'INSPECCION', descripcion: `Cambio de estatus: ${animal.estatusSanitario} → ${input.estatusSanitario}`, fecha: new Date(), resultado: input.estatusSanitario, mvzResponsable: input.observaciones || undefined },
    });
    return { mensaje: `Estatus actualizado: ${animal.estatusSanitario} → ${input.estatusSanitario}`, animal: actualizado };
  }

  async update(user: AuthUser, id: string, input: UpdateAnimalInput) {
    if (user.rol === 'PRODUCTOR') {
      const animal = await this.prisma.animal.findUnique({ where: { id } });
      const miId = await this.propietarioIdDe(user.id);
      if (!animal || animal.propietarioId !== miId) throw new ForbiddenException('No tienes acceso a este animal');
    }

    if (input.uppId) {
      const upp = await this.prisma.uPP.findUnique({ where: { id: input.uppId } });
      if (!upp) throw new BadRequestException('UPP no encontrada');
      if (upp.estatusAprobacion !== 'APROBADA') throw new ForbiddenException('Esta UPP todavía no ha sido aprobada');
    }

    return this.prisma.animal.update({
      where: { id }, data: input,
      include: { propietario: PROPIETARIO_RESUMEN, upp: UPP_RESUMEN },
    }).catch((error) => {
      if (error.code === 'P2025') throw new NotFoundException('Animal no encontrado');
      throw error;
    });
  }

  async remove(id: string) {
    await this.prisma.animal.update({ where: { id }, data: { activo: false } }).catch((error) => {
      if (error.code === 'P2025') throw new NotFoundException('Animal no encontrado');
      throw error;
    });
    return { mensaje: 'Animal dado de baja correctamente' };
  }
}
