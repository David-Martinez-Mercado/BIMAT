import { Field, ID, InputType } from '@nestjs/graphql';
import { ArrayMinSize, IsArray, IsOptional, IsString, IsUUID } from 'class-validator';

@InputType()
export class CrearConstanciaInput {
  @Field(() => [ID]) @IsArray() @ArrayMinSize(1, { message: 'Selecciona al menos un animal' }) animalIds: string[];
  @Field(() => ID) @IsUUID() uppId: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() mvzNombre?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() mvzCedula?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() dictamen?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() observaciones?: string;
}
