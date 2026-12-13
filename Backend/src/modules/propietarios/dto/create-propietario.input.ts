import { Field, InputType } from '@nestjs/graphql';
import { IsEmail, IsOptional, IsString, Length, MinLength } from 'class-validator';

// Espejo de createPropietarioSchema en routes/propietarios.ts (líneas 18-28)
@InputType()
export class CreatePropietarioInput {
  @Field() @IsString() @MinLength(2) nombre: string;
  @Field() @IsString() @MinLength(2) apellidos: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsEmail() email?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @Length(18, 18, { message: 'CURP debe tener 18 caracteres' }) curp?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() rfc?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() telefono?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() direccion?: string;
  @Field() @IsString() @MinLength(2) municipio: string;
  @Field({ defaultValue: 'Durango' }) @IsString() estado: string;
}
