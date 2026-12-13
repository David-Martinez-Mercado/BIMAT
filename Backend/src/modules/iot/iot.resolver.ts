import { Args, ID, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import GraphQLJSON from 'graphql-type-json';
import { SessionGuard } from '../../auth/guards/session.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser, AuthUser } from '../../auth/decorators/current-user.decorator';
import { AlertaIoT, DashboardIot, LecturaIoT, MapaDistanciasResultado, MensajeIot, NodoIoT, SimularResultado } from './types/iot.object-type';
import { IotService } from './iot.service';
import { CreateLecturaInput } from './dto/create-lectura.input';
import { CreateAlertaIotInput } from './dto/create-alerta.input';

@Resolver()
@UseGuards(SessionGuard)
export class IotResolver {
  constructor(private readonly service: IotService) {}

  @Query(() => [LecturaIoT])
  lecturasIot(@CurrentUser() user: AuthUser, @Args('limite', { type: () => Int, nullable: true, defaultValue: 50 }) limite: number, @Args('animalId', { type: () => ID, nullable: true }) animalId?: string) {
    return this.service.lecturas(user, limite, animalId);
  }

  @Mutation(() => LecturaIoT)
  crearLecturaIot(@Args('input') input: CreateLecturaInput) {
    return this.service.crearLectura(input);
  }

  @Query(() => [AlertaIoT])
  alertasIot(
    @CurrentUser() user: AuthUser,
    @Args('limite', { type: () => Int, nullable: true, defaultValue: 50 }) limite: number,
    @Args('leida', { type: () => Boolean, nullable: true }) leida?: boolean,
    @Args('severidad', { type: () => String, nullable: true }) severidad?: string,
  ) {
    return this.service.alertas(user, limite, leida, severidad);
  }

  @Mutation(() => AlertaIoT)
  crearAlertaIot(@Args('input') input: CreateAlertaIotInput) {
    return this.service.crearAlerta(input);
  }

  @Mutation(() => MensajeIot)
  marcarAlertaLeida(@Args('id', { type: () => ID }) id: string) {
    return this.service.marcarLeida(id);
  }

  @Query(() => [NodoIoT])
  nodosIot() {
    return this.service.nodos();
  }

  @Query(() => DashboardIot)
  dashboardIot(@CurrentUser() user: AuthUser) {
    return this.service.dashboard(user);
  }

  @Query(() => [GraphQLJSON])
  cuarentenaContactos(
    @CurrentUser() user: AuthUser,
    @Args('radio', { type: () => Int, nullable: true, defaultValue: 50 }) radio: number,
    @Args('horas', { type: () => Int, nullable: true, defaultValue: 24 }) horas: number,
  ) {
    return this.service.cuarentenaContactos(user, radio, horas);
  }

  @Query(() => MapaDistanciasResultado)
  mapaDistanciasIot(@CurrentUser() user: AuthUser) {
    return this.service.mapaDistancias(user);
  }

  @Mutation(() => SimularResultado)
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  simularIot() {
    return this.service.simular();
  }
}
