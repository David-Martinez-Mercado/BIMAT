/**
 * SIGGAN — Diagnóstico de la cadena de integridad (SOLO LECTURA)
 *
 * Existe porque "3 bloques corruptos" no dice nada accionable. Las causas posibles
 * son distintas entre sí y piden respuestas opuestas:
 *
 *   - un hash que no se recalcula igual        -> alguien editó el contenido
 *   - un padre que no existe en la tabla       -> alguien BORRÓ un bloque
 *   - un hueco en el contador                  -> prueba independiente del borrado
 *   - el padre existe pero no es el anterior   -> el orden de lectura está mal
 *
 * En la base de desarrollo, el 2026-09-03, este diagnóstico reveló que los tres
 * bloques que la pantalla llevaba meses marcando como corruptos eran huérfanos: la
 * cadena estaba partida en cuatro segmentos (51 + 85 + 1 + 16 bloques) porque
 * faltaban sus padres, y ningún bloque tenía el contenido alterado. No era una
 * manipulación de datos: era una supresión de bloques.
 *
 * Uso:  npx tsx scripts/diagnosticar-cadena.ts
 */

import prisma from '../src/config/database';
import { GENESIS_HASH, hashDeBloque, hashFinalDesdeAlmacenado } from '../src/blockchain-core';

interface Segmento { desde: bigint; hasta: bigint; bloques: number; raiz: string; motivo: string }

async function main() {
  const bloques = await prisma.blockchainSimulada.findMany({ orderBy: { indice: 'asc' } });

  if (bloques.length === 0) {
    console.log('La cadena está vacía. Nada que diagnosticar.');
    return;
  }

  const hashes = new Set(bloques.map((b) => b.hashActual));
  const segmentos: Segmento[] = [];
  const alterados: Array<{ indice: bigint; id: string; que: string }> = [];
  const huecos: Array<{ tras: bigint; faltan: string }> = [];

  let inicioSegmento = 0;
  let motivoSegmento = 'arranca en el bloque génesis';

  const cerrarSegmento = (hastaIdx: number) => {
    segmentos.push({
      desde: bloques[inicioSegmento].indice,
      hasta: bloques[hastaIdx].indice,
      bloques: hastaIdx - inicioSegmento + 1,
      raiz: bloques[inicioSegmento].id,
      motivo: motivoSegmento,
    });
  };

  for (let i = 0; i < bloques.length; i++) {
    const b = bloques[i];
    const ts = b.timestamp.toISOString();

    if (hashDeBloque(b.hashAnterior, b.tipoRegistro, b.referenciaId, b.hashFinal, ts) !== b.hashActual) {
      alterados.push({ indice: b.indice, id: b.id, que: 'hashActual no se recalcula igual' });
    }
    if (hashFinalDesdeAlmacenado(b.hashDatos, b.funcionMatem, ts) !== b.hashFinal) {
      alterados.push({ indice: b.indice, id: b.id, que: 'hashFinal no cuadra con hashDatos + funcionMatem' });
    }

    if (i === 0) continue;
    const previo = bloques[i - 1];

    if (b.indice - previo.indice > 1n) {
      huecos.push({ tras: previo.indice, faltan: `${previo.indice + 1n}..${b.indice - 1n}` });
    }

    if (b.hashAnterior !== previo.hashActual) {
      const motivo = b.hashAnterior === GENESIS_HASH
        ? 'reinicio deliberado de cadena (hashAnterior = génesis)'
        : hashes.has(b.hashAnterior)
          ? 'ORDEN_INCONSISTENTE — el padre existe, pero no es el bloque anterior'
          : 'PADRE_AUSENTE — el bloque padre no está en la tabla (fue borrado o nunca se escribió)';

      console.log(`\n  ruptura en el índice ${b.indice} (bloque ${b.id}, ${b.tipoRegistro}, ${b.timestamp.toISOString()})`);
      console.log(`    ${motivo}`);
      console.log(`    hashAnterior esperado: ${previo.hashActual}`);
      console.log(`    hashAnterior guardado: ${b.hashAnterior}`);

      cerrarSegmento(i - 1);
      inicioSegmento = i;
      motivoSegmento = motivo;
    }
  }
  cerrarSegmento(bloques.length - 1);

  const linea = '='.repeat(76);
  console.log(`\n${linea}`);
  console.log(`Bloques totales:            ${bloques.length}`);
  console.log(`Índices:                    ${bloques[0].indice} .. ${bloques[bloques.length - 1].indice}`);
  console.log(`Segmentos de cadena:        ${segmentos.length}   (una cadena sana tiene 1)`);
  console.log(`Bloques con hash alterado:  ${alterados.length}`);
  console.log(`Huecos en el contador:      ${huecos.length}`);
  console.log(linea);

  console.log('\nSegmentos:');
  for (const s of segmentos) {
    console.log(`  índices ${s.desde}..${s.hasta}  (${s.bloques} bloques)  raíz ${s.raiz.slice(0, 8)}`);
    console.log(`      ${s.motivo}`);
  }

  if (huecos.length > 0) {
    console.log('\nHuecos en el contador (evidencia directa de borrado):');
    for (const h of huecos) console.log(`  tras el índice ${h.tras} faltan ${h.faltan}`);
  }

  if (alterados.length > 0) {
    console.log('\nBloques con contenido alterado:');
    for (const a of alterados) console.log(`  índice ${a.indice}  ${a.id}  — ${a.que}`);
  } else {
    console.log('\nNingún bloque tiene el contenido alterado: todos los hashes recalculan bien,');
    console.log('lo que además confirma que BLOCKCHAIN_SALT es la sal con la que se escribieron.');
  }

  // Advertencia honesta sobre el alcance de la detección de huecos.
  console.log('\nNota sobre los huecos: el contador `indice` se rellenó al migrar, numerando de');
  console.log('forma consecutiva los bloques que ya existían. Los borrados ANTERIORES a esa');
  console.log('migración no dejan hueco y son indetectables por esta vía — solo los delatan las');
  console.log('rupturas de enlace. La detección de huecos protege de aquí en adelante.');

  const pendientes = await prisma.logIntegridad.count({ where: { tipoAlerta: 'SIN_SELLAR', revisadaEn: null } });
  if (pendientes > 0) {
    console.log(`\n${pendientes} registro(s) de negocio quedaron SIN SELLAR. Reintenta con:`);
    console.log('  npx tsx scripts/reregistrar-blockchain.ts --reintentar-sin-sellar');
  }
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
