import { Field, ID, InputType } from '@nestjs/graphql';
import { ArrayMinSize, IsArray, IsDateString, IsIn, IsOptional, IsString } from 'class-validator';
import { TipoEvento } from '@prisma/client';

const TIPOS = ['VACUNACION', 'PRUEBA_TB', 'PRUEBA_BR', 'DESPARASITACION', 'TRATAMIENTO', 'PESAJE', 'INSPECCION', 'OTRO'];

@InputType()
export class CreateEventoLoteInput {
  @Field(() => [ID]) @IsArray() @ArrayMinSize(1, { message: 'Se requiere al menos un animal' }) animalIds: string[];
  @Field(() => TipoEvento) @IsIn(TIPOS) tipo: TipoEvento;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() descripcion?: string;
  @Field() @IsDateString() fecha: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() resultado?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() mvzResponsable?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() cedulaMvz?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() observaciones?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() lote?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsDateString() proximaFecha?: string;
}
