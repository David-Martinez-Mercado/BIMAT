import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { SessionGuard } from '../../auth/guards/session.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser, AuthUser } from '../../auth/decorators/current-user.decorator';
import {
  AreteDisponible,
  ExportacionAprobarResultado,
  HistorialArete,
  PoolAgregarResultado,
  SolicitudExportacion,
} from './types/arete.object-type';
import { Animal } from '../animales/types/animal.object-type';
import { AretesService } from './aretes.service';
import { TransferirInput } from './dto/transferir.input';
import { AgregarPoolInput } from './dto/agregar-pool.input';

@Resolver()
@UseGuards(SessionGuard)
export class AretesResolver {
  constructor(private readonly service: AretesService) {}

  @Query(() => [HistorialArete])
  historialAretes(@Args('animalId', { type: () => ID }) animalId: string) {
    return this.service.historialDeAnimal(animalId);
  }

  @Query(() => [HistorialArete])
  buscarArete(@Args('numero') numero: string) {
    return this.service.buscarPorNumero(numero);
  }

  @Mutation(() => Animal)
  transferirAnimal(@CurrentUser() user: AuthUser, @Args('input') input: TransferirInput) {
    return this.service.transferir(user, input);
  }

  @Query(() => [AreteDisponible])
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  poolAretes(
    @Args('tipo', { type: () => String, nullable: true }) tipo?: string,
    @Args('soloDisponibles', { type: () => Boolean, nullable: true }) soloDisponibles?: boolean,
  ) {
    return this.service.poolList(tipo, soloDisponibles);
  }

  @Mutation(() => PoolAgregarResultado)
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  agregarAlPool(@Args('input') input: AgregarPoolInput) {
    return this.service.poolAgregar(input);
  }

  @Mutation(() => Boolean)
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  eliminarDelPool(@Args('id', { type: () => ID }) id: string) {
    return this.service.poolEliminar(id);
  }

  @Query(() => [SolicitudExportacion])
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  exportacionesPendientes() {
    return this.service.exportacionPendientes();
  }

  @Mutation(() => ExportacionAprobarResultado)
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  aprobarExportacion(
    @CurrentUser() user: AuthUser,
    @Args('formularioId', { type: () => ID }) formularioId: string,
    @Args('areteNumero', { type: () => String, nullable: true }) areteNumero?: string,
  ) {
    return this.service.exportacionAprobar(user.id, formularioId, areteNumero);
  }

  @Mutation(() => Boolean)
  @UseGuards(RolesGuard)
  @Roles('ADMIN')
  rechazarExportacion(
    @Args('formularioId', { type: () => ID }) formularioId: string,
    @Args('motivo', { type: () => String, nullable: true }) motivo?: string,
  ) {
    return this.service.exportacionRechazar(formularioId, motivo);
  }
}
