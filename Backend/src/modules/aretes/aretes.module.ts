import { Module } from '@nestjs/common';
import { AretesResolver } from './aretes.resolver';
import { AretesService } from './aretes.service';

@Module({
  providers: [AretesResolver, AretesService],
})
export class AretesModule {}
