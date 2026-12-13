import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import GraphQLJSON from 'graphql-type-json';
import { TipoFormulario } from '@prisma/client';
import { SessionGuard } from '../../auth/guards/session.guard';
import { CurrentUser, AuthUser } from '../../auth/decorators/current-user.decorator';
import { Formulario, CompraventaResultado, MensajeFormulario } from './types/formulario.object-type';
import { UPP } from '../upps/types/upp.object-type';
import { FormulariosService } from './formularios.service';
import { CrearGuiaReemoInput } from './dto/crear-guia-reemo.input';
import { CrearConstanciaInput } from './dto/crear-constancia.input';
import { CrearSolicitudTbBrInput } from './dto/crear-solicitud-tb-br.input';
import { CrearCompraventaInput } from './dto/crear-compraventa.input';
import { MvzDatosInput } from './dto/mvz-datos.input';
import { PrismaService } from '../../prisma/prisma.service';

@Resolver(() => Formulario)
@UseGuards(SessionGuard)
export class FormulariosResolver {
  constructor(private readonly service: FormulariosService, private readonly prisma: PrismaService) {}

  @Query(() => [Formulario])
  formularios(
    @CurrentUser() user: AuthUser,
    @Args('tipo', { type: () => TipoFormulario, nullable: true }) tipo?: TipoFormulario,
    @Args('estatus', { type: () => String, nullable: true }) estatus?: string,
  ) {
    return this.service.findAll(user, tipo, estatus);
  }

  // Listado de UPPs para selects de formularios — espejo de GET /api/formularios/all-upps.
  @Query(() => [UPP])
  todasLasUpps() {
    return this.prisma.uPP.findMany({
      where: { activa: true },
      include: { propietario: { select: { id: true, nombre: true, apellidos: true } } },
      orderBy: { nombre: 'asc' },
    });
  }

  @Query(() => Formulario)
  formulario(@Args('id', { type: () => ID }) id: string) {
    return this.service.findOne(id);
  }

  @Mutation(() => Formulario)
  crearGuiaReemo(@CurrentUser() user: AuthUser, @Args('input') input: CrearGuiaReemoInput) {
    return this.service.crearGuiaReemo(user.id, input);
  }

  @Mutation(() => Formulario)
  crearConstanciaZoosanitaria(@CurrentUser() user: AuthUser, @Args('input') input: CrearConstanciaInput) {
    return this.service.crearConstancia(user, input);
  }

  @Mutation(() => Formulario)
  crearSolicitudTbBr(@CurrentUser() user: AuthUser, @Args('input') input: CrearSolicitudTbBrInput) {
    return this.service.crearSolicitudTbBr(user.id, input);
  }

  @Mutation(() => Formulario)
  editarFormulario(@CurrentUser() user: AuthUser, @Args('id', { type: () => ID }) id: string, @Args('datos', { type: () => GraphQLJSON }) datos: unknown) {
    return this.service.editar(user, id, datos);
  }

  @Mutation(() => Formulario)
  cambiarEstatusFormulario(@CurrentUser() user: AuthUser, @Args('id', { type: () => ID }) id: string, @Args('estatus') estatus: string) {
    return this.service.cambiarEstatus(user, id, estatus);
  }

  @Mutation(() => CompraventaResultado)
  crearCompraventa(@CurrentUser() user: AuthUser, @Args('input') input: CrearCompraventaInput) {
    return this.service.crearCompraventa(user, input);
  }

  @Mutation(() => MensajeFormulario)
  enviarCompraventa(@CurrentUser() user: AuthUser, @Args('id', { type: () => ID }) id: string) {
    return this.service.compraventaEnviar(user, id);
  }

  @Mutation(() => MensajeFormulario)
  aceptarCompraventa(@CurrentUser() user: AuthUser, @Args('id', { type: () => ID }) id: string) {
    return this.service.compraventaAceptar(user, id);
  }

  @Mutation(() => MensajeFormulario)
  rechazarCompraventa(
    @CurrentUser() user: AuthUser,
    @Args('id', { type: () => ID }) id: string,
    @Args('motivo', { type: () => String, nullable: true }) motivo?: string,
  ) {
    return this.service.compraventaRechazar(user, id, motivo);
  }

  @Mutation(() => MensajeFormulario)
  completarDatosMvzCompraventa(@CurrentUser() user: AuthUser, @Args('id', { type: () => ID }) id: string, @Args('input') input: MvzDatosInput) {
    return this.service.compraventaMvzDatos(user, id, input);
  }
}
