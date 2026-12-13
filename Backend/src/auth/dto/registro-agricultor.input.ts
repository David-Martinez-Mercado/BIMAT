import { Field, InputType } from '@nestjs/graphql';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

// Espejo de routes/auth.ts POST /registro/agricultor (líneas 54-88)
@InputType()
export class RegistroAgricultorInput {
  @Field() @IsEmail({}, { message: 'Formato de email inválido' }) email: string;
  @Field() @IsString() @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' }) password: string;
  @Field() @IsString() nombre: string;
  @Field() @IsString() apellidos: string;
  @Field({ nullable: true }) @IsOptional() @IsString() telefono?: string;
  @Field({ nullable: true }) @IsOptional() @IsString() rfc?: string;
  @Field({ nullable: true }) @IsOptional() @IsString() curp?: string;
  @Field({ nullable: true }) @IsOptional() @IsString() direccion?: string;
  @Field({ nullable: true }) @IsOptional() @IsString() municipio?: string;
  @Field({ nullable: true }) @IsOptional() @IsString() estado?: string;
}
