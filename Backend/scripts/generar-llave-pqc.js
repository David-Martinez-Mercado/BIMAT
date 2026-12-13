#!/usr/bin/env node
/**
 * Genera un par de llaves ML-DSA-65 (FIPS 204, post-cuantico). Requiere Node >= 24
 * (OpenSSL 3.5). Es JavaScript plano, sin dependencias, para poder correrlo en el
 * servidor con `docker run node:24-slim` sin instalar nada:
 *
 *   node scripts/generar-llave-pqc.js --tipo cadena --salida secrets/chain_signing_key.pem
 *   node scripts/generar-llave-pqc.js --tipo auth   --salida secrets/auth_signing_key.pem
 *
 * Hay DOS tipos de llave a proposito y no deben compartirse:
 *   cadena  firma los bloques de la cadena de integridad (contexto BIMAT/chain/v1)
 *   auth    firma los tokens de dispositivo               (contexto BIMAT/auth/v1)
 * Si una se filtra, la otra sigue segura, y una firma de un dominio no vale en el otro.
 *
 * La PRIVADA se escribe en --salida con modo 0400 y NUNCA se sobrescribe: perderla o
 * pisarla impide firmar bloques nuevos. La PUBLICA va a config/<tipo>-public-keys/
 * <llaveId>.pem, que SI se versiona: ahi la buscan los verificadores, y a proposito no
 * esta en la base de datos.
 */
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

function argumento(nombre) {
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
  console.error(`Ya existe ${rutaPrivada}. No se sobrescribe: borra el archivo a proposito si de verdad quieres rotar.`);
  process.exit(1);
}

const dirPublicas = path.resolve(argumento('publicas') || path.join('config', `${tipo === 'cadena' ? 'chain' : 'auth'}-public-keys`));

let par;
try {
  par = crypto.generateKeyPairSync('ml-dsa-65');
} catch (e) {
  console.error(`Este Node (${process.version}, OpenSSL ${process.versions.openssl}) no soporta ML-DSA. Usa Node >= 24.`);
  process.exit(3);
}
const { publicKey, privateKey } = par;

// Mismo calculo que idDeLlave() en src/pqc/chain-signer.ts: SHA-256 del SPKI DER.
const llaveId = crypto.createHash('sha256').update(publicKey.export({ format: 'der', type: 'spki' })).digest('hex');

fs.mkdirSync(path.dirname(rutaPrivada), { recursive: true });
// flag 'wx': falla si el archivo aparecio entre la comprobacion y la escritura.
fs.writeFileSync(rutaPrivada, privateKey.export({ format: 'pem', type: 'pkcs8' }), { mode: 0o400, flag: 'wx' });

fs.mkdirSync(dirPublicas, { recursive: true });
const rutaPublica = path.join(dirPublicas, `${llaveId}.pem`);
fs.writeFileSync(rutaPublica, publicKey.export({ format: 'pem', type: 'spki' }));

if (tipo === 'cadena') {
  const politica = path.join(dirPublicas, 'politica.json');
  if (!fs.existsSync(politica)) {
    fs.writeFileSync(politica, JSON.stringify({ firmasObligatoriasDesde: '1', revocadas: {} }, null, 2) + '\n');
    console.log(`Politica creada: ${politica} (firma obligatoria desde el bloque 1).`);
  }
}

console.log(`
Llave ML-DSA-65 de ${tipo} generada.
  llaveId : ${llaveId}
  privada : ${rutaPrivada}   (modo 0400 - NO la subas a git, respaldala fuera del servidor)
  publica : ${rutaPublica}   (SI se versiona)

Siguiente paso: ${tipo === 'cadena' ? 'BLOCKCHAIN_SIGNING_KEY_FILE' : 'AUTH_SIGNING_KEY_FILE'}=${rutaPrivada}
`);
