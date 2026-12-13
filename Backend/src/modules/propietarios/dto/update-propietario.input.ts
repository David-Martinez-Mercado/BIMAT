import { Field, InputType } from '@nestjs/graphql';
import { IsEmail, IsOptional, IsString, Length, MinLength } from 'class-validator';

// PUT /api/propietarios/:id (routes/propietarios.ts:99-108) aplicaba req.body sin validar —
// aquí se exige al menos la forma correcta de cada campo, todos opcionales.
@InputType()
export class UpdatePropietarioInput {
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MinLength(2) nombre?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MinLength(2) apellidos?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsEmail() email?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @Length(18, 18, { message: 'CURP debe tener 18 caracteres' }) curp?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() rfc?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() telefono?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() direccion?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() @MinLength(2) municipio?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() estado?: string;
}
