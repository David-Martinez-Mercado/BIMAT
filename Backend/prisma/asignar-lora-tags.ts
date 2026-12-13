// Asigna rfidTags LORA-COW-N a los primeros N animales de Juan (Rancho El Mezquite)
// para poder recibir lecturas del simulador IoT.
//
// Ejecutar en el servidor desde la carpeta Backend/:
//   npx tsx prisma/asignar-lora-tags.ts
//
// Solo modifica rfidTag — no toca areteNacional, propietario, ni ningún otro campo.

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const NUM_COWS = 3; // debe coincidir con #define NUM_COWS en siggan_sim.ino

async function main() {
  // Buscar al propietario Juan por CURP (es único, no depende del ID de la BD)
  const juan = await prisma.propietario.findUnique({
    where: { curp: 'PELJ850720HDGRPN01' },
    select: { id: true, nombre: true, apellidos: true },
  });

  if (!juan) {
    console.error('❌ Propietario Juan no encontrado — ¿ejecutaste el seed?');
    process.exit(1);
  }

  console.log(`✅ Propietario: ${juan.nombre} ${juan.apellidos}`);

  // Tomar los primeros NUM_COWS animales de Juan ordenados por areteNacional
  const animales = await prisma.animal.findMany({
    where:   { propietarioId: juan.id, activo: true },
    orderBy: { areteNacional: 'asc' },
    take:    NUM_COWS,
    select:  { id: true, areteNacional: true, nombre: true, rfidTag: true },
  });

  if (animales.length < NUM_COWS) {
    console.warn(`⚠️  Solo se encontraron ${animales.length} animales (se esperaban ${NUM_COWS})`);
  }

  console.log('\nAsignando rfidTags LoRa:\n');

  for (let i = 0; i < animales.length; i++) {
    const a        = animales[i];
    const nuevoTag = `LORA-COW-${i + 1}`;

    await prisma.animal.update({
      where: { id: a.id },
      data:  { rfidTag: nuevoTag },
    });

    console.log(
      `  COW_ID ${i + 1}  →  ${nuevoTag}` +
      `  |  Arete: ${a.areteNacional}` +
      `  |  Nombre: ${a.nombre ?? '(sin nombre)'}` +
      `  |  rfidTag anterior: ${a.rfidTag ?? 'null'}`,
    );
  }

  console.log('\n✅ Listo. Los animales ya responden a LORA-COW-1 … LORA-COW-' + animales.length);
  console.log('   Sube siggan_sim.ino con NUM_COWS=' + animales.length + ' y haz el test.\n');
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
