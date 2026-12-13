import { Module } from '@nestjs/common';
import { BlockchainResolver } from './blockchain.resolver';
import { BlockchainService } from './blockchain.service';
import { BlockchainQueriesService } from './blockchain-queries.service';
import { CertificadoService } from './certificado.service';

@Module({
  providers: [BlockchainResolver, BlockchainService, BlockchainQueriesService, CertificadoService],
  exports: [BlockchainService, CertificadoService],
})
export class BlockchainModule {}
