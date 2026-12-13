import { Field, Float, ID, InputType, Int } from '@nestjs/graphql';
import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Min, Max } from 'class-validator';
import { Sexo } from '@prisma/client';

// PUT /api/animales/:id (routes/animales.ts:371-395) aplicaba req.body sin validar.
@InputType()
export class UpdateAnimalInput {
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() nombre?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() raza?: string;
  @Field(() => Sexo, { nullable: true }) @IsOptional() @IsIn(['MACHO', 'HEMBRA']) sexo?: Sexo;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() color?: string;
  @Field(() => Float, { nullable: true }) @IsOptional() @IsNumber() peso?: number;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() proposito?: string;
  @Field(() => Boolean, { nullable: true }) @IsOptional() @IsBoolean() esGemelar?: boolean;
  @Field(() => Int, { nullable: true }) @IsOptional() @IsInt() numCriaCamada?: number;
  @Field(() => ID, { nullable: true }) @IsOptional() @IsUUID() uppId?: string;
  @Field(() => ID, { nullable: true }) @IsOptional() @IsUUID() madreId?: string;
  @Field(() => Int, { nullable: true }) @IsOptional() @IsInt() @Min(1) @Max(255) loraNodeId?: number;
}
