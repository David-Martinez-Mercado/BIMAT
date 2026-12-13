/**
 * Firma post-cuántica de los bloques de la cadena de integridad.
 *
 * Qué problema resuelve. La cadena era SHA-256 + una sal compartida: quien tuviera la
 * sal y escritura en la base podía reescribir TODA la cadena de forma consistente, y no
 * había forma de probar quién escribió un bloque. Aquí cada bloque se firma con ML-DSA-65
 * (FIPS 204, categoría 3 de NIST), una firma que tampoco cae ante un computador cuántico.
 *
 * Reglas de diseño:
 *  - La llave PRIVADA vive en un archivo fuera de la base (secreto de Docker) y nunca
 *    se guarda ni se registra. Un atacante con solo acceso a la base no puede firmar.
 *  - Las llaves PÚBLICAS viven en `config/chain-public-keys/`, versionadas con el código y
 *    dentro de la imagen, NO en la base: si estuvieran en la tabla, quien escribiera en
 *    ella insertaría su propia pública y refirmaría todo.
 *  - Contexto de dominio `BIMAT/chain/v1`: una firma de la cadena no vale como firma de
 *    autenticación (`BIMAT/auth/v1`) ni al revés, aunque alguien reutilizara una llave.
 *  - Se firma `BIMAT-CHAIN-v1|<indice>|<hashActual>`. `hashActual` ya cubre el enlace con
 *    el bloque anterior y el contenido; `indice` ata la firma a su posición.
 *  - Falla cerrado: sin llave configurada no se escribe un bloque sin firma.
 */

import crypto, { KeyObject } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const ALGORITMO_FIRMA = 'ML-DSA-65';
export const CONTEXTO_CADENA = 'BIMAT/chain/v1';
const PREFIJO_MENSAJE = 'BIMAT-CHAIN-v1';

export interface FirmaBloque {
  firma: string; // base64
  algoritmoFirma: string;
  llaveId: string;
}

export interface BloqueFirmable {
  indice: bigint | number | string;
  hashActual: string;
  firma?: string | null;
  algoritmoFirma?: string | null;
  llaveId?: string | null;
}

export type EstadoFirma = 'VALIDA' | 'SIN_FIRMA' | 'INVALIDA';

export interface PoliticaFirmas {
  /** Desde qué índice la firma es obligatoria. null = se detecta con el primer bloque firmado. */
  firmasObligatoriasDesde: bigint | null;
  /** llaveId -> índice desde el cual esa llave ya no es de fiar. */
  revocadas: Map<string, bigint>;
}

// ── Mensaje y huella de llave ────────────────────────────────────────────────

export function mensajeDeBloque(indice: bigint | number | string, hashActual: string): Buffer {
  return Buffer.from(`${PREFIJO_MENSAJE}|${indice.toString()}|${hashActual}`, 'utf8');
}

/** Identificador estable de una llave: SHA-256 de su SPKI DER, en hex. */
export function idDeLlave(publica: KeyObject): string {
  const der = publica.export({ format: 'der', type: 'spki' });
  return crypto.createHash('sha256').update(der).digest('hex');
}

// ── Directorio de llaves públicas y política ─────────────────────────────────

const enMemoria = new Map<string, KeyObject>(); // llaves de prueba / registradas en caliente

export function directorioLlavesPublicas(): string {
  return process.env.BLOCKCHAIN_PUBLIC_KEYS_DIR || path.join(process.cwd(), 'config', 'chain-public-keys');
}

function leerLlavesDelDirectorio(): Map<string, KeyObject> {
  const llaves = new Map<string, KeyObject>();
  const dir = directorioLlavesPublicas();
  if (!fs.existsSync(dir)) return llaves;
  for (const archivo of fs.readdirSync(dir)) {
    if (!archivo.endsWith('.pem')) continue;
    const pem = fs.readFileSync(path.join(dir, archivo), 'utf8');
    const publica = crypto.createPublicKey(pem);
    if (publica.asymmetricKeyType !== 'ml-dsa-65') continue;
    llaves.set(idDeLlave(publica), publica);
  }
  return llaves;
}

let cacheDirectorio: Map<string, KeyObject> | null = null;

export function llavePublica(llaveId: string): KeyObject | undefined {
  const local = enMemoria.get(llaveId);
  if (local) return local;
  if (!cacheDirectorio) cacheDirectorio = leerLlavesDelDirectorio();
  return cacheDirectorio.get(llaveId);
}

export function cargarPolitica(): PoliticaFirmas {
  const vacia: PoliticaFirmas = { firmasObligatoriasDesde: null, revocadas: new Map() };
  // Bajo Jest solo se lee el directorio si la prueba lo pide a propósito.
  if (process.env.NODE_ENV === 'test' && !process.env.BLOCKCHAIN_PUBLIC_KEYS_DIR) return vacia;
  const archivo = path.join(directorioLlavesPublicas(), 'politica.json');
  if (!fs.existsSync(archivo)) return vacia;

  const crudo = JSON.parse(fs.readFileSync(archivo, 'utf8')) as {
    firmasObligatoriasDesde?: string | number | null;
    revocadas?: Record<string, string | number>;
  };
  return {
    firmasObligatoriasDesde: crudo.firmasObligatoriasDesde == null ? null : BigInt(crudo.firmasObligatoriasDesde),
    revocadas: new Map(Object.entries(crudo.revocadas ?? {}).map(([id, desde]) => [id, BigInt(desde)])),
  };
}

// ── Firmante (llave privada) ─────────────────────────────────────────────────

interface Firmante {
  privada: KeyObject;
  llaveId: string;
}

let firmante: Firmante | null = null;

