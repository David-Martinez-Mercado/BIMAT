import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import { randomUUID } from 'crypto';

const prisma = new PrismaClient();

// ── Blockchain (mismo algoritmo que BlockchainService) ──────────────────────
const SALT = process.env.BLOCKCHAIN_SALT ?? 'SIGGAN_INTEGRITY_SALT_2026';
const N = 1_000_000_007n;
const GENESIS_HASH = '0'.repeat(64);
const ADVISORY_LOCK_ID = 7777n;

function generarPrimos(limit: number): number[] {
  const comp = new Uint8Array(limit + 1);
  const primos: number[] = [];
  for (let i = 2; i <= limit; i++) {
    if (!comp[i]) { primos.push(i); for (let j = i * i; j <= limit; j += i) comp[j] = 1; }
  }
  return primos;
}
const PRIMOS = generarPrimos(10_000);

function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  if (mod === 1n) return 0n;
  let result = 1n; base = base % mod;
  while (exp > 0n) { if (exp & 1n) result = (result * base) % mod; exp >>= 1n; base = (base * base) % mod; }
  return result;
}

function serializar(data: Record<string, unknown>): string {
  const ord = Object.keys(data).sort().reduce<Record<string, unknown>>((a, k) => { a[k] = data[k]; return a; }, {});
  return JSON.stringify(ord);
}

function generarHash(data: string): string {
  return crypto.createHash('sha256').update(data, 'utf8').digest('hex');
}

function funcionMatematica(data: string): string {
  let acc = 0n;
  for (let i = 0; i < data.length; i++) {
    acc = (acc + BigInt(data.charCodeAt(i)) * modPow(BigInt(PRIMOS[i % PRIMOS.length]), BigInt(i + 1), N)) % N;
  }
  return acc.toString();
}

function generarHashFinal(data: string, timestamp: string): string {
  return generarHash(generarHash(data) + funcionMatematica(data) + SALT + timestamp);
}

