import { Module } from '@nestjs/common';
import { CuarentenaResolver } from './cuarentena.resolver';
import { CuarentenaService } from './cuarentena.service';

@Module({
  providers: [CuarentenaResolver, CuarentenaService],
})
export class CuarentenaModule {}
