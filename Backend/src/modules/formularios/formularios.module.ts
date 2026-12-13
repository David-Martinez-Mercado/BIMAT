import { Module } from '@nestjs/common';
import { FormulariosResolver } from './formularios.resolver';
import { FormulariosService } from './formularios.service';
import { FormulariosController } from './formularios.controller';

@Module({
  controllers: [FormulariosController],
  providers: [FormulariosResolver, FormulariosService],
})
export class FormulariosModule {}
