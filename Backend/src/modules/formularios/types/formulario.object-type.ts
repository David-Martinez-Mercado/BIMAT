import { Field, ID, ObjectType, registerEnumType } from '@nestjs/graphql';
import GraphQLJSON from 'graphql-type-json';
import { TipoFormulario } from '@prisma/client';

registerEnumType(TipoFormulario, { name: 'TipoFormulario' });

@ObjectType()
export class UsuarioCreadorFormulario {
  @Field() nombre: string;
  @Field() apellidos: string;
  @Field(() => String, { nullable: true }) rol?: string;
}

@ObjectType()
export class Formulario {
  @Field(() => ID) id: string;
  @Field(() => TipoFormulario) tipo: TipoFormulario;
  @Field() folio: string;
  @Field(() => GraphQLJSON) datos: unknown;
  @Field() estatus: string;
  @Field(() => String, { nullable: true }) pdfUrl?: string | null;
  @Field(() => String, { nullable: true }) qrCode?: string | null;
  @Field(() => String, { nullable: true }) hashBlockchain?: string | null;
  @Field() createdAt: Date;
  @Field() updatedAt: Date;

  @Field(() => ID) usuarioId: string;
  @Field(() => UsuarioCreadorFormulario, { nullable: true }) usuario?: UsuarioCreadorFormulario;
}

@ObjectType()
export class CompraventaResultado {
  @Field() mensaje: string;
  @Field(() => ID) formularioId: string;
  @Field() folio: string;
}

@ObjectType()
export class MensajeFormulario {
  @Field() mensaje: string;
}
