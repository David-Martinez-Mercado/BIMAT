import { Field, Float, InputType, Int } from '@nestjs/graphql';
import { IsInt, IsOptional, IsPositive, IsString, MinLength } from 'class-validator';

// PUT /api/upps/:id (routes/upps.ts:126-141) aplicaba req.body sin validar.
@InputType()
export class UpdateUppInput {
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MinLength(2) nombre?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() direccion?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MinLength(2) municipio?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() estado?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() telefono?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() email?: string;
  @Field(() => Float, { nullable: true }) @IsOptional() latitud?: number;
  @Field(() => Float, { nullable: true }) @IsOptional() longitud?: number;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() tipoExplotacion?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() estatusSanitario?: string;
  @Field(() => Float, { nullable: true }) @IsOptional() @IsPositive() superficieHa?: number;
  @Field(() => Int, { nullable: true }) @IsOptional() @IsInt() @IsPositive() capacidadAnimales?: number;
}
