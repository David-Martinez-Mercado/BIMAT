import { Module } from '@nestjs/common';
import { UppsResolver } from './upps.resolver';
import { UppsService } from './upps.service';

@Module({
  providers: [UppsResolver, UppsService],
  exports: [UppsService],
})
export class UppsModule {}
