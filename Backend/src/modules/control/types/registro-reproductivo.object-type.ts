import { Field, ID, ObjectType, registerEnumType } from '@nestjs/graphql';
import { TipoEventoReproductivo } from '@prisma/client';
import { UsuarioResumenControl } from './registro-peso.object-type';

registerEnumType(TipoEventoReproductivo, { name: 'TipoEventoReproductivo' });

@ObjectType()
export class RegistroReproductivo {
  @Field(() => ID) id: string;
  @Field(() => TipoEventoReproductivo) tipo: TipoEventoReproductivo;
  @Field() fecha: Date;
  @Field(() => String, { nullable: true }) resultado?: string | null;
  @Field(() => String, { nullable: true }) toroSemental?: string | null;
  @Field(() => String, { nullable: true }) idSemen?: string | null;
  @Field(() => String, { nullable: true }) observaciones?: string | null;
  @Field() createdAt: Date;
  @Field() activo: boolean;

  @Field(() => ID) animalId: string;
  @Field(() => UsuarioResumenControl, { nullable: true }) registradoPor?: UsuarioResumenControl;
}
