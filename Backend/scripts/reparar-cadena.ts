/**
 * Script de reparación de cadena blockchain.
 *
 * Detecta el primer bloque con hashAnterior incorrecto y propaga
 * la corrección en cascada hasta el último bloque.
 * Solo actualiza hashAnterior y hashActual — hashFinal (protege los datos)
 * no se toca, por lo que la integridad de los datos se preserva.
 *
 * Uso:
 *   npx tsx scripts/reparar-cadena.ts
 *   npx tsx scripts/reparar-cadena.ts --dry-run
 */

import * as dotenv from 'dotenv';
dotenv.config();

import prisma from '../src/config/database';
import { generarHash } from '../src/services/blockchain.service';

const dryRun = process.argv.includes('--dry-run');

async function main() {
  console.log('\n=== Reparación de cadena blockchain SIGGAN ===');
  if (dryRun) console.log('MODO DRY-RUN — no se escribirá nada\n');

  const bloques = await prisma.blockchainSimulada.findMany({ orderBy: { timestamp: 'asc' } });
  console.log(`Total bloques: ${bloques.length}\n`);

  // Encontrar el primer bloque roto
  let inicioReparacion = -1;
  for (let i = 1; i < bloques.length; i++) {
    if (bloques[i].hashAnterior !== bloques[i - 1].hashActual) {
      inicioReparacion = i;
      console.log(`Ruptura detectada en bloque #${i}: ${bloques[i].id}`);
      console.log(`  hashActual previo:     ${bloques[i - 1].hashActual}`);
      console.log(`  hashAnterior corrupto: ${bloques[i].hashAnterior}\n`);
      break;
    }
  }

  if (inicioReparacion === -1) {
    console.log('La cadena ya está íntegra. No hay nada que reparar.');
    await prisma.$disconnect();
    return;
  }

  // Cascada desde el bloque roto hasta el final
  console.log(`Reparando ${bloques.length - inicioReparacion} bloques en cascada...\n`);

  // Reescribir hashActual invalida la firma ML-DSA de ese bloque y de todos los que
  // siguen: la firma cubre `indice|hashActual`. Una "reparacion" asi convertiria una
  // cadena rota en otra cadena rota, y quitar a mano las firmas es justo lo que la
  // verificacion trata como ataque. Con bloques firmados, la salida es volver a sellar.
  if (!dryRun && bloques.slice(inicioReparacion).some((b) => b.firma)) {
    console.error(
      'Hay bloques FIRMADOS en el tramo a reparar. Reescribir sus hashes invalidaria las firmas ML-DSA.\n'
      + 'Usa `npm run blockchain:reregistrar` (vuelve a registrar y firmar) en lugar de reparar en sitio.',
    );
    process.exit(1);
  }

  let hashAnteriorCorrecto = bloques[inicioReparacion - 1].hashActual;
  let reparados = 0;

  for (let i = inicioReparacion; i < bloques.length; i++) {
    const b = bloques[i];
    const ts = b.timestamp.toISOString();
    const nuevoHashAnterior = hashAnteriorCorrecto;
    const nuevoHashActual   = generarHash(nuevoHashAnterior + b.tipoRegistro + b.referenciaId + b.hashFinal + ts);

    process.stdout.write(`  #${String(i).padStart(3)} ${b.tipoRegistro.padEnd(16)} ${b.id.slice(0, 8)}... `);

    if (!dryRun) {
      await prisma.blockchainSimulada.update({
        where: { id: b.id },
        data:  { hashAnterior: nuevoHashAnterior, hashActual: nuevoHashActual },
      });
    }

    process.stdout.write(dryRun ? '(dry-run)\n' : '✓\n');
    hashAnteriorCorrecto = nuevoHashActual;
    bloques[i] = { ...b, hashAnterior: nuevoHashAnterior, hashActual: nuevoHashActual };
    reparados++;
  }

  console.log(`\n=== Resultado ===`);
  console.log(`  Bloques reparados: ${reparados}`);
  console.log(`  Total en cadena:   ${bloques.length}`);
  if (!dryRun) console.log(`  La cadena debería estar íntegra ahora.`);

  await prisma.$disconnect();
}

main().catch(async e => {
  console.error('Error fatal:', e.message);
  await prisma.$disconnect();
  process.exit(1);
});
