import { Field, Float, ID, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import { Sexo } from '@prisma/client';
import { EventoSanitario } from '../../eventos/types/evento.object-type';
import { HistorialArete } from '../../aretes/types/arete.object-type';
import { LecturaIoT } from '../../iot/types/iot.object-type';

registerEnumType(Sexo, { name: 'Sexo' });

@ObjectType()
export class PropietarioResumenAnimal {
  @Field(() => ID) id: string;
  @Field() nombre: string;
  @Field() apellidos: string;
  @Field(() => String, { nullable: true }) municipio?: string | null;
  @Field(() => String, { nullable: true }) telefono?: string | null;
}

@ObjectType()
export class UppResumenAnimal {
  @Field(() => ID) id: string;
  @Field() claveUPP: string;
  @Field() nombre: string;
  @Field(() => String, { nullable: true }) municipio?: string | null;
}

@ObjectType()
export class AnimalResumen {
  @Field(() => ID) id: string;
  @Field() areteNacional: string;
  @Field(() => String, { nullable: true }) nombre?: string | null;
  @Field(() => Sexo, { nullable: true }) sexo?: Sexo;
}

@ObjectType()
export class Animal {
  @Field(() => ID) id: string;
  @Field() areteNacional: string;
  @Field(() => String, { nullable: true }) areteExportacion?: string | null;
  @Field(() => String, { nullable: true }) rfidTag?: string | null;
  @Field(() => Int, { nullable: true }) loraNodeId?: number | null;
  @Field(() => String, { nullable: true }) nombre?: string | null;
  @Field() raza: string;
  @Field(() => Sexo) sexo: Sexo;
  @Field() fechaNacimiento: Date;
  @Field(() => String, { nullable: true }) color?: string | null;
  @Field(() => Float, { nullable: true }) peso?: number | null;
  @Field(() => Float, { nullable: true }) pesoNacimiento?: number | null;
  @Field(() => String, { nullable: true }) horaNacimiento?: string | null;
  @Field(() => Float, { nullable: true }) condicionCorporal?: number | null;
  @Field(() => String, { nullable: true }) areteNacionalPadre?: string | null;
  @Field(() => String, { nullable: true }) razaPadre?: string | null;
  @Field(() => String, { nullable: true }) tipoParto?: string | null;
  @Field(() => Boolean, { nullable: true }) esGemelar?: boolean | null;
  @Field(() => Int, { nullable: true }) numCriaCamada?: number | null;
  @Field() estatusSanitario: string;
  @Field(() => String, { nullable: true }) proposito?: string | null;
  @Field() activo: boolean;
  @Field(() => String, { nullable: true }) irisHash?: string | null;
  @Field() createdAt: Date;
  @Field() updatedAt: Date;

  @Field(() => ID) propietarioId: string;
  @Field(() => ID) uppId: string;
  @Field(() => PropietarioResumenAnimal, { nullable: true }) propietario?: PropietarioResumenAnimal;
  @Field(() => UppResumenAnimal, { nullable: true }) upp?: UppResumenAnimal;

  @Field(() => ID, { nullable: true }) madreId?: string | null;
  @Field(() => AnimalResumen, { nullable: true }) madre?: AnimalResumen | null;
  @Field(() => [AnimalResumen], { nullable: true }) crias?: AnimalResumen[];

  // Resueltos vía @ResolveField en AnimalesResolver (no son columnas propias del modelo).
  @Field(() => [EventoSanitario], { nullable: true }) eventos?: EventoSanitario[];
  @Field(() => [HistorialArete], { nullable: true }) aretes?: HistorialArete[];
  @Field(() => [LecturaIoT], { nullable: true }) lecturas?: LecturaIoT[];
}

@ObjectType()
export class CrearAnimalResultado {
  @Field(() => Animal) animal: Animal;
  @Field() solicitudExportacionPendiente: boolean;
}

@ObjectType()
export class CambiarPropositoResultado {
  @Field() mensaje: string;
  @Field(() => Animal) animal: Animal;
  @Field({ nullable: true }) solicitudPendiente?: boolean;
}

@ObjectType()
export class CambiarEstatusResultado {
  @Field() mensaje: string;
  @Field(() => Animal) animal: Animal;
}

@ObjectType()
export class EliminarAnimalResultado {
  @Field() mensaje: string;
}

@ObjectType()
export class AnimalesPaginado {
  @Field(() => [Animal]) data: Animal[];
  @Field(() => Int) total: number;
  @Field(() => Int) pagina: number;
  @Field(() => Int) totalPaginas: number;
}
