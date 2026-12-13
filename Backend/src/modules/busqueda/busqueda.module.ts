import { Module } from '@nestjs/common';
import { BusquedaResolver } from './busqueda.resolver';
import { BusquedaService } from './busqueda.service';

@Module({
  providers: [BusquedaResolver, BusquedaService],
})
export class BusquedaModule {}
