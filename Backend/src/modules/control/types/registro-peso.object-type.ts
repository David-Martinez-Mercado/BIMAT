import { Field, ID, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class UsuarioResumenControl {
  @Field(() => ID) id: string;
  @Field() nombre: string;
  @Field() apellidos: string;
}

@ObjectType()
export class RegistroPeso {
  @Field(() => ID) id: string;
  @Field() peso: number;
  @Field() fecha: Date;
  @Field(() => String, { nullable: true }) observaciones?: string | null;
  @Field() createdAt: Date;
  @Field() activo: boolean;

  @Field(() => ID) animalId: string;
  @Field(() => UsuarioResumenControl, { nullable: true }) registradoPor?: UsuarioResumenControl;
}

@ObjectType()
export class RegistrosPesoPaginado {
  @Field(() => [RegistroPeso]) data: RegistroPeso[];
  @Field(() => Int) total: number;
  @Field(() => Int) pagina: number;
  @Field(() => Int) totalPaginas: number;
}

@ObjectType()
export class MensajeControl {
  @Field() mensaje: string;
}
