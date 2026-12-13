import { Field, Int, ObjectType } from '@nestjs/graphql';
import GraphQLJSON from 'graphql-type-json';

// Las formas de animales/propietarios/upps varían según rol (p.ej. teléfono solo visible
// para ADMIN/MVZ) y el historial anida eventos+aretes completos — se exponen como JSON,
// igual que en Cuarentena, en vez de forzar tipos rígidos sobre resultados condicionales.
@ObjectType()
export class BusquedaCategoria {
  @Field(() => [GraphQLJSON]) data: unknown[];
  @Field(() => Int) total: number;
}

@ObjectType()
export class BusquedaResultados {
  @Field(() => BusquedaCategoria) animales: BusquedaCategoria;
  @Field(() => BusquedaCategoria) propietarios: BusquedaCategoria;
  @Field(() => BusquedaCategoria) upps: BusquedaCategoria;
}

@ObjectType()
export class BusquedaGlobal {
  @Field() termino: string;
  @Field(() => BusquedaResultados) resultados: BusquedaResultados;
  @Field(() => Int) totalResultados: number;
}

@ObjectType()
export class ResumenSalud {
  @Field() estatusActual: string;
  @Field(() => Int) totalPruebasTB: number;
  @Field(() => GraphQLJSON, { nullable: true }) ultimaPruebaTB?: unknown;
  @Field(() => Int) totalPruebasBR: number;
  @Field(() => GraphQLJSON, { nullable: true }) ultimaPruebaBR?: unknown;
  @Field(() => Int) totalVacunas: number;
  @Field(() => GraphQLJSON, { nullable: true }) ultimaVacuna?: unknown;
  @Field(() => Int) totalEventos: number;
}

@ObjectType()
export class HistorialPorArete {
  @Field(() => GraphQLJSON) animal: unknown;
  @Field(() => ResumenSalud) resumenSalud: ResumenSalud;
}

@ObjectType()
export class EstadisticaMunicipio {
  @Field() municipio: string;
  @Field(() => Int) animales: number;
}

@ObjectType()
export class EstadisticaRaza {
  @Field() raza: string;
  @Field(() => Int) total: number;
}
