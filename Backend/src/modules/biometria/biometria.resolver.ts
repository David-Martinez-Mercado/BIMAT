import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { SessionGuard } from '../../auth/guards/session.guard';
import { BiometriaResultado, QrData } from './types/biometria.object-type';
import { BiometriaService } from './biometria.service';

@Resolver()
export class BiometriaResolver {
  constructor(private readonly service: BiometriaService) {}

  @Mutation(() => BiometriaResultado)
  @UseGuards(SessionGuard)
  async registrarIris(
    @Args('animalId', { type: () => ID }) animalId: string,
    @Args('imagenBase64', { type: () => String, nullable: true }) imagenBase64?: string,
    @Args('modo', { type: () => String, nullable: true }) modo?: string,
  ) {
    return { resultado: await this.service.registrarIris(animalId, imagenBase64, modo) };
  }

  @Mutation(() => BiometriaResultado)
  @UseGuards(SessionGuard)
  async verificarIris(
    @Args('animalId', { type: () => ID }) animalId: string,
    @Args('imagenBase64', { type: () => String, nullable: true }) imagenBase64?: string,
    @Args('modo', { type: () => String, nullable: true }) modo?: string,
  ) {
    return { resultado: await this.service.verificarIris(animalId, imagenBase64, modo) };
  }

  @Mutation(() => BiometriaResultado)
  @UseGuards(SessionGuard)
  async buscarIris(@Args('imagenBase64', { type: () => String, nullable: true }) imagenBase64?: string) {
    return { resultado: await this.service.buscarIris(imagenBase64) };
  }

  @Query(() => BiometriaResultado)
  @UseGuards(SessionGuard)
  async irisStatus() {
    return { resultado: await this.service.irisStatus() };
  }

  @Query(() => BiometriaResultado)
  @UseGuards(SessionGuard)
  async irisRegistros() {
    return { resultado: await this.service.irisRegistros() };
  }

  @Mutation(() => BiometriaResultado)
  @UseGuards(SessionGuard)
  async resetIris() {
    return { resultado: await this.service.resetIris() };
  }

  @Mutation(() => BiometriaResultado)
  @UseGuards(SessionGuard)
  async resetIrisAnimal(@Args('animalId', { type: () => ID }) animalId: string) {
    return { resultado: await this.service.resetIrisAnimal(animalId) };
  }

  @Query(() => QrData)
  @UseGuards(SessionGuard)
  qrData(@Args('animalId', { type: () => ID }) animalId: string) {
    return this.service.qrData(animalId);
  }

  // Públicas — espejo de POST /verificar-publica y GET /trazabilidad/:arete (sin auth
  // en el Express viejo, para inspectores/público en campo).
  @Query(() => BiometriaResultado)
  async verificarPublica(
    @Args('imagenBase64', { type: () => String, nullable: true }) imagenBase64?: string,
    @Args('arete', { type: () => String, nullable: true }) arete?: string,
  ) {
    return { resultado: await this.service.verificarPublica(imagenBase64, arete) };
  }

  @Query(() => BiometriaResultado)
  async trazabilidadPublica(@Args('arete') arete: string) {
    return { resultado: await this.service.trazabilidad(arete) };
  }
}
