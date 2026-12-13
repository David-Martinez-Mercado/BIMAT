import { Field, InputType } from '@nestjs/graphql';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

@InputType()
export class CrearAdminInput {
  @Field() @IsEmail({}, { message: 'Formato de email inválido' }) email: string;
  @Field() @IsString() @MinLength(8) password: string;
  @Field() @IsString() nombre: string;
  @Field() @IsString() apellidos: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() telefono?: string;
}
