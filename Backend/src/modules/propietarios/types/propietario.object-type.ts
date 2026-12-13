import { Field, ID, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class Propietario {
  @Field(() => ID) id: string;
  @Field() nombre: string;
  @Field() apellidos: string;
  @Field(() => String, { nullable: true }) email?: string | null;
  @Field(() => String, { nullable: true }) curp?: string | null;
  @Field(() => String, { nullable: true }) rfc?: string | null;
  @Field(() => String, { nullable: true }) telefono?: string | null;
  @Field(() => String, { nullable: true }) direccion?: string | null;
  @Field() municipio: string;
  @Field() estado: string;
  @Field() createdAt: Date;
  @Field() updatedAt: Date;

  // Conteos en vez de arrays anidados completos — los arrays anidados (upps/animales con
  // su detalle) se agregan como @ResolveField en Fase 3, cuando esos módulos ya existan.
  @Field(() => Int) totalAnimales: number;
  @Field(() => Int) totalUpps: number;
}
