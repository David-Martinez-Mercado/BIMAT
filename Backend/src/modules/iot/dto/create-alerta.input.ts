import { Field, Float, ID, InputType } from '@nestjs/graphql';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

@InputType()
export class CreateAlertaIotInput {
  @Field() @IsNotEmpty() tipo: string;
  @Field() @IsNotEmpty() mensaje: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() severidad?: string;
  @Field(() => ID, { nullable: true }) @IsOptional() @IsString() animalId?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() nodoId?: string;
  @Field(() => Float, { nullable: true }) @IsOptional() @IsNumber() valor?: number;
  @Field(() => Float, { nullable: true }) @IsOptional() @IsNumber() umbral?: number;
}
