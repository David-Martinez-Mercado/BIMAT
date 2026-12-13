/**
 * Único camino por el que un bloque entra a la cadena.
 *
 * Lo comparten el servicio Nest (el que corre en producción), el servicio Express
 * heredado y el seed. Antes cada uno tenía su propia copia del "toma el último, calcula
 * el enlace, inserta"; con la firma post-cuántica una copia que se olvidara de firmar
 * dejaría bloques sin firma y la cadena se declararía rota. Una sola función, un solo
 * comportamiento.
 */

import type { Prisma } from '@prisma/client';
import { ADVISORY_LOCK_ID, GENESIS_HASH, hashDeBloque } from './blockchain-core';
import { firmarBloque, obtenerFirmante } from './pqc/chain-signer';

export interface DatosBloque {
  tipo: string;
  referenciaId: string;
  hashDatos: string;
  funcionMatem: string;
  hashFinal: string;
  /** ISO-8601. Entra al hash, así que debe ser el mismo con el que se calculó `hashFinal`. */
  ts: string;
}

/** Debe llamarse dentro de una transacción de Prisma (`prisma.$transaction`). */
export async function anexarBloque(tx: Prisma.TransactionClient, d: DatosBloque) {
  // Falla antes de tocar la secuencia: si la llave no está, no se consume un índice
  // (un hueco en el contador se lee como un bloque borrado).
  obtenerFirmante();

  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${ADVISORY_LOCK_ID})`;

  // Por `indice`, no por `timestamp`: la marca de tiempo empata entre bloques escritos
  // en el mismo milisegundo y entonces el orden de escritura y el de verificación
  // pueden diferir, con lo que la cadena se declara rota sin que nadie la toque.
  const ultimo = await tx.blockchainSimulada.findFirst({ orderBy: { indice: 'desc' }, select: { hashActual: true } });
  const hashAnterior = ultimo?.hashActual ?? GENESIS_HASH;
  const hashActual = hashDeBloque(hashAnterior, d.tipo, d.referenciaId, d.hashFinal, d.ts);

  const filas = await tx.$queryRaw<Array<{ n: bigint }>>`SELECT nextval('blockchain_simulada_indice_seq') AS n`;
  const indice = filas[0].n;
  const firma = firmarBloque(indice, hashActual);

  return tx.blockchainSimulada.create({
    data: {
      indice,
      hashActual,
      hashAnterior,
      tipoRegistro: d.tipo,
      referenciaId: d.referenciaId,
      hashDatos: d.hashDatos,
      funcionMatem: d.funcionMatem,
      hashFinal: d.hashFinal,
      timestamp: new Date(d.ts),
      firma: firma.firma,
      algoritmoFirma: firma.algoritmoFirma,
      llaveId: firma.llaveId,
    },
  });
}
