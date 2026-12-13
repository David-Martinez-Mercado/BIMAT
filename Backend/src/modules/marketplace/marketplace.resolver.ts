import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { SessionGuard } from '../../auth/guards/session.guard';
import { CurrentUser, AuthUser } from '../../auth/decorators/current-user.decorator';
import { MensajeOferta, OfertaMarketplace } from './types/oferta.object-type';
import { MarketplaceService } from './marketplace.service';
import { PublicarOfertaInput } from './dto/publicar-oferta.input';

@Resolver(() => OfertaMarketplace)
@UseGuards(SessionGuard)
export class MarketplaceResolver {
  constructor(private readonly service: MarketplaceService) {}

  @Query(() => [OfertaMarketplace])
  marketplace(@Args('estatus', { type: () => String, nullable: true, defaultValue: 'PUBLICADO' }) estatus: string) {
    return this.service.findAll(estatus);
  }

  @Query(() => [OfertaMarketplace])
  misOfertas(@CurrentUser() user: AuthUser) {
    return this.service.misOfertas(user);
  }

  @Mutation(() => OfertaMarketplace)
  publicarOferta(@CurrentUser() user: AuthUser, @Args('input') input: PublicarOfertaInput) {
    return this.service.publicar(user, input);
  }

  @Mutation(() => OfertaMarketplace)
  ofertarPorAnimal(@CurrentUser() user: AuthUser, @Args('id', { type: () => ID }) id: string) {
    return this.service.ofertar(user, id);
  }

  @Mutation(() => MensajeOferta)
  cancelarOferta(@CurrentUser() user: AuthUser, @Args('id', { type: () => ID }) id: string) {
    return this.service.cancelar(user, id);
  }

  @Mutation(() => MensajeOferta)
  aceptarOferta(@CurrentUser() user: AuthUser, @Args('id', { type: () => ID }) id: string) {
    return this.service.aceptar(user, id);
  }
}
