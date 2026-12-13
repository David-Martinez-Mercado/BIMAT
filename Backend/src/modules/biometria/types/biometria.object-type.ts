import { Field, ID, ObjectType } from '@nestjs/graphql';
import GraphQLJSON from 'graphql-type-json';

// El microservicio Python de iris (puerto 5000) tiene su propio contrato JSON evolutivo
// que este backend solo reenvía/enriquece — se modela como JSON pass-through en vez de
// tipos rígidos, igual criterio que Busqueda/Cuarentena para datos externos/dinámicos.
@ObjectType()
export class BiometriaResultado {
  @Field(() => GraphQLJSON) resultado: unknown;
}

@ObjectType()
export class QrData {
  @Field(() => ID) animal: string;
  @Field(() => String, { nullable: true }) nombre?: string | null;
  @Field() url: string;
  @Field() qrDataUrl: string;
}
