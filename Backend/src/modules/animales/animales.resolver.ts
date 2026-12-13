import { Args, ID, Int, Mutation, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { SessionGuard } from '../../auth/guards/session.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser, AuthUser } from '../../auth/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { EventoSanitario } from '../eventos/types/evento.object-type';
import { HistorialArete } from '../aretes/types/arete.object-type';
import { LecturaIoT } from '../iot/types/iot.object-type';
import {
  Animal, AnimalesPaginado, CambiarEstatusResultado, CambiarPropositoResultado,
  CrearAnimalResultado, EliminarAnimalResultado,
} from './types/animal.object-type';
import { AnimalesService } from './animales.service';
import { CreateAnimalInput } from './dto/create-animal.input';
import { UpdateAnimalInput } from './dto/update-animal.input';
import { CambiarPropositoInput } from './dto/cambiar-proposito.input';
import { CambiarEstatusInput } from './dto/cambiar-estatus.input';

@Resolver(() => Animal)
export class AnimalesResolver {
  constructor(
    private readonly service: AnimalesService,
    private readonly prisma: PrismaService,
  ) {}

  // Port de los `include: { eventos, aretes, lecturas }` que el REST viejo aplicaba en
  // GET /animales/:id y GET /animales/arete/:arete — en GraphQL se resuelven como campos
  // bajo demanda en vez de includes fijos en el service.
  @ResolveField(() => [EventoSanitario])
  eventos(@Parent() animal: Animal) {
    return this.prisma.eventoSanitario.findMany({ where: { animalId: animal.id }, orderBy: { fecha: 'desc' }, take: 20 });
  }

  @ResolveField(() => [HistorialArete])
  aretes(@Parent() animal: Animal) {
    return this.prisma.historialArete.findMany({ where: { animalId: animal.id }, orderBy: { fecha: 'desc' } });
  }

  @ResolveField(() => [LecturaIoT])
  lecturas(@Parent() animal: Animal) {
    return this.prisma.lecturaIoT.findMany({ where: { animalId: animal.id }, orderBy: { timestamp: 'desc' }, take: 10 });
  }

  @Query(() => AnimalesPaginado)
  @UseGuards(SessionGuard)
  animales(
    @CurrentUser() user: AuthUser,
    @Args('pagina', { type: () => Int, nullable: true, defaultValue: 1 }) pagina: number,
    @Args('limite', { type: () => Int, nullable: true, defaultValue: 20 }) limite: number,
    @Args('buscar', { type: () => String, nullable: true }) buscar?: string,
    @Args('raza', { type: () => String, nullable: true }) raza?: string,
    @Args('sexo', { type: () => String, nullable: true }) sexo?: string,
    @Args('estatus', { type: () => String, nullable: true }) estatus?: string,
    @Args('uppId', { type: () => ID, nullable: true }) uppId?: string,
    @Args('propietarioId', { type: () => ID, nullable: true }) propietarioId?: string,
  ) {
    return this.service.findAll(user, pagina, limite, buscar, raza, sexo, estatus, uppId, propietarioId);
  }

  @Query(() => Animal)
  @UseGuards(SessionGuard)
  animal(@Args('id', { type: () => ID }) id: string, @CurrentUser() user: AuthUser) {
    return this.service.findOne(id, user);
  }

  // Pública (sin SessionGuard) — espejo de GET /api/animales/arete/:arete en el Express viejo.
  @Query(() => Animal)
  animalPorArete(@Args('arete') arete: string) {
    return this.service.findByArete(arete);
  }

  @Mutation(() => CrearAnimalResultado)
  @UseGuards(SessionGuard)
  crearAnimal(@CurrentUser() user: AuthUser, @Args('input') input: CreateAnimalInput) {
    return this.service.create(user, input);
  }

  @Mutation(() => CambiarPropositoResultado)
  @UseGuards(SessionGuard)
  cambiarProposito(@CurrentUser() user: AuthUser, @Args('id', { type: () => ID }) id: string, @Args('input') input: CambiarPropositoInput) {
    return this.service.cambiarProposito(user, id, input);
  }

  // Solo MVZ o Administrador puede cambiar el estatus sanitario.
  @Mutation(() => CambiarEstatusResultado)
  @UseGuards(SessionGuard, RolesGuard)
  @Roles('ADMIN', 'MVZ')
  cambiarEstatus(@Args('id', { type: () => ID }) id: string, @Args('input') input: CambiarEstatusInput) {
    return this.service.cambiarEstatus(id, input);
  }

  @Mutation(() => Animal)
  @UseGuards(SessionGuard)
  actualizarAnimal(@CurrentUser() user: AuthUser, @Args('id', { type: () => ID }) id: string, @Args('input') input: UpdateAnimalInput) {
    return this.service.update(user, id, input);
  }

  @Mutation(() => EliminarAnimalResultado)
  @UseGuards(SessionGuard)
  eliminarAnimal(@Args('id', { type: () => ID }) id: string) {
    return this.service.remove(id);
  }
}
