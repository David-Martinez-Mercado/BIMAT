import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { SessionGuard } from '../../auth/guards/session.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser, AuthUser } from '../../auth/decorators/current-user.decorator';
import {
  ActivarCuarentenaResultado,
  AlertaCuarentena,
  InvestigacionUpp,
  MensajeResultado,
} from './types/cuarentena.object-type';
import { CuarentenaService } from './cuarentena.service';
import { AccionCuarentenaInput } from './dto/accion-cuarentena.input';

@Resolver()
@UseGuards(SessionGuard)
export class CuarentenaResolver {
  constructor(private readonly service: CuarentenaService) {}

  @Query(() => InvestigacionUpp)
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  investigarUpp(@Args('uppId', { type: () => ID }) uppId: string) {
    return this.service.investigar(uppId);
  }

  @Mutation(() => ActivarCuarentenaResultado)
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  activarCuarentena(
    @Args('uppId', { type: () => ID }) uppId: string,
    @Args('motivo', { type: () => String, nullable: true }) motivo?: string,
  ) {
    return this.service.activar(uppId, motivo);
  }

  @Mutation(() => MensajeResultado)
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  levantarCuarentena(@Args('uppId', { type: () => ID }) uppId: string) {
    return this.service.levantar(uppId);
  }

  @Mutation(() => MensajeResultado)
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  accionCuarentena(@Args('input') input: AccionCuarentenaInput) {
    return this.service.ejecutarAccion(input);
  }

  @Query(() => [AlertaCuarentena])
  misAlertasCuarentena(@CurrentUser() user: AuthUser) {
    return this.service.misAlertas(user.id);
  }
}
