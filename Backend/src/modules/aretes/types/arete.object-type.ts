import { Field, ID, Int, ObjectType } from '@nestjs/graphql';
import GraphQLJSON from 'graphql-type-json';

@ObjectType()
export class PropietarioResumenArete {
  @Field() nombre: string;
  @Field() apellidos: string;
}

@ObjectType()
export class UppResumenArete {
  @Field() claveUPP: string;
  @Field() nombre: string;
}

@ObjectType()
export class AnimalResumenArete {
  @Field(() => ID) id: string;
  @Field() areteNacional: string;
  @Field(() => String, { nullable: true }) nombre?: string | null;
  @Field(() => String, { nullable: true }) raza?: string;
  @Field(() => Boolean, { nullable: true }) activo?: boolean;
  @Field(() => PropietarioResumenArete, { nullable: true }) propietario?: PropietarioResumenArete;
  @Field(() => UppResumenArete, { nullable: true }) upp?: UppResumenArete;
}

@ObjectType()
export class HistorialArete {
  @Field(() => ID) id: string;
  @Field() tipoArete: string;
  @Field() numeroArete: string;
  @Field() accion: string;
  @Field(() => String, { nullable: true }) motivo?: string | null;
  @Field() fecha: Date;

  @Field(() => ID) animalId: string;
  @Field(() => AnimalResumenArete, { nullable: true }) animal?: AnimalResumenArete;
}

@ObjectType()
export class AreteDisponible {
  @Field(() => ID) id: string;
  @Field() numero: string;
  @Field() tipo: string;
  @Field() asignado: boolean;
  @Field(() => ID, { nullable: true }) animalId?: string | null;
  @Field() createdAt: Date;
}

@ObjectType()
export class UsuarioResumenFormulario {
  @Field() nombre: string;
  @Field() apellidos: string;
  @Field() email: string;
}

@ObjectType()
export class PoolAgregarResultado {
  @Field() mensaje: string;
  @Field() tipo: string;
  @Field(() => Int) total: number;
}

@ObjectType()
export class ExportacionAprobarResultado {
  @Field() mensaje: string;
  @Field() areteAsignado: string;
}

@ObjectType()
export class SolicitudExportacion {
  @Field(() => ID) id: string;
  @Field() folio: string;
  @Field() estatus: string;
  @Field(() => GraphQLJSON) datos: unknown;
  @Field() createdAt: Date;
  @Field(() => UsuarioResumenFormulario, { nullable: true }) usuario?: UsuarioResumenFormulario;
}
