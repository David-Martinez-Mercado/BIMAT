/**
 * SIGGAN — Núcleo criptográfico de la cadena de integridad.
 *
 * Este archivo existe por una razón concreta: el algoritmo estaba escrito DOS veces,
 * byte a byte idéntico, en `src/services/blockchain.service.ts` (Express, heredado) y
 * en `src/modules/blockchain/blockchain.service.ts` (NestJS, el que corre en
 * producción), y ambos escriben en la MISMA tabla. Dos copias de una fórmula de
 * hash sobre datos compartidos no es duplicación de código: es una bomba de tiempo,
 * porque el día que una de las dos cambie, la otra declarará corrupta la cadena
 * entera sin que nadie haya tocado un solo bloque.
 *
 * Aquí vive la fórmula. Los dos árboles la importan y ninguno la reimplementa.
 *
 *   hashDatos  = SHA256(payload)
 *   funcionMat = F(payload) = Σ ASCII(cᵢ)·Pᵢ^(i+1) mod 1_000_000_007
 *   hashFinal  = SHA256( hashDatos + funcionMat + SALT + timestamp )
 *   hashActual = SHA256( hashAnterior + tipo + referenciaId + hashFinal + timestamp )
 */

import crypto from 'crypto';

// La sal es lo único que un atacante con acceso de escritura a la base NO tiene:
// la verificación recalcula `hashFinal` a partir de campos que están todos en la
// tabla, más la sal. Quien la conozca puede reescribir un bloque completo de forma
// consistente. Mientras tuvo un valor por defecto escrito en el código fuente, la
// cadena era falsificable por cualquiera con acceso al repositorio.
//
// Cambiar la sal invalida TODOS los bloques ya escritos. Para una base que venía
// corriendo sin la variable hay dos salidas, y hay que elegir a propósito:
//   a) BLOCKCHAIN_SALT=SIGGAN_INTEGRITY_SALT_2026 — la cadena sigue verificando,
//      pero conserva la debilidad: ese valor está en el historial de git.
//   b) una sal nueva y secreta, más `npm run blockchain:reregistrar` — los bloques
//      viejos quedan como historial no verificable y la cadena arranca limpia.
export const LEGACY_SALT = 'SIGGAN_INTEGRITY_SALT_2026';

export const SALT: string = (() => {
  const v = process.env.BLOCKCHAIN_SALT;
  if (v && v.length > 0) return v;
  if (process.env.NODE_ENV === 'test') return LEGACY_SALT;
  throw new Error(
    '[blockchain] BLOCKCHAIN_SALT no está configurada. Sin ella la cadena de integridad '
    + 'es falsificable por cualquiera que lea el código. Defínela en .env: con el valor '
    + `heredado ${LEGACY_SALT} se conservan los bloques ya escritos; con una sal nueva `
    + 'hay que volver a registrar la cadena.',
  );
})();

export const N = 1_000_000_007n;
export const GENESIS_HASH = '0'.repeat(64);
export const ADVISORY_LOCK_ID = 7777n;

export type TipoRegistro =
  | 'animal' | 'evento' | 'certificado' | 'venta' | 'usuario'
  | 'propietario' | 'upp' | 'formulario' | 'historial_arete' | 'documento';

function generarPrimos(limit: number): number[] {
  const comp = new Uint8Array(limit + 1);
  const primos: number[] = [];
  for (let i = 2; i <= limit; i++) {
    if (!comp[i]) {
      primos.push(i);
      for (let j = i * i; j <= limit; j += i) comp[j] = 1;
    }
  }
  return primos;
}

const PRIMOS = generarPrimos(10_000);

function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  if (mod === 1n) return 0n;
  let result = 1n;
  base %= mod;
  while (exp > 0n) {
    if (exp & 1n) result = (result * base) % mod;
    exp >>= 1n;
    base = (base * base) % mod;
  }
  return result;
}

/**
 * Serialización determinista: las claves se ordenan alfabéticamente, porque el orden
 * de inserción de un objeto de JavaScript no es estable entre versiones ni entre
 * caminos de código, y un payload reordenado produce otro hash.
 */
export function serializar(data: Record<string, unknown>): string {
  const ordenado = Object.keys(data).sort().reduce<Record<string, unknown>>((acc, k) => {
    acc[k] = data[k];
    return acc;
  }, {});
  return JSON.stringify(ordenado);
}

export function generarHash(data: string): string {
  return crypto.createHash('sha256').update(data, 'utf8').digest('hex');
}

/**
 * Función polinomial de demostración.
 *
 * Advertencia honesta, porque el proyecto la ha presentado como si aportara
 * seguridad: NO la aporta. Es lineal módulo un primo y por tanto trivialmente
 * colisionable. La garantía de integridad la da SHA-256 en su totalidad. Se conserva
 * porque es el componente didáctico del módulo y porque su valor está almacenado en
 * los bloques ya escritos, no porque endurezca nada.
 */
export function funcionMatematica(data: string): string {
  let acc = 0n;
  for (let i = 0; i < data.length; i++) {
    const ascii = BigInt(data.charCodeAt(i));
    const primo = BigInt(PRIMOS[i % PRIMOS.length]);
    const expo = BigInt(i + 1);
    acc = (acc + ascii * modPow(primo, expo, N)) % N;
  }
  return acc.toString();
}

export function generarHashFinal(data: string, timestamp: string): string {
  return generarHash(generarHash(data) + funcionMatematica(data) + SALT + timestamp);
}

/** Recalcula `hashFinal` desde los campos ya almacenados, sin releer la entidad. */
export function hashFinalDesdeAlmacenado(hashDatos: string, funcionMatem: string, timestamp: string): string {
  return generarHash(hashDatos + funcionMatem + SALT + timestamp);
}

/** El enlace de la cadena. */
export function hashDeBloque(
  hashAnterior: string, tipo: string, referenciaId: string, hashFinal: string, timestamp: string,
): string {
  return generarHash(hashAnterior + tipo + referenciaId + hashFinal + timestamp);
}
