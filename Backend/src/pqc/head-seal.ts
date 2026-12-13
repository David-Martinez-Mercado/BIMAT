/**
 * Sello firmado de la CABEZA de la cadena, con SLH-DSA-SHA2-128s (FIPS 205).
 *
 * Por que existe: la firma ML-DSA de cada bloque prueba que un bloque es autentico, pero no
 * que la cadena esta COMPLETA. Quien borre los ultimos bloques deja una cadena corta pero
 * perfectamente valida. El sello congela `{indice, hashActual, totalBloques, fecha}` y se
 * guarda FUERA de la base (correo, otro repositorio, impreso): si despues el bloque sellado
 * ya no esta, o su hash cambio, se nota.
 *
 * Por que SLH-DSA y no otra vez ML-DSA: diversidad de algoritmos. ML-DSA se apoya en
 * retículos; SLH-DSA, solo en funciones hash. Si algun dia un avance rompiera los retículos,
 * los sellos ya emitidos seguirian siendo validos. Cuesta firmas grandes (7,856 B) y lentas,
 * que para un sello ocasional no importa.
 *
 * Llave propia (tercera), contexto propio: ni la llave de la cadena ni la de autenticacion
 * pueden producir un sello, ni un sello vale como firma de bloque.
 */

import crypto, { KeyObject } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { idDeLlave, verificarPermisosDeLlave } from './chain-signer';

export const ALGORITMO_SELLO = 'SLH-DSA-SHA2-128s';
export const CONTEXTO_SELLO = 'BIMAT/seal/v1';

export interface Sello {
  version: 1;
  algoritmo: typeof ALGORITMO_SELLO;
  llaveId: string;
  indice: string;
  hashActual: string;
  totalBloques: number;
  fecha: string;
  firma: string; // base64
}

export type CabezaDeCadena = { indice: bigint; hashActual: string; totalBloques: number };
export type ResultadoComparacion = 'COINCIDE' | 'TRUNCADA' | 'REESCRITA';

export function mensajeDeSello(s: Pick<Sello, 'indice' | 'hashActual' | 'totalBloques' | 'fecha'>): Buffer {
  return Buffer.from(`BIMAT-SEAL-v1|${s.indice}|${s.hashActual}|${s.totalBloques}|${s.fecha}`, 'utf8');
}

export function cargarLlaveDeSello(ruta: string): KeyObject {
  verificarPermisosDeLlave(ruta);
  const llave = crypto.createPrivateKey(fs.readFileSync(ruta, 'utf8'));
  if (llave.asymmetricKeyType !== 'slh-dsa-sha2-128s') {
    throw new Error(`[sello] ${ruta} no es una llave ${ALGORITMO_SELLO} (es ${llave.asymmetricKeyType}).`);
  }
  return llave;
}

export function sellarCabeza(llave: KeyObject, cabeza: CabezaDeCadena, ahora: Date = new Date()): Sello {
  const publica = crypto.createPublicKey(llave);
  const base = { indice: cabeza.indice.toString(), hashActual: cabeza.hashActual, totalBloques: cabeza.totalBloques, fecha: ahora.toISOString() };
  const firma = crypto.sign(null, mensajeDeSello(base), { key: llave, context: Buffer.from(CONTEXTO_SELLO, 'utf8') } as crypto.SignKeyObjectInput);
  return { version: 1, algoritmo: ALGORITMO_SELLO, llaveId: idDeLlave(publica), ...base, firma: firma.toString('base64') };
}

export function directorioLlavesDeSello(): string {
  return process.env.SEAL_PUBLIC_KEYS_DIR || path.join(process.cwd(), 'config', 'seal-public-keys');
}

/** La publica sale del repositorio/imagen (nunca de la base) y se identifica por llaveId. */
export function verificarFirmaDeSello(sello: Sello, llavePublica?: KeyObject): boolean {
  if (sello.version !== 1 || sello.algoritmo !== ALGORITMO_SELLO) return false;
  let publica = llavePublica;
  if (!publica) {
    const archivo = path.join(directorioLlavesDeSello(), `${sello.llaveId}.pem`);
    if (!fs.existsSync(archivo)) return false;
    publica = crypto.createPublicKey(fs.readFileSync(archivo, 'utf8'));
  }
  if (idDeLlave(publica) !== sello.llaveId) return false;
  try {
    return crypto.verify(null, mensajeDeSello(sello), { key: publica, context: Buffer.from(CONTEXTO_SELLO, 'utf8') } as crypto.VerifyKeyObjectInput, Buffer.from(sello.firma, 'base64'));
  } catch {
    return false;
  }
}

/**
 * Compara el sello con la cadena actual.
 *  - COINCIDE: el bloque sellado sigue ahi con el mismo hash.
 *  - TRUNCADA: la cadena ya es mas corta que el sello (alguien borro la cola).
 *  - REESCRITA: ese indice existe pero con otro hash (alguien reescribio el historial).
 * Que la cadena sea MAS larga que el sello es lo normal: solo se compara el bloque sellado.
 */
export function compararConCadena(sello: Sello, bloqueEnIndice: { hashActual: string } | null): ResultadoComparacion {
  if (!bloqueEnIndice) return 'TRUNCADA';
  return bloqueEnIndice.hashActual === sello.hashActual ? 'COINCIDE' : 'REESCRITA';
}
