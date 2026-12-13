import { Field, ID, InputType } from '@nestjs/graphql';
import { IsDateString, IsIn, IsNumber, IsOptional, IsPositive, IsString, IsUUID } from 'class-validator';
import { TurnoOrdeno } from '@prisma/client';

const TURNOS = ['MANANA', 'TARDE', 'TOTAL_DIA'];

@InputType()
export class CreateRegistroLecheInput {
  @Field(() => ID) @IsUUID() animalId: string;
  @Field() @IsDateString() fecha: string;
  @Field(() => TurnoOrdeno, { nullable: true }) @IsOptional() @IsIn(TURNOS) turno?: TurnoOrdeno;
  @Field() @IsNumber() @IsPositive() litros: number;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() observaciones?: string;
}
