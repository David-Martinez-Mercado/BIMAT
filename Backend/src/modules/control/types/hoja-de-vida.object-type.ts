import { Field, ID, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class HojaDeVidaItem {
  @Field(() => ID) id: string;
  @Field() categoria: string; // SANITARIO | PESO | LECHE | REPRODUCTIVO
  @Field() tipo: string;
  @Field() fecha: Date;
  @Field() resumen: string;
  @Field(() => String, { nullable: true }) detalle?: string | null;
  @Field(() => String, { nullable: true }) registradoPor?: string | null;
}
