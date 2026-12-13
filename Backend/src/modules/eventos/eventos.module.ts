import { Module } from '@nestjs/common';
import { BlockchainModule } from '../blockchain/blockchain.module';
import { EventosResolver } from './eventos.resolver';
import { EventosService } from './eventos.service';

@Module({
  imports: [BlockchainModule],
  providers: [EventosResolver, EventosService],
  exports: [EventosService],
})
export class EventosModule {}
