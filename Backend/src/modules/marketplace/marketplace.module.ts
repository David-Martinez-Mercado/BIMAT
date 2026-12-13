import { Module } from '@nestjs/common';
import { BlockchainModule } from '../blockchain/blockchain.module';
import { MarketplaceResolver } from './marketplace.resolver';
import { MarketplaceService } from './marketplace.service';

@Module({
  imports: [BlockchainModule],
  providers: [MarketplaceResolver, MarketplaceService],
  exports: [MarketplaceService],
})
export class MarketplaceModule {}
