import { Field, Float, ID, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import { EstatusAprobacionUpp } from '@prisma/client';

registerEnumType(EstatusAprobacionUpp, { name: 'EstatusAprobacionUpp' });

@ObjectType()
export class PropietarioResumen {
  @Field(() => ID) id: string;
  @Field() nombre: string;
  @Field() apellidos: string;
}

@ObjectType()
export class UPP {
  @Field(() => ID) id: string;
  @Field() claveUPP: string;
  @Field() nombre: string;
  @Field(() => String, { nullable: true }) direccion?: string | null;
  @Field() municipio: string;
  @Field() estado: string;
  @Field(() => String, { nullable: true }) telefono?: string | null;
  @Field(() => String, { nullable: true }) email?: string | null;
  @Field(() => Float, { nullable: true }) latitud?: number | null;
  @Field(() => Float, { nullable: true }) longitud?: number | null;
  @Field(() => String, { nullable: true }) tipoExplotacion?: string | null;
  @Field() estatusSanitario: string;
  @Field(() => Float, { nullable: true }) superficieHa?: number | null;
  @Field(() => Int, { nullable: true }) capacidadAnimales?: number | null;
  @Field() activa: boolean;
  @Field(() => EstatusAprobacionUpp) estatusAprobacion: EstatusAprobacionUpp;
  @Field(() => String, { nullable: true }) motivoRechazo?: string | null;
  @Field(() => String, { nullable: true }) loraNetworkKey?: string | null;
  @Field() createdAt: Date;
  @Field() updatedAt: Date;

  @Field(() => ID) propietarioId: string;
  @Field(() => PropietarioResumen, { nullable: true }) propietario?: PropietarioResumen;
  @Field(() => Int, { nullable: true }) totalAnimales?: number;
  // Lista completa de animales activos — se agrega vía @ResolveField cuando el módulo
  // Animales ya tenga su propio ObjectType (siguiente submódulo de esta misma fase).
}

@ObjectType()
export class MensajeUpp {
  @Field() mensaje: string;
}
