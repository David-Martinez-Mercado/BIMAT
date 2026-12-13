import { Field, InputType } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

@InputType()
export class CambiarPropositoInput {
  @Field() @IsNotEmpty({ message: 'Propósito requerido' }) proposito: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() areteExportacion?: string;
}
