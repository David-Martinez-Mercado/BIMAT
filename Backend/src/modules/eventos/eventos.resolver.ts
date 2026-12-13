import { Args, ID, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { SessionGuard } from '../../auth/guards/session.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser, AuthUser } from '../../auth/decorators/current-user.decorator';
import { CrearEventoLoteResultado, EventoSanitario, EventosPaginado, MensajeEvento } from './types/evento.object-type';
import { EventosService } from './eventos.service';
import { CreateEventoInput } from './dto/create-evento.input';
import { CreateEventoLoteInput } from './dto/create-evento-lote.input';

@Resolver(() => EventoSanitario)
@UseGuards(SessionGuard)
export class EventosResolver {
  constructor(private readonly service: EventosService) {}

  @Query(() => EventosPaginado)
  eventos(
    @CurrentUser() user: AuthUser,
    @Args('pagina', { type: () => Int, nullable: true, defaultValue: 1 }) pagina: number,
    @Args('limite', { type: () => Int, nullable: true, defaultValue: 50 }) limite: number,
    @Args('animalId', { type: () => ID, nullable: true }) animalId?: string,
    @Args('tipo', { type: () => String, nullable: true }) tipo?: string,
    @Args('resultado', { type: () => String, nullable: true }) resultado?: string,
    @Args('fechaDesde', { type: () => Date, nullable: true }) fechaDesde?: Date,
    @Args('fechaHasta', { type: () => Date, nullable: true }) fechaHasta?: Date,
  ) {
    return this.service.findAll(user, pagina, limite, animalId, tipo, resultado, fechaDesde, fechaHasta);
  }

  @Query(() => [EventoSanitario])
  reactores(@CurrentUser() user: AuthUser) {
    return this.service.findReactores(user);
  }

  // Solo un MVZ o ADMIN puede registrar eventos sanitarios.
  @Mutation(() => EventoSanitario)
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MVZ')
  crearEvento(@Args('input') input: CreateEventoInput) {
    return this.service.create(input);
  }

  @Mutation(() => CrearEventoLoteResultado)
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MVZ')
  crearEventoLote(@Args('input') input: CreateEventoLoteInput) {
    return this.service.createLote(input);
  }

  @Mutation(() => MensajeEvento)
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MVZ')
  eliminarEvento(@Args('id', { type: () => ID }) id: string) {
    return this.service.remove(id);
  }
}
