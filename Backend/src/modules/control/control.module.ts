import { Module } from '@nestjs/common';
import { ControlResolver } from './control.resolver';
import { PesoService } from './peso.service';
import { LecheService } from './leche.service';
import { ReproduccionService } from './reproduccion.service';
import { ControlService } from './control.service';

// NOTA: sin BlockchainModule en imports — deliberado, este módulo nunca
// registra sus datos en la blockchain simulada (ver comentarios en cada service).
@Module({
  providers: [ControlResolver, PesoService, LecheService, ReproduccionService, ControlService],
  exports: [PesoService, LecheService, ReproduccionService, ControlService],
})
export class ControlModule {}
