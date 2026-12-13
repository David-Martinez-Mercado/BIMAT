/**
 * Tokens de dispositivo IoT firmados con ML-DSA-65 (FIPS 204).
 *
 * Reemplaza al JWT HS256 de 30 días con secreto compartido. Diferencias que importan:
 *  - Quien VERIFICA (el guard de ingesta, y a futuro un gateway o un servicio aparte)
 *    solo necesita la llave pública: ya no hace falta repartir un secreto que, filtrado,
 *    permite FABRICAR tokens.
 *  - La firma resiste a un computador cuántico.
 *  - Llave PROPIA (`AUTH_SIGNING_KEY_FILE`) y contexto de dominio `BIMAT/auth/v1`,
 *    distintos de los de la cadena: comprometer una no compromete la otra, y una firma
 *    de bloque no se acepta como token ni al revés.
 *
 * Formato: base64url(cabecera).base64url(carga).base64url(firma). La firma cubre los
 * bytes ASCII "cabecera.carga". Pesa ~4.5 KB por los 3,309 B de la firma: cabe en una
 * cabecera Authorization, pero hay que tenerlo presente en proxys con límites chicos.
 */

import crypto, { KeyObject } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { idDeLlave } from './chain-signer';

export const CONTEXTO_AUTH = 'BIMAT/auth/v1';
const ALG = 'ML-DSA-65';
const TIPO = 'BIMAT-DEVICE';
const MAX_BYTES_TOKEN = 8 * 1024;

export interface CargaToken {
  sub: string;
  rol: string;
  iat: number;
  exp: number;
}

export class TokenInvalidoError extends Error {}

// ── Llaves ───────────────────────────────────────────────────────────────────

interface Firmante { privada: KeyObject; llaveId: string }
let firmante: Firmante | null = null;
let cachePublicas: Map<string, KeyObject> | null = null;
const enMemoria = new Map<string, KeyObject>();

export function directorioLlavesAuth(): string {
  return process.env.AUTH_PUBLIC_KEYS_DIR || path.join(process.cwd(), 'config', 'auth-public-keys');
}

function leerPublicas(): Map<string, KeyObject> {
  const mapa = new Map<string, KeyObject>();
  const dir = directorioLlavesAuth();
  if (!fs.existsSync(dir)) return mapa;
  for (const archivo of fs.readdirSync(dir)) {
    if (!archivo.endsWith('.pem')) continue;
    const publica = crypto.createPublicKey(fs.readFileSync(path.join(dir, archivo), 'utf8'));
    if (publica.asymmetricKeyType === 'ml-dsa-65') mapa.set(idDeLlave(publica), publica);
  }
  return mapa;
}

function llavePublica(kid: string): KeyObject | undefined {
  const local = enMemoria.get(kid);
  if (local) return local;
  if (!cachePublicas) cachePublicas = leerPublicas();
  return cachePublicas.get(kid);
}

export function obtenerFirmanteAuth(): Firmante {
  if (firmante) return firmante;

  if (process.env.NODE_ENV === 'test' && !process.env.AUTH_SIGNING_KEY_FILE) {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ml-dsa-65');
    const llaveId = idDeLlave(publicKey);
    enMemoria.set(llaveId, publicKey);
    firmante = { privada: privateKey, llaveId };
    return firmante;
  }

  const ruta = process.env.AUTH_SIGNING_KEY_FILE;
  if (!ruta) {
    throw new Error('[pqc] AUTH_SIGNING_KEY_FILE no está definida: no se emiten tokens de dispositivo. Genera el par con `npm run pqc:generar-llave -- --tipo auth --salida <ruta>`.');
  }
  if (!fs.existsSync(ruta)) throw new Error(`[pqc] No existe la llave privada de autenticación en ${ruta}`);
  if (process.platform !== 'win32' && (fs.statSync(ruta).mode & 0o077) !== 0) {
    throw new Error(`[pqc] ${ruta} es legible por otros usuarios: chmod 400 ${ruta}`);
  }

  const privada = crypto.createPrivateKey(fs.readFileSync(ruta, 'utf8'));
  if (privada.asymmetricKeyType !== 'ml-dsa-65') {
    throw new Error(`[pqc] La llave de ${ruta} es ${privada.asymmetricKeyType}, se esperaba ml-dsa-65`);
  }
  const llaveId = idDeLlave(crypto.createPublicKey(privada));
  if (!llavePublica(llaveId)) {
    throw new Error(`[pqc] La llave de autenticación ${llaveId.slice(0, 12)}… no tiene su pública en ${directorioLlavesAuth()}`);
  }
  firmante = { privada, llaveId };
  return firmante;
}

