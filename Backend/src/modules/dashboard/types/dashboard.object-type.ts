import { Field, Float, ID, Int, ObjectType } from '@nestjs/graphql';
import GraphQLJSON from 'graphql-type-json';

@ObjectType()
export class DashboardTotales {
  @Field(() => Int, { nullable: true }) animales?: number;
  @Field(() => Int, { nullable: true }) propietarios?: number;
  @Field(() => Int, { nullable: true }) upps?: number;
  @Field(() => Int, { nullable: true }) eventos?: number;
  @Field(() => Int, { nullable: true }) ofertasActivas?: number;
}

@ObjectType()
export class PesoStats {
  @Field(() => Float, { nullable: true }) promedio?: number | null;
  @Field(() => Float, { nullable: true }) max?: number | null;
  @Field(() => Float, { nullable: true }) min?: number | null;
}

@ObjectType()
export class DashboardStats {
  @Field(() => DashboardTotales) totales: DashboardTotales;
  // Resultados de groupBy/aggregaciones — formas heterogéneas según el campo agrupado,
  // se exponen como JSON (mismo criterio que Busqueda/Cuarentena).
  @Field(() => [GraphQLJSON]) animalesPorSexo: unknown[];
  @Field(() => [GraphQLJSON]) animalesPorEstatus: unknown[];
  @Field(() => [GraphQLJSON]) animalesPorProposito: unknown[];
  @Field(() => PesoStats) peso: PesoStats;
  @Field(() => [GraphQLJSON]) tendenciaRegistros: unknown[];
  @Field(() => [GraphQLJSON]) eventosPorTipo: unknown[];
  @Field(() => [GraphQLJSON]) eventosRecientes: unknown[];
  @Field(() => [GraphQLJSON]) ultimosRegistros: unknown[];
}

@ObjectType()
export class Notificacion {
  @Field(() => ID) id: string;
  @Field() tipo: string;
  @Field() icono: string;
  @Field() titulo: string;
  @Field() mensaje: string;
  @Field() severidad: string;
  @Field() fecha: Date;
  @Field() leida: boolean;
  @Field() accion: string;
}

@ObjectType()
export class NotificacionesResultado {
  @Field(() => Int) total: number;
  @Field(() => Int) noLeidas: number;
  @Field(() => [Notificacion]) notificaciones: Notificacion[];
}
