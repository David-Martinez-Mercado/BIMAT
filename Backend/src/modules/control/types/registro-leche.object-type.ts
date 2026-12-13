import { Field, ID, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import { TurnoOrdeno } from '@prisma/client';
import { UsuarioResumenControl } from './registro-peso.object-type';

registerEnumType(TurnoOrdeno, { name: 'TurnoOrdeno' });

@ObjectType()
export class RegistroLeche {
  @Field(() => ID) id: string;
  @Field() fecha: Date;
  @Field(() => TurnoOrdeno) turno: TurnoOrdeno;
  @Field() litros: number;
  @Field(() => String, { nullable: true }) observaciones?: string | null;
  @Field() createdAt: Date;
  @Field() activo: boolean;

  @Field(() => ID) animalId: string;
  @Field(() => UsuarioResumenControl, { nullable: true }) registradoPor?: UsuarioResumenControl;
}

@ObjectType()
export class RegistrosLechePaginado {
  @Field(() => [RegistroLeche]) data: RegistroLeche[];
  @Field(() => Int) total: number;
  @Field(() => Int) pagina: number;
  @Field(() => Int) totalPaginas: number;
}
