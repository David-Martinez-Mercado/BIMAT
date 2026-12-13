import { Field, ID, InputType } from '@nestjs/graphql';
import { IsDateString, IsNumber, IsOptional, IsPositive, IsString, IsUUID } from 'class-validator';

@InputType()
export class CreateRegistroPesoInput {
  @Field(() => ID) @IsUUID() animalId: string;
  @Field() @IsNumber() @IsPositive() peso: number;
  @Field() @IsDateString() fecha: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() observaciones?: string;
}
