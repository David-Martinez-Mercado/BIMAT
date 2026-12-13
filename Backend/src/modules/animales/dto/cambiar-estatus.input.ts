import { Field, InputType } from '@nestjs/graphql';
import { IsIn, IsOptional, IsString } from 'class-validator';

const VALIDOS = ['SANO', 'EN_PRUEBA', 'REACTOR', 'CUARENTENADO'];

@InputType()
export class CambiarEstatusInput {
  @Field() @IsIn(VALIDOS, { message: `Estatus inválido. Opciones: ${VALIDOS.join(', ')}` }) estatusSanitario: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() observaciones?: string;
}