// ── Emitir y verificar ───────────────────────────────────────────────────────

const b64u = (b: Buffer | string) => Buffer.from(b).toString('base64url');

export function vigenciaPorDefectoSegundos(): number {
  const dias = Number(process.env.DEVICE_TOKEN_TTL_DAYS ?? 30);
  return (Number.isFinite(dias) && dias > 0 ? dias : 30) * 24 * 3600;
}

export function emitirTokenDispositivo(sub: string, rol: string, vigenciaSegundos = vigenciaPorDefectoSegundos(), ahora = Date.now()): string {
  const { privada, llaveId } = obtenerFirmanteAuth();
  const iat = Math.floor(ahora / 1000);
  const carga: CargaToken = { sub, rol, iat, exp: iat + vigenciaSegundos };
  const cuerpo = `${b64u(JSON.stringify({ alg: ALG, typ: TIPO, kid: llaveId }))}.${b64u(JSON.stringify(carga))}`;
  const firma = crypto.sign(null, Buffer.from(cuerpo, 'ascii'), { key: privada, context: Buffer.from(CONTEXTO_AUTH) });
  return `${cuerpo}.${b64u(firma)}`;
}

export function verificarTokenDispositivo(token: string, ahora = Date.now()): CargaToken {
  if (typeof token !== 'string' || token.length > MAX_BYTES_TOKEN) throw new TokenInvalidoError('token ausente o demasiado grande');
  const partes = token.split('.');
  if (partes.length !== 3) throw new TokenInvalidoError('formato inválido');
  const [h, p, f] = partes;

  let cabecera: { alg?: string; typ?: string; kid?: string };
  let carga: CargaToken;
  try {
    cabecera = JSON.parse(Buffer.from(h, 'base64url').toString('utf8'));
    carga = JSON.parse(Buffer.from(p, 'base64url').toString('utf8'));
  } catch {
    throw new TokenInvalidoError('cabecera o carga ilegibles');
  }
  // alg se exige EXACTO y no se lee de la cabecera para elegir el verificador: el
  // clásico "alg: none" / confusión de algoritmos no tiene a dónde agarrarse.
  if (cabecera.alg !== ALG || cabecera.typ !== TIPO || !cabecera.kid) throw new TokenInvalidoError('cabecera no soportada');

  const publica = llavePublica(cabecera.kid);
  if (!publica) throw new TokenInvalidoError('llave desconocida');

  let ok = false;
  try {
    ok = crypto.verify(null, Buffer.from(`${h}.${p}`, 'ascii'), { key: publica, context: Buffer.from(CONTEXTO_AUTH) }, Buffer.from(f, 'base64url'));
  } catch {
    ok = false;
  }
  if (!ok) throw new TokenInvalidoError('firma inválida');

  if (typeof carga.sub !== 'string' || typeof carga.rol !== 'string' || typeof carga.exp !== 'number') throw new TokenInvalidoError('carga incompleta');
  if (Math.floor(ahora / 1000) >= carga.exp) throw new TokenInvalidoError('token vencido');
  return carga;
}

export function __reiniciarAuthParaPruebas(): void {
  firmante = null;
  cachePublicas = null;
  enMemoria.clear();
}
