import { Module } from '@nestjs/common';
import { BlockchainModule } from '../blockchain/blockchain.module';
import { AnimalesResolver } from './animales.resolver';
import { AnimalesService } from './animales.service';
import { FoliosService } from './folios.service';

@Module({
  imports: [BlockchainModule],
  providers: [AnimalesResolver, AnimalesService, FoliosService],
  exports: [AnimalesService],
})
export class AnimalesModule {}
