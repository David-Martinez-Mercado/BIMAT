import { Field, InputType } from '@nestjs/graphql';
import { IsEmail, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';

// Espejo de routes/auth.ts POST /registro/medico (líneas 91-123) — cedulaProfesional
// es obligatoria, a diferencia del registro de agricultor.
@InputType()
export class RegistroMedicoInput {
  @Field() @IsEmail({}, { message: 'Formato de email inválido' }) email: string;
  @Field() @IsString() @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' }) password: string;
  @Field() @IsString() nombre: string;
  @Field() @IsString() apellidos: string;
  @Field({ nullable: true }) @IsOptional() @IsString() telefono?: string;
  @Field({ nullable: true }) @IsOptional() @IsString() rfc?: string;
  @Field() @IsNotEmpty({ message: 'Se requiere número de cédula profesional' }) cedulaProfesional: string;
  @Field({ nullable: true }) @IsOptional() @IsString() credencialSenasica?: string;
  @Field({ nullable: true }) @IsOptional() vigenciaCredencial?: Date;
  @Field({ nullable: true }) @IsOptional() @IsString() ddr?: string;
}
