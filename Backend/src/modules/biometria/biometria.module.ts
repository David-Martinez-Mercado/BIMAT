import { Module } from '@nestjs/common';
import { BlockchainModule } from '../blockchain/blockchain.module';
import { BiometriaResolver } from './biometria.resolver';
import { BiometriaController } from './biometria.controller';
import { BiometriaService } from './biometria.service';

@Module({
  imports: [BlockchainModule],
  controllers: [BiometriaController],
  providers: [BiometriaResolver, BiometriaService],
})
export class BiometriaModule {}
