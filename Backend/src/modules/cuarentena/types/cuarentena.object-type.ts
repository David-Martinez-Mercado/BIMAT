import { Field, ID, ObjectType } from '@nestjs/graphql';
import GraphQLJSON from 'graphql-type-json';

@ObjectType()
export class PropietarioResumenCuarentena {
  @Field() nombre: string;
  @Field() apellidos: string;
}

@ObjectType()
export class UppConPropietario {
  @Field(() => ID) id: string;
  @Field() claveUPP: string;
  @Field() nombre: string;
  @Field() estatusSanitario: string;
  @Field() municipio: string;
  @Field() estado: string;
  @Field(() => PropietarioResumenCuarentena, { nullable: true }) propietario?: PropietarioResumenCuarentena;
}

// vendidos/comprados se derivan de Formulario.datos (JSON dinámico, distintas llaves
// según dirección del movimiento) — se exponen como JSON tal cual hacía el Express viejo,
// en vez de forzar un ObjectType rígido sobre datos inherentemente dinámicos.
@ObjectType()
export class InvestigacionUpp {
  @Field(() => UppConPropietario) upp: UppConPropietario;
  @Field(() => [GraphQLJSON]) vendidos: unknown[];
  @Field(() => [GraphQLJSON]) comprados: unknown[];
}

@ObjectType()
export class ActivarCuarentenaResultado {
  @Field() mensaje: string;
  @Field(() => UppConPropietario) upp: UppConPropietario;
  @Field(() => [GraphQLJSON]) vendidos: unknown[];
  @Field(() => [GraphQLJSON]) comprados: unknown[];
}

@ObjectType()
export class MensajeResultado {
  @Field() mensaje: string;
}

@ObjectType()
export class AnimalResumenCuarentena {
  @Field(() => ID) id: string;
  @Field() areteNacional: string;
  @Field(() => String, { nullable: true }) nombre?: string | null;
  @Field(() => String, { nullable: true }) uppNombre?: string;
}

@ObjectType()
export class AlertaCuarentena {
  @Field(() => ID) id: string;
  @Field() tipo: string;
  @Field() mensaje: string;
  @Field() severidad: string;
  @Field() leida: boolean;
  @Field(() => ID, { nullable: true }) animalId?: string | null;
  @Field() timestamp: Date;
  @Field(() => AnimalResumenCuarentena, { nullable: true }) animal?: AnimalResumenCuarentena;
}
