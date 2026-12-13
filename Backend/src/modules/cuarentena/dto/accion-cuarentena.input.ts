import { Field, ID, InputType } from '@nestjs/graphql';
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

@InputType()
export class AccionCuarentenaInput {
  @Field(() => ID, { nullable: true }) @IsOptional() @IsUUID() uppOrigenId?: string;
  @Field(() => ID) @IsUUID() uppAfectadaId: string;
  @Field() @IsNotEmpty() @IsIn(['poner_cuarentena', 'enviar_mvz', 'nada']) accion: string;
  @Field(() => ID, { nullable: true }) @IsOptional() @IsUUID() mvzUsuarioId?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() notas?: string;
}
