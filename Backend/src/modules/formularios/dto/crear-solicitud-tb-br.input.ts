import { Field, ID, InputType } from '@nestjs/graphql';
import { IsOptional, IsString, IsUUID } from 'class-validator';

@InputType()
export class CrearSolicitudTbBrInput {
  @Field(() => ID) @IsUUID() uppId: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() fechaSolicitada?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() observaciones?: string;
  @Field(() => ID, { nullable: true }) @IsOptional() @IsUUID() mvzUsuarioId?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() motivoNumero?: string;
}
