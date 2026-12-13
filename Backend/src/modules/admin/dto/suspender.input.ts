import { Field, InputType } from '@nestjs/graphql';
import { IsIn, MinLength } from 'class-validator';

@InputType()
export class SuspenderInput {
  @Field() @MinLength(10, { message: 'Se requiere un motivo de suspensión (mínimo 10 caracteres)' }) motivo: string;
  @Field() @IsIn(['TEMPORAL', 'DEFINITIVO'], { message: 'Se requiere tipo: TEMPORAL o DEFINITIVO' }) tipo: string;
}
