import { Field, ID, InputType } from '@nestjs/graphql';
import { IsOptional, IsString, IsUUID } from 'class-validator';

@InputType()
export class CrearCompraventaInput {
  @Field(() => ID) @IsUUID() animalId: string;
  @Field(() => ID, { nullable: true }) @IsOptional() @IsUUID() compradorUPPId?: string;
  @Field(() => ID, { nullable: true }) @IsOptional() @IsUUID() mvzUsuarioId?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() fechaCelebracion?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() lugarCelebracion?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() fechaEntrega?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() precioUnitario?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() formaPago?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() clausulasAdicionales?: string;
}
