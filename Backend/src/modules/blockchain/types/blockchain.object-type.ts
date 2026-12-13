import { Field, ID, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import GraphQLJSON from 'graphql-type-json';

export enum TipoRegistroGQL {
  animal = 'animal', evento = 'evento', certificado = 'certificado', venta = 'venta',
  usuario = 'usuario', propietario = 'propietario', upp = 'upp', formulario = 'formulario',
  historial_arete = 'historial_arete', documento = 'documento',
}
registerEnumType(TipoRegistroGQL, { name: 'TipoRegistro' });

@ObjectType()
export class BloqueSimulado {
  @Field(() => ID) id: string;
  // Orden real de la cadena. Se expone como String porque es un BigInt de Postgres
  // y GraphQL Int se queda corto.
  @Field(() => String) indice: string;
  @Field() hashActual: string;
  @Field() hashAnterior: string;
  @Field() tipoRegistro: string;
  @Field() referenciaId: string;
  @Field() hashDatos: string;
  @Field() funcionMatem: string;
  @Field() hashFinal: string;
  @Field() timestamp: Date;
  // Firma post-cuantica (ML-DSA-65). La firma en si (3.3 KB) no se expone en los
  // listados; quien quiera verificarla recorre la cadena con verificarCadenaCompleta.
  @Field() firmado: boolean;
  @Field(() => String, { nullable: true }) algoritmoFirma?: string | null;
  @Field(() => String, { nullable: true }) llaveId?: string | null;
}

@ObjectType()
export class CadenaPaginada {
  @Field(() => Int) total: number;
  @Field(() => Int) pagina: number;
  @Field(() => Int) porPagina: number;
  @Field(() => Int) totalPaginas: number;
  @Field(() => [BloqueSimulado]) bloques: BloqueSimulado[];
}

@ObjectType()
export class RegistrarResultado {
  @Field() mensaje: string;
  @Field(() => ID) blockId: string;
  @Field() hashActual: string;
  @Field() hashFinal: string;
}

@ObjectType()
export class ResultadoVerificacion {
  @Field() valido: boolean;
  @Field() tipoAlerta: string;
  @Field() hashEsperado: string;
  @Field(() => String, { nullable: true }) hashAlmacenado?: string | null;
  @Field() mensaje: string;
}

@ObjectType()
export class BloqueCorrupto {
  @Field(() => Int) indice: number;
  @Field(() => String) indiceCadena: string;
  @Field(() => ID) id: string;
  @Field() tipo: string;
  @Field() referenciaId: string;
  // HASH_ALTERADO | HASH_FINAL_ALTERADO | PADRE_AUSENTE | ORDEN_INCONSISTENTE | HUECO_DE_INDICE
  // | FIRMA_INVALIDA | FIRMA_AUSENTE
  @Field(() => [String]) motivos: string[];
}

@ObjectType()
export class ResultadoCadena {
  @Field() integra: boolean;
  @Field(() => Int) totalBloques: number;
  @Field(() => Int) segmentos: number;
  @Field(() => [BloqueCorrupto]) bloquesCorruptos: BloqueCorrupto[];
  // Bloques con firma ML-DSA valida, y bloques anteriores a la politica de firmas.
  @Field(() => Int) bloquesFirmados: number;
  @Field(() => Int) bloquesSinFirmaLegado: number;
  @Field() mensaje: string;
}

@ObjectType()
export class LogIntegridad {
  @Field(() => ID) id: string;
  @Field() tipoAlerta: string;
  @Field() tipoRegistro: string;
  @Field() referenciaId: string;
  @Field(() => String, { nullable: true }) detalles?: string | null;
  @Field() timestamp: Date;
  @Field(() => Date, { nullable: true }) revisadaEn?: Date | null;
  @Field(() => String, { nullable: true }) revisadaPor?: string | null;
}

@ObjectType()
export class AlertasResultado {
  @Field(() => Int) total: number;
  @Field(() => Int) pagina: number;
  @Field(() => [GraphQLJSON]) resumen: unknown[];
  @Field(() => [LogIntegridad]) logs: LogIntegridad[];
}

@ObjectType()
export class MensajeBlockchain {
  @Field() mensaje: string;
}

@ObjectType()
export class AuditoriaResultado {
  @Field() tipo: string;
  @Field(() => ID) referenciaId: string;
  @Field(() => Int) totalRegistros: number;
  @Field(() => Date, { nullable: true }) primerRegistro?: Date | null;
  @Field(() => Date, { nullable: true }) ultimoRegistro?: Date | null;
  @Field(() => [BloqueSimulado]) historialBloques: BloqueSimulado[];
  @Field(() => [LogIntegridad]) logsIntegridad: LogIntegridad[];
}

@ObjectType()
export class CertificadoResultado {
  @Field() mensaje: string;
  @Field() folio: string;
  @Field() rutaArchivo: string;
  @Field(() => GraphQLJSON) certificado: unknown;
}

@ObjectType()
export class ResultadoVerificacionCertificado {
  @Field() valido: boolean;
  @Field() folio: string;
  @Field() mensaje: string;
  @Field(() => GraphQLJSON) detalles: unknown;
}

@ObjectType()
export class HashDemoResultado {
  @Field() input: string;
  @Field() timestamp: string;
  @Field() sha256: string;
  @Field() funcionMatematica: string;
  @Field() hashFinal: string;
  @Field(() => GraphQLJSON) descripcion: unknown;
}