async function registrarEnBlockchain(tipo: string, referenciaId: string, datos: Record<string, unknown>) {
  const ts = new Date().toISOString();
  const payload = serializar(datos);
  const hashDatos = generarHash(payload);
  const fmat = funcionMatematica(payload);
  const hashFinal = generarHashFinal(payload, ts);

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${ADVISORY_LOCK_ID})`;
    const ultimo = await tx.blockchainSimulada.findFirst({ orderBy: { timestamp: 'desc' }, select: { hashActual: true } });
    const hashAnterior = ultimo?.hashActual ?? GENESIS_HASH;
    const hashActual = generarHash(hashAnterior + tipo + referenciaId + hashFinal + ts);
    await tx.blockchainSimulada.create({
      data: { hashActual, hashAnterior, tipoRegistro: tipo, referenciaId, hashDatos, funcionMatem: fmat, hashFinal, timestamp: new Date(ts) },
    });
  });
}

// ── Helpers ─────────────────────────────────────────────────────────────────
async function crearUsuarioConCuenta(data: {
  email: string; password: string; nombre: string; apellidos: string; rol: string;
  estatus?: string; activo?: boolean; esSuperAdmin?: boolean; esPrimario?: boolean;
  telefono?: string; rfc?: string; curp?: string; direccion?: string; municipio?: string;
  cedulaProfesional?: string; credencialSenasica?: string; vigenciaCredencial?: Date;
  ddr?: string; creadoPorId?: string;
}) {
  const { password, ...rest } = data;
  const hash = await bcrypt.hash(password, 10);

  const usuario = await prisma.usuario.upsert({
    where: { email: rest.email },
    update: {},
    create: { ...rest, password: hash, estatus: rest.estatus ?? 'ACTIVO', activo: rest.activo ?? true, emailVerified: true },
  });

  const existing = await prisma.account.findFirst({ where: { userId: usuario.id, providerId: 'credential' } });
  if (!existing) {
    await prisma.account.create({
      data: { id: randomUUID(), accountId: usuario.id, providerId: 'credential', userId: usuario.id, password: hash, createdAt: new Date(), updatedAt: new Date() },
    });
  }

  // Registrar en blockchain si no tiene bloque aún
  const yaEnBlockchain = await prisma.blockchainSimulada.findFirst({ where: { tipoRegistro: 'usuario', referenciaId: usuario.id } });
  if (!yaEnBlockchain) {
    await registrarEnBlockchain('usuario', usuario.id, {
      id: usuario.id, email: usuario.email, nombre: usuario.nombre, apellidos: rest.apellidos,
      rol: rest.rol, estatus: rest.estatus ?? 'ACTIVO',
    });
  }

  return usuario;
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log('🌱 Ejecutando seed...');

  const superAdmin = await crearUsuarioConCuenta({
    email: 'superadmin@siggan.mx', password: 'super123', nombre: 'Super', apellidos: 'Admin',
    rol: 'SUPER_ADMIN', esSuperAdmin: true, esPrimario: true, municipio: 'Durango',
  });
  console.log('✅ Super Admin Primario: superadmin@siggan.mx / super123');

  await crearUsuarioConCuenta({
    email: 'admin@siggan.mx', password: 'admin123', nombre: 'Carlos', apellidos: 'Administrador',
    rol: 'ADMIN', creadoPorId: superAdmin.id, municipio: 'Durango',
  });
  console.log('✅ Admin: admin@siggan.mx / admin123');

  await crearUsuarioConCuenta({
    email: 'mvz@siggan.mx', password: 'mvz123', nombre: 'Dr. Roberto', apellidos: 'Méndez García',
    rol: 'MVZ', telefono: '6181234567', rfc: 'MEGR800115ABC', cedulaProfesional: '12345678',
    credencialSenasica: 'SEN-DGO-2024-001', vigenciaCredencial: new Date('2027-12-31'), ddr: 'DDR 01 Durango',
  });
  console.log('✅ MVZ: mvz@siggan.mx / mvz123');

  const juan = await crearUsuarioConCuenta({
    email: 'juan@email.com', password: 'prod123', nombre: 'Juan', apellidos: 'Pérez López',
    rol: 'PRODUCTOR', telefono: '6189876543', rfc: 'PELJ850720ABC',
    curp: 'PELJ850720HDGRPN01', direccion: 'Calle Ganaderos #123', municipio: 'Durango',
  });

  const maria = await crearUsuarioConCuenta({
    email: 'maria@email.com', password: 'prod123', nombre: 'María', apellidos: 'García Soto',
    rol: 'PRODUCTOR', telefono: '6187654321', rfc: 'GASM900305XYZ',
    curp: 'GASM900305MDGRRT09', direccion: 'Rancho Las Flores', municipio: 'Canatlán',
  });
  console.log('✅ Productores: juan@email.com y maria@email.com / prod123');

  await crearUsuarioConCuenta({
    email: 'pendiente@email.com', password: 'pend123', nombre: 'Pedro', apellidos: 'Rodríguez (Pendiente)',
    rol: 'PRODUCTOR', estatus: 'PENDIENTE', activo: false, curp: 'RODP950415HDGRDR08', municipio: 'Nombre de Dios',
  });
  console.log('✅ Usuario pendiente: pendiente@email.com / pend123');

  // ── Ventanillas oficiales ───────────────────────────────────────────────────
  // Los actores que responden los pasos de un trámite multi-actor del bot
  // (repo pre-IAConectors, agente 08). Hasta ahora solo existían como contacto
  // del bot y no tenían cuenta con la que entrar a la web.
  //
  // El correo es EL MISMO que el de `contactos`/`ventanillas_bot` a propósito:
  // es lo que permite reconocer que la ventanilla que contesta por correo y la
  // que entra a la web son la misma, y lo que algún día deja poblar
  // `contactos."usuarioId"` para ellas.
  //
  // `example.com` es un dominio reservado que no entrega a nadie. No se cambia
  // por uno real: sembrar la dirección inventada de un dominio real mandaría
  // avisos de trámites a un desconocido.
  const VENTANILLAS = [
    { email: 'siniiga.durango@example.com', password: 'siniiga123', nombre: 'SINIIGA',         apellidos: 'Durango',           rol: 'SINIIGA',        municipio: undefined as string | undefined },
    { email: 'union.durango@example.com',   password: 'union123',   nombre: 'Unión Ganadera',  apellidos: 'Durango',           rol: 'UNION_GANADERA', municipio: 'Durango' },
    { email: 'union.regional@example.com',  password: 'union123',   nombre: 'Unión Ganadera',  apellidos: 'Regional',          rol: 'UNION_GANADERA', municipio: undefined as string | undefined },
    { email: 'juez.durango@example.com',    password: 'juez123',    nombre: 'Juez Municipal',  apellidos: 'de Durango',        rol: 'JUEZ',           municipio: 'Durango' },
    { email: 'juez.canatlan@example.com',   password: 'juez123',    nombre: 'Juez Municipal',  apellidos: 'de Canatlán',       rol: 'JUEZ',           municipio: 'Canatlán' },
  ];

  for (const v of VENTANILLAS) {
    await crearUsuarioConCuenta(v);
  }
  console.log('✅ Ventanillas: siniiga.durango@ / union.durango@ / union.regional@ / juez.durango@ / juez.canatlan@ (example.com)');

  // ── Propietarios ────────────────────────────────────────────────────────────
  const propJuan = await prisma.propietario.upsert({
    where: { curp: 'PELJ850720HDGRPN01' },
    update: {},
    create: { nombre: 'Juan', apellidos: 'Pérez López', curp: 'PELJ850720HDGRPN01', rfc: 'PELJ850720ABC', telefono: '6189876543', direccion: 'Calle Ganaderos #123', municipio: 'Durango', usuarioId: juan.id },
  });
  const propBlockchain = await prisma.blockchainSimulada.findFirst({ where: { tipoRegistro: 'propietario', referenciaId: propJuan.id } });
  if (!propBlockchain) {
    await registrarEnBlockchain('propietario', propJuan.id, { id: propJuan.id, nombre: propJuan.nombre, apellidos: propJuan.apellidos, curp: propJuan.curp, rfc: propJuan.rfc, email: null, municipio: propJuan.municipio, telefono: propJuan.telefono });
  }

  const propMaria = await prisma.propietario.upsert({
    where: { curp: 'GASM900305MDGRRT09' },
    update: {},
    create: { nombre: 'María', apellidos: 'García Soto', curp: 'GASM900305MDGRRT09', rfc: 'GASM900305XYZ', telefono: '6187654321', direccion: 'Rancho Las Flores', municipio: 'Canatlán', usuarioId: maria.id },
  });
  const propMariaBlockchain = await prisma.blockchainSimulada.findFirst({ where: { tipoRegistro: 'propietario', referenciaId: propMaria.id } });
  if (!propMariaBlockchain) {
    await registrarEnBlockchain('propietario', propMaria.id, { id: propMaria.id, nombre: propMaria.nombre, apellidos: propMaria.apellidos, curp: propMaria.curp, rfc: propMaria.rfc, email: null, municipio: propMaria.municipio, telefono: propMaria.telefono });
  }

  // ── UPPs ────────────────────────────────────────────────────────────────────
  const upp1 = await prisma.uPP.upsert({
    where: { claveUPP: '100100000001' },
    update: {},
    create: { claveUPP: '100100000001', nombre: 'Rancho El Mezquite', municipio: 'Durango', latitud: 24.02, longitud: -104.67, tipoExplotacion: 'Cría', superficieHa: 150, capacidadAnimales: 200, propietarioId: propJuan.id },
  });
  const upp1Blockchain = await prisma.blockchainSimulada.findFirst({ where: { tipoRegistro: 'upp', referenciaId: upp1.id } });
  if (!upp1Blockchain) {
    await registrarEnBlockchain('upp', upp1.id, { id: upp1.id, claveUPP: upp1.claveUPP, nombre: upp1.nombre, estatusSanitario: upp1.estatusSanitario, propietarioId: upp1.propietarioId, activa: upp1.activa, tipoExplotacion: upp1.tipoExplotacion, municipio: upp1.municipio });
  }

  const upp2 = await prisma.uPP.upsert({
    where: { claveUPP: '100500000002' },
    update: {},
    create: { claveUPP: '100500000002', nombre: 'Rancho Las Flores', municipio: 'Canatlán', latitud: 24.52, longitud: -104.78, tipoExplotacion: 'Doble propósito', superficieHa: 300, capacidadAnimales: 400, propietarioId: propMaria.id },
  });
  const upp2Blockchain = await prisma.blockchainSimulada.findFirst({ where: { tipoRegistro: 'upp', referenciaId: upp2.id } });
  if (!upp2Blockchain) {
    await registrarEnBlockchain('upp', upp2.id, { id: upp2.id, claveUPP: upp2.claveUPP, nombre: upp2.nombre, estatusSanitario: upp2.estatusSanitario, propietarioId: upp2.propietarioId, activa: upp2.activa, tipoExplotacion: upp2.tipoExplotacion, municipio: upp2.municipio });
  }
  console.log('✅ UPPs listas con blockchain');

  // ── Animales (30) ───────────────────────────────────────────────────────────
  const razas = ['Hereford', 'Angus', 'Charolais', 'Simmental', 'Brahman', 'Beefmaster'];
  const colores = ['Rojo', 'Negro', 'Blanco', 'Pinto', 'Bayo', 'Colorado'];
  const propositos = ['CRIA', 'ENGORDA', 'LECHE', 'EXPORTACION'];
  const nombres = ['Luna', 'Estrella', 'Tormenta', 'Relámpago', 'Princesa', 'Toro Negro', 'Blanca Nieves', 'Canela', 'Paloma', 'Bravo'];

  for (let i = 1; i <= 30; i++) {
    const esDeJuan = i <= 15;
    const arete = `MX10-${String(i).padStart(8, '0')}`;
    const sexo = i % 3 === 0 ? 'MACHO' : 'HEMBRA';
    const raza = razas[i % razas.length];
    const color = colores[i % colores.length];
    const proposito = propositos[i % propositos.length];
    const fechaNacimiento = new Date(2020 + (i % 4), i % 12, (i % 28) + 1);
    const peso = 300 + (i * 13 % 400); // determinístico (sin random)

    const animal = await prisma.animal.upsert({
      where: { areteNacional: arete },
      update: {},
      create: {
        areteNacional: arete,
        rfidTag: `RFID-${String(i).padStart(10, '0')}`,
        nombre: i <= 10 ? nombres[i - 1] : null,
        raza, sexo: sexo as any, fechaNacimiento, color, peso, proposito: proposito as any,
        propietarioId: esDeJuan ? propJuan.id : propMaria.id,
        uppId: esDeJuan ? upp1.id : upp2.id,
      },
    });

    const areteExiste = await prisma.historialArete.findFirst({ where: { animalId: animal.id } });
    if (!areteExiste) {
      await prisma.historialArete.create({
        data: { tipoArete: 'NACIONAL', numeroArete: arete, accion: 'ASIGNADO', motivo: 'Registro inicial', animalId: animal.id },
      });
    }

    // Blockchain del animal
    const animalBlockchain = await prisma.blockchainSimulada.findFirst({ where: { tipoRegistro: 'animal', referenciaId: animal.id } });
    if (!animalBlockchain) {
      await registrarEnBlockchain('animal', animal.id, {
        id: animal.id, areteNacional: animal.areteNacional, nombre: animal.nombre ?? null,
        raza: animal.raza, sexo: animal.sexo, fechaNacimiento: animal.fechaNacimiento?.toISOString() ?? null,
        estatusSanitario: animal.estatusSanitario, propietarioId: animal.propietarioId,
        uppId: animal.uppId, irisHash: animal.irisHash ?? null,
        proposito: animal.proposito, madreId: animal.madreId ?? null,
        color: animal.color ?? null, peso: animal.peso ?? null,
      });
    }
  }
  console.log('✅ 30 animales listos con blockchain');

  // ── Eventos sanitarios de ejemplo ───────────────────────────────────────────
  const animales = await prisma.animal.findMany({ take: 10, orderBy: { areteNacional: 'asc' } });
  for (const animal of animales) {
    const existeEvento = await prisma.eventoSanitario.findFirst({ where: { animalId: animal.id } });
    if (!existeEvento) {
      const evento = await prisma.eventoSanitario.create({
        data: {
          tipo: 'PRUEBA_TB',
          fecha: new Date('2025-03-15'),
          resultado: 'NEGATIVO',
          mvzResponsable: 'Dr. Roberto Méndez García',
          cedulaMvz: '12345678',
          rnmvz: 'RNMVZ-DGO-001',
          descripcion: 'Prueba tuberculosis rutinaria campaña 2025',
          lote: 'LOTE-TB-2025-001',
          animalId: animal.id,
        },
      });
      await registrarEnBlockchain('evento', evento.id, {
        id: evento.id, tipo: evento.tipo, fecha: evento.fecha?.toISOString() ?? null,
        resultado: evento.resultado, mvzResponsable: evento.mvzResponsable,
        cedulaMvz: evento.cedulaMvz, rnmvz: evento.rnmvz, animalId: evento.animalId,
        descripcion: evento.descripcion, lote: evento.lote, proximaFecha: null,
      });
    }
  }
  console.log('✅ Eventos sanitarios de ejemplo con blockchain');

  const totalBloques = await prisma.blockchainSimulada.count();
  console.log(`\n🎉 Seed completado! Bloques en blockchain: ${totalBloques}`);
  console.log('📋 Usuarios de prueba:');
  console.log('   superadmin@siggan.mx / super123  (SUPER_ADMIN Primario)');
  console.log('   admin@siggan.mx / admin123        (ADMIN)');
  console.log('   mvz@siggan.mx / mvz123            (MVZ)');
  console.log('   juan@email.com / prod123           (PRODUCTOR)');
  console.log('   maria@email.com / prod123          (PRODUCTOR)');
  console.log('   pendiente@email.com / pend123      (PENDIENTE)');
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
