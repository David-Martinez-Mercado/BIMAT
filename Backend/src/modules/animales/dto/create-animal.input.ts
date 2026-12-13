import { Field, Float, ID, InputType, Int } from '@nestjs/graphql';
import { IsBoolean, IsDateString, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Max, Min, MinLength } from 'class-validator';
import { Sexo } from '@prisma/client';

// Espejo de createAnimalSchema en routes/animales.ts (líneas 11-29)
@InputType()
export class CreateAnimalInput {
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() nombre?: string;
  @Field() @IsString() @MinLength(2, { message: 'Raza requerida' }) raza: string;
  @Field(() => Sexo) @IsIn(['MACHO', 'HEMBRA']) sexo: Sexo;
  @Field() @IsDateString() fechaNacimiento: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() color?: string;
  @Field(() => Float, { nullable: true }) @IsOptional() @IsNumber() peso?: number;
  @Field(() => Float, { nullable: true }) @IsOptional() @Min(0) @Max(200) pesoNacimiento?: number;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() horaNacimiento?: string;
  @Field(() => Float, { nullable: true }) @IsOptional() @Min(1) @Max(5) condicionCorporal?: number;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() areteNacionalPadre?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() razaPadre?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() tipoParto?: string;
  @Field(() => Boolean, { nullable: true }) @IsOptional() @IsBoolean() esGemelar?: boolean;
  @Field(() => Int, { nullable: true }) @IsOptional() @IsInt() numCriaCamada?: number;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() proposito?: string;
  @Field(() => ID) @IsUUID() uppId: string;
  @Field(() => ID, { nullable: true }) @IsOptional() @IsUUID() madreId?: string;

  // No estaban en el Zod schema original, pero el handler los lee directo de req.body:
  @Field(() => ID, { nullable: true }) @IsOptional() @IsUUID() propietarioId?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() areteNacional?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() areteExportacion?: string;
}
