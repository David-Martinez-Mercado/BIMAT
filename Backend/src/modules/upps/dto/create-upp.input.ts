import { Field, Float, ID, InputType, Int } from '@nestjs/graphql';
import { IsInt, IsOptional, IsPositive, IsString, IsUUID, MinLength } from 'class-validator';

// Espejo de createUPPSchema en routes/upps.ts (líneas 9-21)
@InputType()
export class CreateUppInput {
  @Field() @IsString() @MinLength(10, { message: 'Clave UPP requerida' }) claveUPP: string;
  @Field() @IsString() @MinLength(2) nombre: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() direccion?: string;
  @Field() @IsString() @MinLength(2) municipio: string;
  @Field({ defaultValue: 'Durango' }) @IsString() estado: string;
  @Field(() => Float, { nullable: true }) @IsOptional() latitud?: number;
  @Field(() => Float, { nullable: true }) @IsOptional() longitud?: number;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() tipoExplotacion?: string;
  @Field(() => Float, { nullable: true }) @IsOptional() @IsPositive() superficieHa?: number;
  @Field(() => Int, { nullable: true }) @IsOptional() @IsInt() @IsPositive() capacidadAnimales?: number;
  @Field(() => ID, { nullable: true }) @IsOptional() @IsUUID() propietarioId?: string;
}
