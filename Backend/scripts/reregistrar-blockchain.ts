/**
 * Script de re-registro blockchain.
 *
 * Tras ampliar los datos canónicos (Fix 5), los bloques existentes
 * quedarían con un hash calculado sobre menos campos. Este script
 * crea un bloque nuevo y actualizado para cada entidad en la BD.
 *
 * Uso:
 *   npx tsx scripts/reregistrar-blockchain.ts
 *   npx tsx scripts/reregistrar-blockchain.ts --solo animal
 *   npx tsx scripts/reregistrar-blockchain.ts --dry-run
 */

import * as dotenv from 'dotenv';
dotenv.config();

import prisma from '../src/config/database';
import { registrarPorId, TipoRegistro } from '../src/services/blockchain.service';

const TIPOS: TipoRegistro[] = [
  'animal', 'evento', 'propietario', 'upp',
  'usuario', 'formulario', 'historial_arete', 'documento', 'venta',
];

const args       = process.argv.slice(2);
const dryRun     = args.includes('--dry-run');
const soloIdx    = args.indexOf('--solo');
const soloTipo   = soloIdx !== -1 ? args[soloIdx + 1] as TipoRegistro : null;

const tiposAEjecutar = soloTipo && TIPOS.includes(soloTipo) ? [soloTipo] : TIPOS;

async function obtenerIds(tipo: TipoRegistro): Promise<string[]> {
  switch (tipo) {
    case 'animal':         return (await prisma.animal.findMany({ select: { id: true } })).map(r => r.id);
    case 'evento':         return (await prisma.eventoSanitario.findMany({ select: { id: true } })).map(r => r.id);
    case 'propietario':    return (await prisma.propietario.findMany({ select: { id: true } })).map(r => r.id);
    case 'upp':            return (await prisma.uPP.findMany({ select: { id: true } })).map(r => r.id);
    case 'usuario':        return (await prisma.usuario.findMany({ select: { id: true } })).map(r => r.id);
    case 'formulario':     return (await prisma.formulario.findMany({ select: { id: true } })).map(r => r.id);
    case 'historial_arete': return (await prisma.historialArete.findMany({ select: { id: true } })).map(r => r.id);
    case 'documento':      return (await prisma.documentoUsuario.findMany({ select: { id: true } })).map(r => r.id);
    case 'venta':          return (await prisma.ofertaMarketplace.findMany({ select: { id: true } })).map(r => r.id);
    default:               return [];
  }
}

async function main() {
  console.log(`\n=== Re-registro blockchain SIGGAN ===`);
  if (dryRun) console.log('MODO DRY-RUN — no se escribirá nada\n');
  if (soloTipo) console.log(`Filtrando solo: ${soloTipo}\n`);

  let totalOk = 0;
  let totalError = 0;
  const errores: { tipo: string; id: string; error: string }[] = [];

  for (const tipo of tiposAEjecutar) {
    const ids = await obtenerIds(tipo);
    if (ids.length === 0) {
      console.log(`  ${tipo.padEnd(16)} — sin registros, omitiendo`);
      continue;
    }

    console.log(`\n  ${tipo.padEnd(16)} — ${ids.length} registros`);
    let ok = 0;
    let err = 0;

    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      process.stdout.write(`    [${String(i + 1).padStart(4)}/${ids.length}] ${id.slice(0, 8)}... `);

      if (dryRun) {
        process.stdout.write('(dry-run)\n');
        ok++;
        continue;
      }

      try {
        await registrarPorId(tipo, id);
        process.stdout.write('✓\n');
        ok++;
      } catch (e: any) {
        process.stdout.write(`✗ ${e.message}\n`);
        err++;
        errores.push({ tipo, id, error: e.message });
      }
    }

    console.log(`    → ${ok} OK, ${err} errores`);
    totalOk   += ok;
    totalError += err;
  }

  console.log(`\n=== Resultado final ===`);
  console.log(`  Exitosos : ${totalOk}`);
  console.log(`  Errores  : ${totalError}`);

  if (errores.length > 0) {
    console.log(`\n  Errores detallados:`);
    errores.forEach(e => console.log(`    [${e.tipo}] ${e.id} — ${e.error}`));
  }

  await prisma.$disconnect();
  process.exit(totalError > 0 ? 1 : 0);
}

main().catch(e => {
  console.error('Error fatal:', e);
  prisma.$disconnect();
  process.exit(1);
});