/**
 * La llave privada no puede ser legible por otros usuarios del sistema. En Windows los
 * bits de modo no significan nada. En Docker Desktop (Windows/macOS) un bind mount aparece
 * como 0777 aunque el archivo este protegido en el host: ahi, y solo ahi, se puede
 * relajar con PQC_PERMISOS_ESTRICTOS=false. En el servidor Linux NO se relaja.
 */
export function verificarPermisosDeLlave(ruta: string): void {
  if (process.platform === 'win32') return;
  const modo = fs.statSync(ruta).mode & 0o777;
  if ((modo & 0o077) === 0) return;
  if (process.env.PQC_PERMISOS_ESTRICTOS === 'false') {
    console.warn(`[pqc] AVISO: ${ruta} tiene permisos ${modo.toString(8)} y PQC_PERMISOS_ESTRICTOS=false lo permite. No uses esto en un servidor.`);
    return;
  }
  throw new Error(
    `[pqc] ${ruta} tiene permisos ${modo.toString(8)}: la llave privada no puede ser legible por otros. `
    + 'Ejecuta: chmod 400 ' + ruta,
  );
}

export function obtenerFirmante(): Firmante {
  if (firmante) return firmante;

  if (process.env.NODE_ENV === 'test' && !process.env.BLOCKCHAIN_SIGNING_KEY_FILE) {
    // Par efímero solo en memoria: las pruebas firman y verifican sin tocar disco.
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ml-dsa-65');
    const llaveId = idDeLlave(publicKey);
    enMemoria.set(llaveId, publicKey);
    firmante = { privada: privateKey, llaveId };
    return firmante;
  }

  const ruta = process.env.BLOCKCHAIN_SIGNING_KEY_FILE;
  if (!ruta) {
    throw new Error(
      '[pqc] BLOCKCHAIN_SIGNING_KEY_FILE no está definida: no se escribe ningún bloque sin firma. '
      + 'Genera el par con `npm run blockchain:generar-llave`.',
    );
  }
  if (!fs.existsSync(ruta)) throw new Error(`[pqc] No existe la llave privada de la cadena en ${ruta}`);
  verificarPermisosDeLlave(ruta);

  const privada = crypto.createPrivateKey(fs.readFileSync(ruta, 'utf8'));
  if (privada.asymmetricKeyType !== 'ml-dsa-65') {
    throw new Error(`[pqc] La llave de ${ruta} es ${privada.asymmetricKeyType}, se esperaba ml-dsa-65`);
  }
  const publica = crypto.createPublicKey(privada);
  const llaveId = idDeLlave(publica);

  // La pública correspondiente debe estar en el repositorio/imagen; si no, nadie podría
  // verificar lo que esta llave firme (ni siquiera este mismo proceso).
  if (!llavePublica(llaveId)) {
    throw new Error(
      `[pqc] La llave privada ${llaveId.slice(0, 12)}… no tiene su pública en ${directorioLlavesPublicas()}. `
      + 'Agrega el .pem público (lo imprime blockchain:generar-llave) y reconstruye la imagen.',
    );
  }
  firmante = { privada, llaveId };
  return firmante;
}

export function llaveDeFirmaConfigurada(): boolean {
  try {
    obtenerFirmante();
    return true;
  } catch {
    return false;
  }
}

// ── Firmar y verificar ───────────────────────────────────────────────────────

export function firmarMensaje(privada: KeyObject, llaveId: string, indice: bigint | number | string, hashActual: string): FirmaBloque {
  const firma = crypto.sign(null, mensajeDeBloque(indice, hashActual), {
    key: privada,
    context: Buffer.from(CONTEXTO_CADENA),
  });
  return { firma: firma.toString('base64'), algoritmoFirma: ALGORITMO_FIRMA, llaveId };
}

export function firmarBloque(indice: bigint | number | string, hashActual: string): FirmaBloque {
  const { privada, llaveId } = obtenerFirmante();
  return firmarMensaje(privada, llaveId, indice, hashActual);
}

export function verificarFirmaBloque(b: BloqueFirmable, politica: PoliticaFirmas = cargarPolitica()): { estado: EstadoFirma; detalle?: string } {
  if (!b.firma) return { estado: 'SIN_FIRMA' };
  if (b.algoritmoFirma !== ALGORITMO_FIRMA) return { estado: 'INVALIDA', detalle: `algoritmo no soportado: ${b.algoritmoFirma}` };
  if (!b.llaveId) return { estado: 'INVALIDA', detalle: 'bloque firmado sin llaveId' };

  const publica = llavePublica(b.llaveId);
  if (!publica) return { estado: 'INVALIDA', detalle: `llave ${b.llaveId.slice(0, 12)}… desconocida` };

  const revocadaDesde = politica.revocadas.get(b.llaveId);
  if (revocadaDesde !== undefined && BigInt(b.indice) >= revocadaDesde) {
    return { estado: 'INVALIDA', detalle: `llave revocada desde el índice ${revocadaDesde}` };
  }

  let ok = false;
  try {
    ok = crypto.verify(
      null,
      mensajeDeBloque(b.indice, b.hashActual),
      { key: publica, context: Buffer.from(CONTEXTO_CADENA) },
      Buffer.from(b.firma, 'base64'),
    );
  } catch {
    ok = false;
  }
  return ok ? { estado: 'VALIDA' } : { estado: 'INVALIDA', detalle: 'la firma no corresponde al bloque' };
}

/** Solo para pruebas: olvida el firmante y las cachés para poder reconfigurar el entorno. */
export function __reiniciarParaPruebas(): void {
  firmante = null;
  cacheDirectorio = null;
  enMemoria.clear();
}
