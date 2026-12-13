import { Args, Context, Mutation, Query, Resolver } from '@nestjs/graphql';
import { ForbiddenException, NotFoundException, UnauthorizedException, UseGuards } from '@nestjs/common';
import type { Request as ExpressRequest, Response as ExpressResponse } from 'express';
import { APIError } from 'better-auth/api';
import { fromNodeHeaders } from 'better-auth/node';
import { auth } from './better-auth.config';
import { forwardSetCookie } from './forward-cookies';
import { PrismaService } from '../prisma/prisma.service';
import { Usuario } from './types/usuario.object-type';
import { LoginInput } from './dto/login.input';
import { RegistroAgricultorInput } from './dto/registro-agricultor.input';
import { RegistroMedicoInput } from './dto/registro-medico.input';
import { SessionGuard } from './guards/session.guard';
import { CurrentUser, AuthUser } from './decorators/current-user.decorator';

const PERFIL_SELECT = {
  id: true, email: true, nombre: true, apellidos: true, rol: true, telefono: true,
  estatus: true, rfc: true, curp: true, direccion: true, municipio: true, estado: true,
  cedulaProfesional: true, credencialSenasica: true, vigenciaCredencial: true, ddr: true,
  esSuperAdmin: true, esPrimario: true, createdAt: true,
  documentos: { select: { id: true, tipo: true, nombreArchivo: true, createdAt: true } },
} as const;

@Resolver(() => Usuario)
export class AuthResolver {
  constructor(private readonly prisma: PrismaService) {}

  @Mutation(() => Usuario)
  async login(@Args('input') input: LoginInput, @Context() ctx: { res: ExpressResponse }): Promise<Usuario> {
    try {
      const response = await auth.api.signInEmail({
        body: { email: input.email, password: input.password },
        asResponse: true,
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { message?: string };
        // Better Auth devuelve 403 (vía nuestro hook FORBIDDEN) para PENDIENTE/SUSPENDIDO,
        // y 401/400 para credenciales inválidas — preservamos esa distinción.
        if (response.status === 403) throw new ForbiddenException(body.message ?? 'Acceso denegado');
        throw new UnauthorizedException(body.message ?? 'Credenciales inválidas');
      }

      forwardSetCookie(response, ctx.res);

      const body = (await response.json()) as { user: { id: string } };
      const usuario = await this.prisma.usuario.findUnique({ where: { id: body.user.id }, select: PERFIL_SELECT });
      if (!usuario) throw new UnauthorizedException('Credenciales inválidas');
      return usuario;
    } catch (error) {
      if (error instanceof APIError) {
        if (error.status === 'FORBIDDEN') throw new ForbiddenException(error.body?.message ?? 'Acceso denegado');
        throw new UnauthorizedException(error.body?.message ?? 'Credenciales inválidas');
      }
      throw error;
    }
  }

  @Mutation(() => Usuario)
  async registroAgricultor(@Args('input') input: RegistroAgricultorInput): Promise<Usuario> {
    const response = await auth.api.signUpEmail({
      body: {
        email: input.email,
        password: input.password,
        name: input.nombre,
        apellidos: input.apellidos,
        rol: 'PRODUCTOR',
        telefono: input.telefono,
        rfc: input.rfc,
        curp: input.curp,
        direccion: input.direccion,
        municipio: input.municipio,
        estado: input.estado || 'Durango',
      },
      asResponse: true,
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      throw new ForbiddenException(body.message ?? 'Error en registro');
    }

    const body = (await response.json()) as { user: { id: string } };
    return this.prisma.usuario.findUniqueOrThrow({ where: { id: body.user.id }, select: PERFIL_SELECT });
  }

  @Mutation(() => Usuario)
  async registroMedico(@Args('input') input: RegistroMedicoInput): Promise<Usuario> {
    const response = await auth.api.signUpEmail({
      body: {
        email: input.email,
        password: input.password,
        name: input.nombre,
        apellidos: input.apellidos,
        rol: 'MVZ',
        telefono: input.telefono,
        rfc: input.rfc,
        cedulaProfesional: input.cedulaProfesional,
        credencialSenasica: input.credencialSenasica,
        vigenciaCredencial: input.vigenciaCredencial,
        ddr: input.ddr,
      },
      asResponse: true,
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { message?: string };
      throw new ForbiddenException(body.message ?? 'Error en registro');
    }

    const body = (await response.json()) as { user: { id: string } };
    return this.prisma.usuario.findUniqueOrThrow({ where: { id: body.user.id }, select: PERFIL_SELECT });
  }

  @Query(() => Usuario)
  @UseGuards(SessionGuard)
  async me(@CurrentUser() user: AuthUser): Promise<Usuario> {
    const usuario = await this.prisma.usuario.findUnique({ where: { id: user.id }, select: PERFIL_SELECT });
    if (!usuario) throw new NotFoundException('Usuario no encontrado');
    return usuario;
  }

  @Mutation(() => Boolean)
  @UseGuards(SessionGuard)
  async logout(@Context() ctx: { req: ExpressRequest; res: ExpressResponse }): Promise<boolean> {
    const response = await auth.api.signOut({
      headers: fromNodeHeaders(ctx.req.headers),
      asResponse: true,
    });
    forwardSetCookie(response, ctx.res);
    return true;
  }
}
