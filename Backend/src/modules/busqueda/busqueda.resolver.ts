import { Args, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { SessionGuard } from '../../auth/guards/session.guard';
import { CurrentUser, AuthUser } from '../../auth/decorators/current-user.decorator';
import { BusquedaGlobal, EstadisticaMunicipio, EstadisticaRaza, HistorialPorArete } from './types/busqueda.object-type';
import { BusquedaService } from './busqueda.service';

@Resolver()
@UseGuards(SessionGuard)
export class BusquedaResolver {
  constructor(private readonly service: BusquedaService) {}

  @Query(() => BusquedaGlobal)
  busquedaGlobal(@CurrentUser() user: AuthUser, @Args('q') q: string) {
    return this.service.buscarGlobal(user, q);
  }

  @Query(() => HistorialPorArete)
  historialPorArete(@Args('arete') arete: string) {
    return this.service.historialPorArete(arete);
  }

  @Query(() => [EstadisticaMunicipio])
  estadisticasMunicipio(@CurrentUser() user: AuthUser) {
    return this.service.estadisticasPorMunicipio(user);
  }

  @Query(() => [EstadisticaRaza])
  estadisticasRazas(@CurrentUser() user: AuthUser) {
    return this.service.estadisticasPorRaza(user);
  }
}
