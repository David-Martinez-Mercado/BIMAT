import { Module } from '@nestjs/common';
import { PropietariosResolver } from './propietarios.resolver';
import { PropietariosService } from './propietarios.service';

@Module({
  providers: [PropietariosResolver, PropietariosService],
  exports: [PropietariosService],
})
export class PropietariosModule {}
