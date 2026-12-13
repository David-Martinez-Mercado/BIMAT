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
 *   npx tsx scripts/reregistrar-blockchain.ts --reintentar-sin-sellar
 *
 * `--reintentar-sin-sellar` es el modo importante en operación diaria. El sellado de
 * un registro de negocio es best-effort: si falla, la operación se confirma igual y
 * queda un hueco silencioso en la trazabilidad. Ahora esos fallos dejan una alerta
 * SIN_SELLAR en `logs_integridad`, y este modo las recorre, vuelve a intentar el
 * sellado y marca como revisadas las que salen bien. Sin él, la lista de pendientes
 * solo crecería.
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
const reintentar = args.includes('--reintentar-sin-sellar');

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

/**
 * Recorre las alertas SIN_SELLAR pendientes y vuelve a intentar el sellado de cada
 * registro. Las que salen bien se marcan como revisadas; las que vuelven a fallar se
 * dejan abiertas, porque el problema sigue ahi y alguien tiene que verlo.
 */
async function reintentarSinSellar(): Promise<number> {
  const pendientes = await prisma.logIntegridad.findMany({
    where: { tipoAlerta: 'SIN_SELLAR', revisadaEn: null },
    orderBy: { timestamp: 'asc' },
  });

  console.log('\n=== Reintento de registros sin sellar ===');
  if (pendientes.length === 0) {
    console.log('  No hay registros pendientes de sellar.');
    return 0;
  }
  console.log(`  ${pendientes.length} pendiente(s)\n`);

  let ok = 0;
  let err = 0;
  for (const p of pendientes) {
    const tipo = p.tipoRegistro as TipoRegistro;
    process.stdout.write(`    ${tipo.padEnd(16)} ${p.referenciaId.slice(0, 8)}... `);
    if (dryRun) { process.stdout.write('(dry-run)\n'); ok++; continue; }
    try {
      await registrarPorId(tipo, p.referenciaId);
      await prisma.logIntegridad.update({
        where: { id: p.id },
        data: { revisadaEn: new Date(), revisadaPor: 'reregistrar-blockchain --reintentar-sin-sellar' },
      });
      process.stdout.write('OK sellado\n');
      ok++;
    } catch (e: any) {
      process.stdout.write(`FALLO ${e.message}\n`);
      err++;
    }
  }
  console.log(`\n  -> ${ok} sellados, ${err} siguen pendientes`);
  return err;
}

async function main() {
  // Salida temprana ANTES de cualquier escritura: este modo solo toca los pendientes.
  if (reintentar) {
    const err = await reintentarSinSellar();
    if (err > 0) process.exitCode = 1;
    return;
  }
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
