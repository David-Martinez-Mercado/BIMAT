import { Field, ID, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import { TipoEvento } from '@prisma/client';

registerEnumType(TipoEvento, { name: 'TipoEvento' });

@ObjectType()
export class PropietarioResumenEvento {
  @Field() nombre: string;
  @Field() apellidos: string;
  @Field(() => String, { nullable: true }) telefono?: string | null;
}

@ObjectType()
export class UppResumenEvento {
  @Field() claveUPP: string;
  @Field() nombre: string;
  @Field(() => String, { nullable: true }) municipio?: string | null;
}

@ObjectType()
export class AnimalResumenEvento {
  @Field(() => ID) id: string;
  @Field() areteNacional: string;
  @Field(() => String, { nullable: true }) nombre?: string | null;
  @Field(() => String, { nullable: true }) raza?: string;
  @Field(() => String, { nullable: true }) estatusSanitario?: string;
  @Field(() => PropietarioResumenEvento, { nullable: true }) propietario?: PropietarioResumenEvento;
  @Field(() => UppResumenEvento, { nullable: true }) upp?: UppResumenEvento;
}

@ObjectType()
export class EventoSanitario {
  @Field(() => ID) id: string;
  @Field(() => TipoEvento) tipo: TipoEvento;
  @Field(() => String, { nullable: true }) descripcion?: string | null;
  @Field() fecha: Date;
  @Field(() => String, { nullable: true }) resultado?: string | null;
  @Field(() => String, { nullable: true }) mvzResponsable?: string | null;
  @Field(() => String, { nullable: true }) cedulaMvz?: string | null;
  @Field(() => String, { nullable: true }) observaciones?: string | null;
  @Field(() => String, { nullable: true }) lote?: string | null;
  @Field(() => Date, { nullable: true }) proximaFecha?: Date | null;
  @Field() createdAt: Date;

  @Field(() => ID) animalId: string;
  @Field(() => AnimalResumenEvento, { nullable: true }) animal?: AnimalResumenEvento;
}

@ObjectType()
export class CrearEventoLoteResultado {
  @Field() mensaje: string;
  @Field(() => Int) total: number;
}

@ObjectType()
export class MensajeEvento {
  @Field() mensaje: string;
}

@ObjectType()
export class EventosPaginado {
  @Field(() => [EventoSanitario]) data: EventoSanitario[];
  @Field(() => Int) total: number;
  @Field(() => Int) pagina: number;
  @Field(() => Int) totalPaginas: number;
}
