import { Field, Float, ID, Int, ObjectType } from '@nestjs/graphql';
import GraphQLJSON from 'graphql-type-json';

@ObjectType()
export class AnimalResumenIot {
  @Field(() => ID) id: string;
  @Field() areteNacional: string;
  @Field(() => String, { nullable: true }) nombre?: string | null;
  @Field(() => String, { nullable: true }) raza?: string;
}

@ObjectType()
export class LecturaIoT {
  @Field(() => ID) id: string;
  @Field() nodoId: string;
  @Field(() => Float) latitud: number;
  @Field(() => Float) longitud: number;
  @Field(() => Float, { nullable: true }) temperatura?: number | null;
  @Field(() => Int, { nullable: true }) rssi?: number | null;
  @Field(() => Float, { nullable: true }) bateria?: number | null;
  @Field(() => Int, { nullable: true }) ritmoCardiaco?: number | null;
  @Field(() => Int, { nullable: true }) estres?: number | null;
  @Field(() => Float, { nullable: true }) saturacionO2?: number | null;
  @Field(() => String, { nullable: true }) actividad?: string | null;
  @Field() timestamp: Date;
  @Field(() => ID) animalId: string;
  @Field(() => AnimalResumenIot, { nullable: true }) animal?: AnimalResumenIot;
}

@ObjectType()
export class AlertaIoT {
  @Field(() => ID) id: string;
  @Field() tipo: string;
  @Field() mensaje: string;
  @Field() severidad: string;
  @Field() leida: boolean;
  @Field(() => ID, { nullable: true }) animalId?: string | null;
  @Field(() => String, { nullable: true }) nodoId?: string | null;
  @Field(() => Float, { nullable: true }) valor?: number | null;
  @Field(() => Float, { nullable: true }) umbral?: number | null;
  @Field() timestamp: Date;
}

@ObjectType()
export class NodoIoT {
  @Field(() => ID) id: string;
  @Field() nodoId: string;
  @Field() nombre: string;
  @Field(() => String, { nullable: true }) tipo?: string | null;
  @Field(() => String, { nullable: true }) ubicacion?: string | null;
  @Field(() => Float, { nullable: true }) latitud?: number | null;
  @Field(() => Float, { nullable: true }) longitud?: number | null;
  @Field(() => Float, { nullable: true }) bateria?: number | null;
  @Field() activo: boolean;
  @Field(() => Date, { nullable: true }) ultimaConexion?: Date | null;
  @Field() createdAt: Date;
}

@ObjectType()
export class TemperaturaStats {
  @Field(() => Float, { nullable: true }) promedio?: number | null;
  @Field(() => Float, { nullable: true }) max?: number | null;
  @Field(() => Float, { nullable: true }) min?: number | null;
}

@ObjectType()
export class DashboardIot {
  @Field(() => Int) totalLecturas: number;
  @Field(() => Int) alertasNoLeidas: number;
  @Field(() => Int) nodosActivos: number;
  @Field(() => TemperaturaStats) temperatura: TemperaturaStats;
  @Field(() => [LecturaIoT]) ultimasLecturas: LecturaIoT[];
}

@ObjectType()
export class SimularResultado {
  @Field() mensaje: string;
  @Field(() => Int) lecturas: number;
  @Field(() => Int) alertas: number;
}

@ObjectType()
export class MensajeIot {
  @Field() mensaje: string;
}

@ObjectType()
export class NodoMapaDistancias {
  @Field(() => ID) animalId: string;
  @Field() areteNacional: string;
  @Field(() => String, { nullable: true }) nombre?: string | null;
  @Field() nodoId: string;
  @Field(() => Float) latitud: number;
  @Field(() => Float) longitud: number;
  @Field() timestamp: Date;
}

@ObjectType()
export class ParDistancia {
  @Field(() => ID) animalAId: string;
  @Field(() => ID) animalBId: string;
  @Field(() => Float) metros: number;
}

@ObjectType()
export class MapaDistanciasResultado {
  @Field(() => [NodoMapaDistancias]) nodos: NodoMapaDistancias[];
  @Field(() => [ParDistancia]) pares: ParDistancia[];
}
