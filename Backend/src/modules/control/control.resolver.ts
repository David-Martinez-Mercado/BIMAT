import { Args, ID, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { SessionGuard } from '../../auth/guards/session.guard';
import { CurrentUser, AuthUser } from '../../auth/decorators/current-user.decorator';
import { PesoService } from './peso.service';
import { LecheService } from './leche.service';
import { ReproduccionService } from './reproduccion.service';
import { ControlService } from './control.service';
import { CreateRegistroPesoInput } from './dto/create-registro-peso.input';
import { CreateRegistroLecheInput } from './dto/create-registro-leche.input';
import { CreateRegistroReproductivoInput } from './dto/create-registro-reproductivo.input';
import { RegistroPeso, RegistrosPesoPaginado, MensajeControl } from './types/registro-peso.object-type';
import { RegistroLeche, RegistrosLechePaginado } from './types/registro-leche.object-type';
import { RegistroReproductivo } from './types/registro-reproductivo.object-type';
import { EstadoReproductivoResult } from './types/estado-reproductivo.object-type';
import { HojaDeVidaItem } from './types/hoja-de-vida.object-type';

@Resolver()
@UseGuards(SessionGuard)
export class ControlResolver {
  constructor(
    private readonly peso: PesoService,
    private readonly leche: LecheService,
    private readonly reproduccion: ReproduccionService,
    private readonly control: ControlService,
  ) {}

  // ── Peso ──
  @Query(() => RegistrosPesoPaginado)
  registrosPeso(
    @CurrentUser() user: AuthUser,
    @Args('animalId', { type: () => ID }) animalId: string,
    @Args('pagina', { type: () => Int, nullable: true, defaultValue: 1 }) pagina: number,
    @Args('limite', { type: () => Int, nullable: true, defaultValue: 50 }) limite: number,
  ) {
    return this.peso.findAll(user, animalId, pagina, limite);
  }

  @Mutation(() => RegistroPeso)
  registrarPeso(@CurrentUser() user: AuthUser, @Args('input') input: CreateRegistroPesoInput) {
    return this.peso.registrar(user, input);
  }

  @Mutation(() => MensajeControl)
  anularRegistroPeso(@CurrentUser() user: AuthUser, @Args('id', { type: () => ID }) id: string) {
    return this.peso.anular(user, id);
  }

  // ── Leche ──
  @Query(() => RegistrosLechePaginado)
  registrosLeche(
    @CurrentUser() user: AuthUser,
    @Args('animalId', { type: () => ID }) animalId: string,
    @Args('fechaDesde', { type: () => Date, nullable: true }) fechaDesde?: Date,
    @Args('fechaHasta', { type: () => Date, nullable: true }) fechaHasta?: Date,
    @Args('pagina', { type: () => Int, nullable: true, defaultValue: 1 }) pagina?: number,
    @Args('limite', { type: () => Int, nullable: true, defaultValue: 50 }) limite?: number,
  ) {
    return this.leche.findAll(user, animalId, fechaDesde, fechaHasta, pagina, limite);
  }

  @Mutation(() => RegistroLeche)
  registrarLeche(@CurrentUser() user: AuthUser, @Args('input') input: CreateRegistroLecheInput) {
    return this.leche.registrar(user, input);
  }

  @Mutation(() => MensajeControl)
  anularRegistroLeche(@CurrentUser() user: AuthUser, @Args('id', { type: () => ID }) id: string) {
    return this.leche.anular(user, id);
  }

  // ── Reproducción ──
  @Query(() => [RegistroReproductivo])
  registrosReproductivos(@CurrentUser() user: AuthUser, @Args('animalId', { type: () => ID }) animalId: string) {
    return this.reproduccion.findAll(user, animalId);
  }

  @Query(() => EstadoReproductivoResult, { nullable: true })
  estadoReproductivo(@CurrentUser() user: AuthUser, @Args('animalId', { type: () => ID }) animalId: string) {
    return this.reproduccion.estadoReproductivo(user, animalId);
  }

  @Mutation(() => RegistroReproductivo)
  registrarEventoReproductivo(@CurrentUser() user: AuthUser, @Args('input') input: CreateRegistroReproductivoInput) {
    return this.reproduccion.registrar(user, input);
  }

  @Mutation(() => MensajeControl)
  anularRegistroReproductivo(@CurrentUser() user: AuthUser, @Args('id', { type: () => ID }) id: string) {
    return this.reproduccion.anular(user, id);
  }

  // ── Hoja de vida ──
  @Query(() => [HojaDeVidaItem])
  hojaDeVida(
    @CurrentUser() user: AuthUser,
    @Args('animalId', { type: () => ID }) animalId: string,
    @Args('fechaDesde', { type: () => Date, nullable: true }) fechaDesde?: Date,
    @Args('fechaHasta', { type: () => Date, nullable: true }) fechaHasta?: Date,
  ) {
    return this.control.hojaDeVida(user, animalId, fechaDesde, fechaHasta);
  }
}
