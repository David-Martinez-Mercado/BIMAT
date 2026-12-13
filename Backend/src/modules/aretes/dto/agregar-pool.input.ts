import { Field, InputType } from '@nestjs/graphql';
import { IsIn, IsOptional, IsString } from 'class-validator';

// Espejo de POST /api/aretes/pool (routes/aretes.ts:119-144): o se manda numeros[],
// o se manda un rango desde/hasta (+ prefijo opcional).
@InputType()
export class AgregarPoolInput {
  @Field() @IsIn(['NACIONAL', 'EXPORTACION'], { message: 'tipo debe ser NACIONAL o EXPORTACION' }) tipo: string;
  @Field(() => [String], { nullable: true }) @IsOptional() numeros?: string[];
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() prefijo?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() desde?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() hasta?: string;
}
