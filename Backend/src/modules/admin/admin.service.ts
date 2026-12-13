import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/decorators/current-user.decorator';
import { SuspenderInput } from './dto/suspender.input';
import { CrearAdminInput } from './dto/crear-admin.input';

const USUARIO_SELECT_PENDIENTES = {
  id: true, email: true, nombre: true, apellidos: true, rol: true,
  telefono: true, rfc: true, curp: true, direccion: true, municipio: true,
  cedulaProfesional: true, credencialSenasica: true, vigenciaCredencial: true, ddr: true,
  createdAt: true, estatus: true, esSuperAdmin: true, esPrimario: true,
  documentos: { select: { id: true, tipo: true, nombreArchivo: true, createdAt: true } },
} as const;

const USUARIO_SELECT_LISTA = {
  id: true, email: true, nombre: true, apellidos: true, rol: true,
  telefono: true, rfc: true, curp: true, municipio: true, estatus: true,
  esSuperAdmin: true, esPrimario: true, createdAt: true,
  cedulaProfesional: true, credencialSenasica: true, ddr: true,
  motivoSuspension: true, tipoSuspension: true, suspendidoAt: true,
  documentos: { select: { id: true, tipo: true, nombreArchivo: true, createdAt: true } },
} as const;

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  // Las cuentas creadas directamente por un admin (crearAdmin/crearSuperAdmin) no pasan
  // por el flujo signUpEmail de Better Auth, así que no generan su Account de credenciales
  // automáticamente — hay que crearla a mano, igual que el backfill de la Fase 1.
  private async crearCuentaCredencial(usuarioId: string, passwordHash: string) {
    await this.prisma.account.create({
      data: { id: randomUUID(), userId: usuarioId, providerId: 'credential', accountId: usuarioId, password: passwordHash },
    });
  }

  pendientes() {
    return this.prisma.usuario.findMany({
      where: { estatus: 'PENDIENTE' },
      select: USUARIO_SELECT_PENDIENTES,
      orderBy: { createdAt: 'desc' },
    });
  }

  findAll(rol?: string, estatus?: string, buscar?: string) {
    const where: Prisma.UsuarioWhereInput = {};
    if (rol) where.rol = rol as Prisma.UsuarioWhereInput['rol'];
    if (estatus) where.estatus = estatus as Prisma.UsuarioWhereInput['estatus'];
    if (buscar) {
      where.OR = [
        { nombre: { contains: buscar, mode: 'insensitive' } },
        { apellidos: { contains: buscar, mode: 'insensitive' } },
        { email: { contains: buscar, mode: 'insensitive' } },
        { curp: { contains: buscar, mode: 'insensitive' } },
      ];
    }
    return this.prisma.usuario.findMany({ where, select: USUARIO_SELECT_LISTA, orderBy: { createdAt: 'desc' } });
  }

  async aprobar(id: string) {
    const usuario = await this.prisma.usuario.findUnique({ where: { id } });
    if (!usuario) throw new NotFoundException('Usuario no encontrado');
    if (usuario.estatus !== 'PENDIENTE') throw new BadRequestException(`No se puede aprobar: estatus actual es ${usuario.estatus}`);

    const actualizado = await this.prisma.usuario.update({ where: { id }, data: { estatus: 'ACTIVO', activo: true } });

    if (actualizado.rol === 'PRODUCTOR') {
      const existePropietario = await this.prisma.propietario.findFirst({ where: { usuarioId: id } });
      if (!existePropietario) {
        await this.prisma.propietario.create({
          data: {
            nombre: actualizado.nombre, apellidos: actualizado.apellidos, email: actualizado.email,
            curp: actualizado.curp, rfc: actualizado.rfc, telefono: actualizado.telefono,
            direccion: actualizado.direccion, municipio: actualizado.municipio || 'Durango',
            estado: actualizado.estado || 'Durango', usuarioId: id,
          },
        });
      }
    }

    return { mensaje: `Usuario ${actualizado.nombre} ${actualizado.apellidos} aprobado como ${actualizado.rol}`, usuario: actualizado };
  }

  async suspender(solicitante: AuthUser, id: string, input: SuspenderInput) {
    const usuario = await this.prisma.usuario.findUnique({ where: { id } });
    if (!usuario) throw new NotFoundException('Usuario no encontrado');
    if (usuario.esPrimario) throw new ForbiddenException('No se puede suspender al Super Admin Primario');

    if ((usuario.rol === 'ADMIN' || usuario.rol === 'SUPER_ADMIN') && !solicitante.esSuperAdmin) {
      throw new ForbiddenException('Solo un Super Admin puede suspender a otro administrador');
    }

    const estatus = input.tipo === 'DEFINITIVO' ? 'SUSPENDIDO_DEFINITIVO' : 'SUSPENDIDO_TEMPORAL';
    await this.prisma.usuario.update({
      where: { id },
      data: {
        estatus, activo: false, motivoSuspension: input.motivo,
        tipoSuspension: input.tipo as 'TEMPORAL' | 'DEFINITIVO',
        suspendidoAt: new Date(), suspendidoPorId: solicitante.id,
      },
    });

    return { mensaje: `Usuario ${usuario.nombre} suspendido (${input.tipo.toLowerCase()}). Motivo: ${input.motivo}` };
  }

  async reactivar(id: string) {
    const usuario = await this.prisma.usuario.findUnique({ where: { id } });
    if (!usuario) throw new NotFoundException('Usuario no encontrado');
    if (usuario.estatus === 'SUSPENDIDO_DEFINITIVO') throw new BadRequestException('No se puede reactivar un usuario con suspensión definitiva');
    if (usuario.estatus !== 'SUSPENDIDO_TEMPORAL') throw new BadRequestException(`No se puede reactivar: estatus actual es ${usuario.estatus}`);

    await this.prisma.usuario.update({
      where: { id },
      data: { estatus: 'ACTIVO', activo: true, motivoSuspension: null, tipoSuspension: null, suspendidoAt: null, suspendidoPorId: null },
    });

    return { mensaje: `Usuario ${usuario.nombre} reactivado` };
  }

  async crearAdmin(solicitanteId: string, input: CrearAdminInput) {
    const existe = await this.prisma.usuario.findUnique({ where: { email: input.email } });
    if (existe) throw new ConflictException('Email ya registrado');

    const hash = await bcrypt.hash(input.password, 10);
    const admin = await this.prisma.usuario.create({
      data: {
        email: input.email, password: hash, nombre: input.nombre, apellidos: input.apellidos, telefono: input.telefono,
        rol: 'ADMIN', estatus: 'ACTIVO', activo: true, creadoPorId: solicitanteId,
      },
    });
    await this.crearCuentaCredencial(admin.id, hash);

    return { mensaje: `Admin ${input.nombre} ${input.apellidos} creado y activado`, usuario: admin };
  }

  async crearSuperAdmin(solicitante: AuthUser, input: CrearAdminInput) {
    if (!solicitante.esPrimario) throw new ForbiddenException('Solo el Super Admin Primario puede crear otros Super Admins');

    const existe = await this.prisma.usuario.findUnique({ where: { email: input.email } });
    if (existe) throw new ConflictException('Email ya registrado');

    const hash = await bcrypt.hash(input.password, 10);
    const superAdmin = await this.prisma.usuario.create({
      data: {
        email: input.email, password: hash, nombre: input.nombre, apellidos: input.apellidos, telefono: input.telefono,
        rol: 'SUPER_ADMIN', estatus: 'ACTIVO', activo: true, esSuperAdmin: true, creadoPorId: solicitante.id,
      },
    });
    await this.crearCuentaCredencial(superAdmin.id, hash);

    return { mensaje: `Super Admin ${input.nombre} creado`, usuario: superAdmin };
  }

  async eliminarAdmin(solicitante: AuthUser, id: string) {
    if (!solicitante.esPrimario) throw new ForbiddenException('Solo el Super Admin Primario puede eliminar cuentas de administrador');

    const admin = await this.prisma.usuario.findUnique({ where: { id } });
    if (!admin) throw new NotFoundException('No encontrado');
    if (admin.esPrimario) throw new ForbiddenException('No se puede eliminar al Super Admin Primario');
    if (admin.rol !== 'ADMIN' && admin.rol !== 'SUPER_ADMIN') throw new BadRequestException('Solo se pueden eliminar cuentas de tipo ADMIN o SUPER_ADMIN');

    await this.prisma.usuario.update({
      where: { id },
      data: {
        estatus: 'SUSPENDIDO_DEFINITIVO', activo: false,
        motivoSuspension: 'Cuenta eliminada por Super Admin Primario', tipoSuspension: 'DEFINITIVO',
        suspendidoAt: new Date(), suspendidoPorId: solicitante.id,
      },
    });

    return { mensaje: `Admin ${admin.nombre} eliminado (suspensión definitiva)` };
  }
}
