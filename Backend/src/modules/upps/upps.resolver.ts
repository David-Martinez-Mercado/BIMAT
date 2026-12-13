import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { SessionGuard } from '../../auth/guards/session.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser, AuthUser } from '../../auth/decorators/current-user.decorator';
import { UPP, MensajeUpp } from './types/upp.object-type';
import { UppsService } from './upps.service';
import { CreateUppInput } from './dto/create-upp.input';
import { UpdateUppInput } from './dto/update-upp.input';

// routes/upps.ts solo exige authMiddleware (cualquier rol autenticado) — el scoping a
// PRODUCTOR ocurre dentro del service, no a nivel de guard de rol.
@Resolver(() => UPP)
@UseGuards(SessionGuard)
export class UppsResolver {
  constructor(private readonly service: UppsService) {}

  @Query(() => [UPP])
  upps(
    @CurrentUser() user: AuthUser,
    @Args('buscar', { type: () => String, nullable: true }) buscar?: string,
    @Args('municipio', { type: () => String, nullable: true }) municipio?: string,
    @Args('estatus', { type: () => String, nullable: true }) estatus?: string,
    @Args('propietarioId', { type: () => ID, nullable: true }) propietarioId?: string,
  ) {
    return this.service.findAll(user, buscar, municipio, estatus, propietarioId);
  }

  @Query(() => UPP)
  upp(@Args('id', { type: () => ID }) id: string) {
    return this.service.findOne(id);
  }

  @Mutation(() => UPP)
  crearUpp(@CurrentUser() user: AuthUser, @Args('input') input: CreateUppInput) {
    return this.service.create(user, input);
  }

  @Mutation(() => UPP)
  actualizarUpp(@Args('id', { type: () => ID }) id: string, @Args('input') input: UpdateUppInput) {
    return this.service.update(id, input);
  }

  @Query(() => [UPP])
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  uppsPendientes() {
    return this.service.uppsPendientes();
  }

  @Mutation(() => MensajeUpp)
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  aprobarUpp(@Args('id', { type: () => ID }) id: string) {
    return this.service.aprobar(id);
  }

  @Mutation(() => MensajeUpp)
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  rechazarUpp(@Args('id', { type: () => ID }) id: string, @Args('motivo', { type: () => String, nullable: true }) motivo?: string) {
    return this.service.rechazar(id, motivo);
  }
}
