import { Field, ID, ObjectType, registerEnumType } from '@nestjs/graphql';
import { Rol, EstatusUsuario, TipoSuspension } from '@prisma/client';

registerEnumType(Rol, { name: 'Rol' });
registerEnumType(EstatusUsuario, { name: 'EstatusUsuario' });
registerEnumType(TipoSuspension, { name: 'TipoSuspension' });

@ObjectType()
export class DocumentoUsuarioResumen {
  @Field(() => ID) id: string;
  @Field() tipo: string;
  @Field() nombreArchivo: string;
  @Field() createdAt: Date;
}

@ObjectType()
export class Usuario {
  @Field(() => ID) id: string;
  @Field() email: string;
  @Field() nombre: string;
  @Field() apellidos: string;
  @Field(() => Rol) rol: Rol;
  @Field(() => String, { nullable: true }) telefono?: string | null;
  @Field(() => EstatusUsuario) estatus: EstatusUsuario;
  @Field(() => String, { nullable: true }) rfc?: string | null;
  @Field(() => String, { nullable: true }) curp?: string | null;
  @Field(() => String, { nullable: true }) direccion?: string | null;
  @Field(() => String, { nullable: true }) municipio?: string | null;
  @Field(() => String, { nullable: true }) estado?: string | null;
  @Field(() => String, { nullable: true }) cedulaProfesional?: string | null;
  @Field(() => String, { nullable: true }) credencialSenasica?: string | null;
  @Field(() => Date, { nullable: true }) vigenciaCredencial?: Date | null;
  @Field(() => String, { nullable: true }) ddr?: string | null;
  @Field() esSuperAdmin: boolean;
  @Field() esPrimario: boolean;
  @Field(() => String, { nullable: true }) motivoSuspension?: string | null;
  @Field(() => TipoSuspension, { nullable: true }) tipoSuspension?: TipoSuspension | null;
  @Field(() => Date, { nullable: true }) suspendidoAt?: Date | null;
  @Field() createdAt: Date;
  @Field(() => [DocumentoUsuarioResumen], { nullable: true }) documentos?: DocumentoUsuarioResumen[];
}
