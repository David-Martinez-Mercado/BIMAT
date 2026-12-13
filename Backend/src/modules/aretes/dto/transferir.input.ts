import { Field, ID, InputType } from '@nestjs/graphql';
import { IsOptional, IsString, IsUUID } from 'class-validator';

@InputType()
export class TransferirInput {
  @Field(() => ID) @IsUUID() animalId: string;
  @Field(() => ID) @IsUUID() nuevoPropietarioId: string;
  @Field(() => ID) @IsUUID() nuevaUppId: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() motivo?: string;
}
