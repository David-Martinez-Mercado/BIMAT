import { Field, Float, ID, ObjectType, registerEnumType } from '@nestjs/graphql';
import { EstatusOferta } from '@prisma/client';

registerEnumType(EstatusOferta, { name: 'EstatusOferta' });

@ObjectType()
export class UppResumenOferta {
  @Field(() => String, { nullable: true }) municipio?: string | null;
}

@ObjectType()
export class AnimalResumenOferta {
  @Field(() => ID) id: string;
  @Field() areteNacional: string;
  @Field(() => String, { nullable: true }) nombre?: string | null;
  @Field(() => String, { nullable: true }) raza?: string;
  @Field(() => String, { nullable: true }) sexo?: string;
  @Field(() => String, { nullable: true }) color?: string | null;
  @Field(() => Float, { nullable: true }) peso?: number | null;
  @Field(() => Date, { nullable: true }) fechaNacimiento?: Date;
  @Field(() => String, { nullable: true }) estatusSanitario?: string;
  @Field(() => String, { nullable: true }) proposito?: string | null;
  @Field(() => UppResumenOferta, { nullable: true }) upp?: UppResumenOferta;
}

@ObjectType()
export class PropietarioResumenOferta {
  @Field() nombre: string;
  @Field() apellidos: string;
  @Field(() => String, { nullable: true }) municipio?: string | null;
}

@ObjectType()
export class OfertaMarketplace {
  @Field(() => ID) id: string;
  @Field(() => Float) precioSolicitado: number;
  @Field(() => Float, { nullable: true }) precioOfertado?: number | null;
  @Field(() => EstatusOferta) estatus: EstatusOferta;
  @Field(() => String, { nullable: true }) descripcion?: string | null;
  @Field(() => String, { nullable: true }) motivoVenta?: string | null;
  @Field() fechaPublicacion: Date;
  @Field(() => Date, { nullable: true }) fechaCierre?: Date | null;

  @Field(() => ID) animalId: string;
  @Field(() => ID) vendedorId: string;
  @Field(() => ID, { nullable: true }) compradorId?: string | null;
  @Field(() => AnimalResumenOferta, { nullable: true }) animal?: AnimalResumenOferta;
  @Field(() => PropietarioResumenOferta, { nullable: true }) vendedor?: PropietarioResumenOferta;
  @Field(() => PropietarioResumenOferta, { nullable: true }) comprador?: PropietarioResumenOferta;
}

@ObjectType()
export class MensajeOferta {
  @Field() mensaje: string;
  @Field(() => String, { nullable: true }) advertencia?: string;
}
