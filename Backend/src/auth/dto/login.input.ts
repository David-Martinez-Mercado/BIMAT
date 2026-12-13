import { Field, InputType } from '@nestjs/graphql';
import { IsEmail, IsString, MinLength } from 'class-validator';

@InputType()
export class LoginInput {
  @Field() @IsEmail({}, { message: 'Formato de email inválido' }) email: string;
  @Field() @IsString() @MinLength(1, { message: 'Contraseña requerida' }) password: string;
}
