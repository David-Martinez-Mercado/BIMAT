import { Field, ID, InputType } from '@nestjs/graphql';
import { IsNumber, IsOptional, IsPositive, IsString, IsUUID } from 'class-validator';

@InputType()
export class PublicarOfertaInput {
  @Field(() => ID) @IsUUID() animalId: string;
  @Field() @IsNumber() @IsPositive() precioSolicitado: number;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() descripcion?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() motivoVenta?: string;
}
