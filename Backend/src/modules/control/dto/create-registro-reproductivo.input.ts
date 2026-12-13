import { Field, ID, InputType } from '@nestjs/graphql';
import { IsDateString, IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import { TipoEventoReproductivo } from '@prisma/client';

const TIPOS = [
  'CELO_DETECTADO',
  'MONTA_NATURAL',
  'INSEMINACION_ARTIFICIAL',
  'DIAGNOSTICO_GESTACION_POSITIVO',
  'DIAGNOSTICO_GESTACION_NEGATIVO',
  'ABORTO',
  'PARTO',
  'SECADO',
];

@InputType()
export class CreateRegistroReproductivoInput {
  @Field(() => ID) @IsUUID() animalId: string;
  @Field(() => TipoEventoReproductivo) @IsIn(TIPOS) tipo: TipoEventoReproductivo;
  @Field() @IsDateString() fecha: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() resultado?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() toroSemental?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() idSemen?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() observaciones?: string;
}
