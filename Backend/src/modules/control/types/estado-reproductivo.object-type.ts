import { Field, ID, Int, ObjectType, registerEnumType } from '@nestjs/graphql';

export enum EstadoReproductivo {
  VACIA = 'VACIA',
  EN_CELO_ESPERADO = 'EN_CELO_ESPERADO',
  SERVIDA = 'SERVIDA',
  GESTANTE = 'GESTANTE',
  PROXIMA_A_PARIR = 'PROXIMA_A_PARIR',
  SECA = 'SECA',
}

registerEnumType(EstadoReproductivo, { name: 'EstadoReproductivo' });

@ObjectType()
export class EstadoReproductivoResult {
  @Field(() => ID) animalId: string;
  @Field(() => EstadoReproductivo) estadoReproductivo: EstadoReproductivo;
  @Field(() => Int, { nullable: true }) diasAbiertos?: number | null;
  @Field(() => Date, { nullable: true }) fechaProbableParto?: Date | null;
  @Field(() => Date, { nullable: true }) proximoCeloEsperado?: Date | null;
}
