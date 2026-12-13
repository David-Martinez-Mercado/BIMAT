import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { SessionGuard } from '../../auth/guards/session.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser, AuthUser } from '../../auth/decorators/current-user.decorator';
import { MensajeAdmin, PendientesResultado, UsuarioMensajeResultado, UsuariosResultado } from './types/admin.object-type';
import { AdminService } from './admin.service';
import { SuspenderInput } from './dto/suspender.input';
import { CrearAdminInput } from './dto/crear-admin.input';

// adminOnly = [authMiddleware, requireRol('ADMIN','SUPER_ADMIN')] en el Express viejo —
// @Roles('ADMIN') + RolesGuard ya hereda SUPER_ADMIN automáticamente.
@Resolver()
@UseGuards(SessionGuard)
export class AdminResolver {
  constructor(private readonly service: AdminService) {}

  @Query(() => PendientesResultado)
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  async usuariosPendientes(): Promise<PendientesResultado> {
    const pendientes = await this.service.pendientes();
    return { total: pendientes.length, pendientes };
  }

  @Query(() => UsuariosResultado)
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  async usuarios(
    @Args('rol', { type: () => String, nullable: true }) rol?: string,
    @Args('estatus', { type: () => String, nullable: true }) estatus?: string,
    @Args('buscar', { type: () => String, nullable: true }) buscar?: string,
  ): Promise<UsuariosResultado> {
    const lista = await this.service.findAll(rol, estatus, buscar);
    return { total: lista.length, usuarios: lista };
  }

  @Mutation(() => UsuarioMensajeResultado)
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  aprobarUsuario(@Args('id', { type: () => ID }) id: string) {
    return this.service.aprobar(id);
  }

  @Mutation(() => MensajeAdmin)
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  suspenderUsuario(@CurrentUser() user: AuthUser, @Args('id', { type: () => ID }) id: string, @Args('input') input: SuspenderInput) {
    return this.service.suspender(user, id, input);
  }

  @Mutation(() => MensajeAdmin)
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  reactivarUsuario(@Args('id', { type: () => ID }) id: string) {
    return this.service.reactivar(id);
  }

  @Mutation(() => UsuarioMensajeResultado)
  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN')
  crearAdmin(@CurrentUser() user: AuthUser, @Args('input') input: CrearAdminInput) {
    return this.service.crearAdmin(user.id, input);
  }

  // Sin @Roles — el Express viejo solo exige authMiddleware aquí, y delega la
  // restricción "solo esPrimario" a una comprobación manual dentro del handler.
  @Mutation(() => UsuarioMensajeResultado)
  crearSuperAdmin(@CurrentUser() user: AuthUser, @Args('input') input: CrearAdminInput) {
    return this.service.crearSuperAdmin(user, input);
  }

  @Mutation(() => MensajeAdmin)
  eliminarAdmin(@CurrentUser() user: AuthUser, @Args('id', { type: () => ID }) id: string) {
    return this.service.eliminarAdmin(user, id);
  }
}
