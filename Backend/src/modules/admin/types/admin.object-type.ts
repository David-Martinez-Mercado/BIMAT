import { Field, Int, ObjectType } from '@nestjs/graphql';
import { Usuario } from '../../../auth/types/usuario.object-type';

@ObjectType()
export class PendientesResultado {
  @Field(() => Int) total: number;
  @Field(() => [Usuario]) pendientes: Usuario[];
}

@ObjectType()
export class UsuariosResultado {
  @Field(() => Int) total: number;
  @Field(() => [Usuario]) usuarios: Usuario[];
}

@ObjectType()
export class UsuarioMensajeResultado {
  @Field() mensaje: string;
  @Field(() => Usuario) usuario: Usuario;
}

@ObjectType()
export class MensajeAdmin {
  @Field() mensaje: string;
}
