import { Field, InputType } from '@nestjs/graphql';
import { IsOptional, IsString } from 'class-validator';

@InputType()
export class MvzDatosInput {
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() numCertificado?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() fechaCertificado?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() resultadoTB?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() fechaTB?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() resultadoBR?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() fechaBR?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() cedulaMVZ?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() vigenciaMVZ?: string;
}
