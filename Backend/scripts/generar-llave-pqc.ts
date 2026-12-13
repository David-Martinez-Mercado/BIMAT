/**
 * Genera un par de llaves ML-DSA-65 (FIPS 204, post-cuántico).
 *
 *   npx tsx scripts/generar-llave-pqc.ts --tipo cadena --salida ./secrets/chain_signing_key.pem
 *   npx tsx scripts/generar-llave-pqc.ts --tipo auth   --salida ./secrets/auth_signing_key.pem
 *
 * Hay DOS tipos de llave a propósito y no deben compartirse:
 *   cadena  firma los bloques de la cadena de integridad (contexto BIMAT/chain/v1)
 *   auth    firma los tokens de dispositivo y autenticación  (contexto BIMAT/auth/v1)
 * Si una se filtra, la otra sigue segura, y una firma de un dominio no vale en el otro.
 *
 * La PRIVADA se escribe en --salida con modo 0400 y no se sobrescribe nunca: perder o
 * pisar la llave impide firmar bloques nuevos. La PÚBLICA se escribe en
 * config/<tipo>-public-keys/<llaveId>.pem, que SÍ se versiona y viaja dentro de la
 * imagen: ahí es donde los verificadores la buscan, y a propósito no está en la base.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { idDeLlave } from '../src/pqc/chain-signer';

function argumento(nombre: string): string | undefined {
  const i = process.argv.indexOf(`--${nombre}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const tipo = argumento('tipo');
const salida = argumento('salida');

if ((tipo !== 'cadena' && tipo !== 'auth') || !salida) {
  console.error('Uso: generar-llave-pqc --tipo <cadena|auth> --salida <ruta del .pem privado>');
  process.exit(2);
}

const rutaPrivada = path.resolve(salida);
if (fs.existsSync(rutaPrivada)) {
  console.error(`Ya existe ${rutaPrivada}. No se sobrescribe: borra el archivo a propósito si de verdad quieres rotar.`);
  process.exit(1);
}

const dirPublicas = path.resolve(argumento('publicas') ?? path.join('config', `${tipo === 'cadena' ? 'chain' : 'auth'}-public-keys`));

const { publicKey, privateKey } = crypto.generateKeyPairSync('ml-dsa-65');
const llaveId = idDeLlave(publicKey);

fs.mkdirSync(path.dirname(rutaPrivada), { recursive: true });
// flag 'wx' falla si el archivo apareció entre la comprobación y la escritura.
fs.writeFileSync(rutaPrivada, privateKey.export({ format: 'pem', type: 'pkcs8' }), { mode: 0o400, flag: 'wx' });

fs.mkdirSync(dirPublicas, { recursive: true });
const rutaPublica = path.join(dirPublicas, `${llaveId}.pem`);
fs.writeFileSync(rutaPublica, publicKey.export({ format: 'pem', type: 'spki' }));

if (tipo === 'cadena') {
  const politica = path.join(dirPublicas, 'politica.json');
  if (!fs.existsSync(politica)) {
    fs.writeFileSync(politica, JSON.stringify({ firmasObligatoriasDesde: '1', revocadas: {} }, null, 2) + '\n');
    console.log(`Política creada: ${politica} (firma obligatoria desde el bloque 1).`);
  }
}

console.log(`
Llave ML-DSA-65 de ${tipo} generada.
  llaveId : ${llaveId}
  privada : ${rutaPrivada}   (modo 0400 — NO la subas a git, respáldala fuera del servidor)
  pública : ${rutaPublica}   (SÍ se versiona; reconstruye la imagen para que viaje con ella)

Siguiente paso: apunta ${tipo === 'cadena' ? 'BLOCKCHAIN_SIGNING_KEY_FILE' : 'AUTH_SIGNING_KEY_FILE'}=${rutaPrivada}
`);
