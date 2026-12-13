import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { SessionGuard } from '../../auth/guards/session.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser, AuthUser } from '../../auth/decorators/current-user.decorator';
import { Propietario } from './types/propietario.object-type';
import { PropietariosService } from './propietarios.service';
import { CreatePropietarioInput } from './dto/create-propietario.input';
import { UpdatePropietarioInput } from './dto/update-propietario.input';

@Resolver(() => Propietario)
export class PropietariosResolver {
  constructor(private readonly service: PropietariosService) {}

  // GET /api/propietarios/me — cualquier usuario autenticado, no requiere rol ADMIN.
  @Query(() => Propietario)
  @UseGuards(SessionGuard)
  miPropietario(@CurrentUser() user: AuthUser) {
    return this.service.miPropietario(user.id);
  }

  // GET /api/propietarios — ADMIN (y SUPER_ADMIN, vía la regla de herencia de RolesGuard).
  @Query(() => [Propietario])
  @UseGuards(SessionGuard, RolesGuard)
  @Roles('ADMIN')
  propietarios(
    @Args('buscar', { type: () => String, nullable: true }) buscar?: string,
    @Args('municipio', { type: () => String, nullable: true }) municipio?: string,
  ) {
    return this.service.findAll(buscar, municipio);
  }

  @Query(() => Propietario)
  @UseGuards(SessionGuard, RolesGuard)
  @Roles('ADMIN')
  propietario(@Args('id', { type: () => ID }) id: string) {
    return this.service.findOne(id);
  }

  @Mutation(() => Propietario)
  @UseGuards(SessionGuard, RolesGuard)
  @Roles('ADMIN')
  crearPropietario(@Args('input') input: CreatePropietarioInput) {
    return this.service.create(input);
  }

  @Mutation(() => Propietario)
  @UseGuards(SessionGuard, RolesGuard)
  @Roles('ADMIN')
  actualizarPropietario(@Args('id', { type: () => ID }) id: string, @Args('input') input: UpdatePropietarioInput) {
    return this.service.update(id, input);
  }
}
