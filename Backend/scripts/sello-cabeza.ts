/**
 * Sello firmado de la cabeza de la cadena (SLH-DSA). Ver src/pqc/head-seal.ts.
 *
 *   npm run blockchain:sellar-cabeza -- --llave secrets/seal_signing_key.pem [--salida sellos]
 *   npm run blockchain:verificar-sello -- sellos/sello-348.json
 *
 * El archivo de sello NO es secreto (solo trae hashes y una firma): guardalo FUERA de la base,
 * por ejemplo en git, en un correo o impreso. Es precisamente lo que permite notar que alguien
 * borro los ultimos bloques.
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { cargarLlaveDeSello, compararConCadena, sellarCabeza, verificarFirmaDeSello, type Sello } from '../src/pqc/head-seal';

const prisma = new PrismaClient();
const arg = (n: string) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : undefined; };

async function sellar() {
  const rutaLlave = arg('llave') ?? process.env.SEAL_SIGNING_KEY_FILE;
  if (!rutaLlave) throw new Error('Falta --llave <archivo .pem> (o SEAL_SIGNING_KEY_FILE).');
  const ultimo = await prisma.blockchainSimulada.findFirst({ orderBy: { indice: 'desc' } });
  if (!ultimo) throw new Error('La cadena esta vacia: no hay nada que sellar.');
  const total = await prisma.blockchainSimulada.count();
  const sello = sellarCabeza(cargarLlaveDeSello(rutaLlave), { indice: ultimo.indice, hashActual: ultimo.hashActual, totalBloques: total });
  const dir = arg('salida') ?? 'sellos';
  fs.mkdirSync(dir, { recursive: true });
  const archivo = path.join(dir, `sello-${sello.indice}.json`);
  fs.writeFileSync(archivo, JSON.stringify(sello, null, 2) + '\n', { flag: 'wx' });
  console.log(`Sello ${sello.algoritmo} del bloque ${sello.indice} (${total} bloques) -> ${archivo}\nGuardalo FUERA de la base.`);
}

async function verificar() {
  const archivo = process.argv.slice(3).find((a) => !a.startsWith('--'));
  if (!archivo) throw new Error('Uso: verificar-sello <archivo.json>');
  const sello = JSON.parse(fs.readFileSync(archivo, 'utf8')) as Sello;
  if (!verificarFirmaDeSello(sello)) {
    console.error('SELLO INVALIDO: la firma no corresponde o la llave publica no esta en config/seal-public-keys/.');
    process.exitCode = 1;
    return;
  }
  const bloque = await prisma.blockchainSimulada.findFirst({ where: { indice: BigInt(sello.indice) }, select: { hashActual: true } });
  const r = compararConCadena(sello, bloque);
  const mensajes = {
    COINCIDE: `OK: el bloque ${sello.indice} sigue en la cadena con el mismo hash (sellado ${sello.fecha}).`,
    TRUNCADA: `ALERTA: el bloque ${sello.indice} YA NO EXISTE. Alguien borro bloques de la cola despues del sello.`,
    REESCRITA: `ALERTA: el bloque ${sello.indice} existe pero con OTRO hash. El historial fue reescrito.`,
  } as const;
  console.log(mensajes[r]);
  if (r !== 'COINCIDE') process.exitCode = 1;
}

(async () => {
  const cmd = process.argv[2];
  if (cmd === 'sellar') await sellar();
  else if (cmd === 'verificar') await verificar();
  else throw new Error('Uso: sello-cabeza.ts <sellar|verificar> ...');
})().catch((e) => { console.error(e.message ?? e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
