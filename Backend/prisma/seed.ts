/**
 * Seed de BIMAT: una simulacion COMPLETA del ciclo ganadero (2025 → 2026-12-13).
 *
 *   npx prisma db seed      # aborta si ya hay datos
 *   npx tsx prisma/seed.ts --forzar
 *
 * Antes el seed sembraba 30 animales con un solo evento, y los huecos (sin madre, sin
 * pesos, sin ofertas, sin cuentas suspendidas…) rompian el ciclo de trabajo. Aqui hay:
 * nacimientos con genealogia y ciclo reproductivo, vacunaciones y pruebas TB/BR (con un
 * reactor en cuarentena), compraventas en todos los estatus (con transferencia de
 * propiedad), formularios de los 7 tipos, control ganadero (peso y leche), IoT con
 * alertas y cuentas en todos los estados (activa, pendiente, suspendida, bloqueada).
 *
 * La cadena de integridad se escribe por el MISMO camino que la aplicacion
 * (`anexarBloque`): cada bloque sale firmado con ML-DSA-65 y en orden cronologico. Este
 * archivo ya no lleva su propia copia del algoritmo.
 *
 * Los datos son SIMULADOS. Los irisHash son huellas inventadas (no hay iris detras) y no
 * hay documentos subidos. Las cuentas conservan los correos y contrasenas de siempre.
 *
 * IMPORTANTE: con el bot de notificaciones (pre-IAConectors) ENCENDIDO, sembrar lecturas
 * IoT dispara su trigger y manda correos/Telegram de verdad. Apagalo antes de sembrar.
 */

import 'reflect-metadata';
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import crypto, { randomUUID } from 'node:crypto';
import {
  funcionMatematica, generarHash, generarHashFinal, serializar, type TipoRegistro,
} from '../src/blockchain-core';
import { anexarBloque } from '../src/blockchain-append';
import { obtenerFirmante } from '../src/pqc/chain-signer';
import { BlockchainService } from '../src/modules/blockchain/blockchain.service';

const prisma = new PrismaClient();
const cadena = new BlockchainService(prisma as never);
const FORZAR = process.argv.includes('--forzar');

// ── Azar reproducible: mismos datos en cada corrida ─────────────────────────
let semilla = 20261213;
function azar(): number {
  semilla |= 0; semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const entre = (a: number, b: number) => a + azar() * (b - a);
const entero = (a: number, b: number) => Math.round(entre(a, b));
const elegir = <T,>(xs: readonly T[]): T => xs[Math.floor(azar() * xs.length)];
const redondea = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

// Fechas en hora de Mexico (UTC-6) a las 09:00 salvo que se pida otra.
const fecha = (y: number, m: number, d: number, h = 9) => new Date(Date.UTC(y, m - 1, d, h + 6, 0, 0));
const sumaDias = (f: Date, n: number) => new Date(f.getTime() + n * 86_400_000);
const AHORA = fecha(2026, 12, 13, 8);

// ── Bloques: se acumulan con su fecha y se escriben ordenados al final ──────
interface Pendiente { cuando: Date; tipo: TipoRegistro; id: string; datos: Record<string, unknown>; orden: number }
const pendientes: Pendiente[] = [];
/** Congela los datos canonicos AHORA (el estado en ese momento) y los sella luego, en orden de fecha. */
async function sellar(tipo: TipoRegistro, id: string, cuando: Date) {
  const datos = await cadena.obtenerDatosCanonicos(tipo, id);
  if (!datos) throw new Error(`sin datos canonicos para ${tipo}:${id}`);
  pendientes.push({ cuando, tipo, id, datos, orden: pendientes.length });
}
async function escribirCadena() {
  pendientes.sort((a, b) => a.cuando.getTime() - b.cuando.getTime() || a.orden - b.orden);
  for (const p of pendientes) {
    const ts = p.cuando.toISOString();
    const payload = serializar(p.datos);
    await prisma.$transaction((tx) => anexarBloque(tx, {
      tipo: p.tipo, referenciaId: p.id, hashDatos: generarHash(payload),
      funcionMatem: funcionMatematica(payload), hashFinal: generarHashFinal(payload, ts), ts,
    }));
  }
  return pendientes.length;
}

// ── Cuentas ──────────────────────────────────────────────────────────────────
interface DatosUsuario {
  email: string; password: string; nombre: string; apellidos: string; rol: string;
  estatus?: string; activo?: boolean; esSuperAdmin?: boolean; esPrimario?: boolean;
  telefono?: string; rfc?: string; curp?: string; direccion?: string; municipio?: string;
  cedulaProfesional?: string; credencialSenasica?: string; vigenciaCredencial?: Date; ddr?: string;
  creadoPorId?: string; motivoSuspension?: string; tipoSuspension?: string; suspendidoAt?: Date; suspendidoPorId?: string;
  alta: Date;
}

async function crearUsuario(d: DatosUsuario) {
  const { password, alta, ...resto } = d;
  const hash = await bcrypt.hash(password, 10);
  const usuario = await prisma.usuario.create({
    data: { ...(resto as object), password: hash, estatus: (d.estatus ?? 'ACTIVO') as never, activo: d.activo ?? true, emailVerified: true, createdAt: alta } as never,
  });
  // Better Auth guarda el hash de la contrasena en Account, no en Usuario.
  await prisma.account.create({
    data: { id: randomUUID(), accountId: usuario.id, providerId: 'credential', userId: usuario.id, password: hash, createdAt: alta, updatedAt: alta },
  });
  await sellar('usuario', usuario.id, alta);
  return usuario;
}

// ── Catalogos ────────────────────────────────────────────────────────────────
const MVZ_A = { nombre: 'Dr. Roberto Méndez García', cedula: '12345678', rnmvz: 'RNMVZ-DGO-001', vigencia: '2027-12-31' };
const MVZ_B = { nombre: 'Dra. Laura Hernández Ríos', cedula: '87654321', rnmvz: 'RNMVZ-DGO-002', vigencia: '2028-06-30' };

let contadorArete = 0;
let contadorRfid = 0;
let contadorExp = 0;
const nuevoArete = () => `MX10${String(++contadorArete).padStart(7, '0')}`;
const nuevoRfid = () => `RFID-DGO-${String(++contadorRfid).padStart(6, '0')}`;
const nuevoExp = () => `EXP-MX-${String(++contadorExp).padStart(7, '0')}`;
const irisSimulado = (arete: string) => crypto.createHash('sha256').update(`iris-simulado:${arete}`).digest('hex');

// ── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log('🌱 Seed BIMAT — simulación completa');
  obtenerFirmante(); // falla ya, con un mensaje claro, si no hay llave de firma
  if (!process.env.BLOCKCHAIN_SALT) throw new Error('BLOCKCHAIN_SALT no está definida');

  const [bloques, usuarios] = await Promise.all([prisma.blockchainSimulada.count(), prisma.usuario.count()]);
  if ((bloques > 0 || usuarios > 0) && !FORZAR) {
    throw new Error(`La base ya tiene datos (${usuarios} usuarios, ${bloques} bloques). Vacíala con scripts/reset/vaciar-datos.sql o usa --forzar bajo tu responsabilidad.`);
  }

  // ── Cuentas ─────────────────────────────────────────────────────────────
  const superAdmin = await crearUsuario({ alta: fecha(2025, 1, 6), email: 'superadmin@siggan.mx', password: 'super123', nombre: 'Super', apellidos: 'Admin', rol: 'SUPER_ADMIN', esSuperAdmin: true, esPrimario: true, municipio: 'Durango' });
  const admin = await crearUsuario({ alta: fecha(2025, 1, 7), email: 'admin@siggan.mx', password: 'admin123', nombre: 'Carlos', apellidos: 'Administrador', rol: 'ADMIN', creadoPorId: superAdmin.id, municipio: 'Durango' });
  const mvzA = await crearUsuario({ alta: fecha(2025, 1, 15), email: 'mvz@siggan.mx', password: 'mvz123', nombre: 'Dr. Roberto', apellidos: 'Méndez García', rol: 'MVZ', telefono: '6181234567', rfc: 'MEGR800115ABC', cedulaProfesional: MVZ_A.cedula, credencialSenasica: 'SEN-DGO-2024-001', vigenciaCredencial: new Date(MVZ_A.vigencia), ddr: 'DDR 01 Durango', municipio: 'Durango' });
  const mvzB = await crearUsuario({ alta: fecha(2025, 2, 3), email: 'mvz2@siggan.mx', password: 'mvz2123', nombre: 'Dra. Laura', apellidos: 'Hernández Ríos', rol: 'MVZ', telefono: '6181112233', rfc: 'HERL850822XYZ', cedulaProfesional: MVZ_B.cedula, credencialSenasica: 'SEN-DGO-2025-014', vigenciaCredencial: new Date(MVZ_B.vigencia), ddr: 'DDR 02 Canatlán', municipio: 'Canatlán' });
  const juan = await crearUsuario({ alta: fecha(2025, 1, 20), email: 'juan@email.com', password: 'prod123', nombre: 'Juan', apellidos: 'Pérez López', rol: 'PRODUCTOR', telefono: '6189876543', rfc: 'PELJ850720ABC', curp: 'PELJ850720HDGRPN01', direccion: 'Calle Ganaderos #123', municipio: 'Durango' });
  const maria = await crearUsuario({ alta: fecha(2025, 1, 22), email: 'maria@email.com', password: 'prod123', nombre: 'María', apellidos: 'García Soto', rol: 'PRODUCTOR', telefono: '6187654321', rfc: 'GASM900305XYZ', curp: 'GASM900305MDGRRT09', direccion: 'Rancho Las Flores', municipio: 'Canatlán' });
  const carlos = await crearUsuario({ alta: fecha(2025, 3, 10), email: 'carlos@email.com', password: 'prod123', nombre: 'Carlos', apellidos: 'Rivera Ibarra', rol: 'PRODUCTOR', telefono: '6184445566', rfc: 'RIIC880112AB3', curp: 'RIIC880112HDGVBR05', direccion: 'Carretera a Nombre de Dios km 8', municipio: 'Nombre de Dios' });
  const ramonU = await crearUsuario({ alta: fecha(2025, 4, 2), email: 'bloqueado@email.com', password: 'bloq123', nombre: 'Ramón', apellidos: 'Cortés Villa', rol: 'PRODUCTOR', telefono: '6187770011', rfc: 'COVR790930KL1', curp: 'COVR790930HDGRLM02', direccion: 'Rancho El Sauz', municipio: 'Durango', estatus: 'SUSPENDIDO_DEFINITIVO', activo: false, tipoSuspension: 'DEFINITIVO', motivoSuspension: 'Venta de animales con documentación alterada (denuncia SENASICA 2026-11-02)', suspendidoAt: fecha(2026, 11, 9), suspendidoPorId: admin.id });
  await crearUsuario({ alta: fecha(2025, 6, 18), email: 'suspendido@email.com', password: 'susp123', nombre: 'Elena', apellidos: 'Montes Aguirre', rol: 'PRODUCTOR', telefono: '6189990022', curp: 'MOAE910214MDGNGL08', municipio: 'Canatlán', estatus: 'SUSPENDIDO_TEMPORAL', activo: false, tipoSuspension: 'TEMPORAL', motivoSuspension: 'Constancia de UPP vencida: presentar la renovación para reactivar la cuenta', suspendidoAt: fecha(2026, 11, 20), suspendidoPorId: admin.id });
  await crearUsuario({ alta: fecha(2026, 12, 1), email: 'pendiente@email.com', password: 'pend123', nombre: 'Pedro', apellidos: 'Rodríguez (Pendiente)', rol: 'PRODUCTOR', estatus: 'PENDIENTE', activo: false, curp: 'RODP950415HDGRDR08', municipio: 'Nombre de Dios' });
  await crearUsuario({ alta: fecha(2026, 12, 8), email: 'mvzpendiente@siggan.mx', password: 'pend123', nombre: 'Dr. Andrés', apellidos: 'Valdez Soto', rol: 'MVZ', estatus: 'PENDIENTE', activo: false, cedulaProfesional: '55667788', credencialSenasica: 'SEN-DGO-2026-031', municipio: 'Durango' });

  // Ventanillas oficiales (example.com: dominio reservado, no entrega a nadie).
  const VENTANILLAS = [
    { email: 'siniiga.durango@example.com', password: 'siniiga123', nombre: 'SINIIGA', apellidos: 'Durango', rol: 'SINIIGA', municipio: undefined as string | undefined },
    { email: 'union.durango@example.com', password: 'union123', nombre: 'Unión Ganadera', apellidos: 'Durango', rol: 'UNION_GANADERA', municipio: 'Durango' },
    { email: 'union.regional@example.com', password: 'union123', nombre: 'Unión Ganadera', apellidos: 'Regional', rol: 'UNION_GANADERA', municipio: undefined as string | undefined },
    { email: 'juez.durango@example.com', password: 'juez123', nombre: 'Juez Municipal', apellidos: 'de Durango', rol: 'JUEZ', municipio: 'Durango' },
    { email: 'juez.canatlan@example.com', password: 'juez123', nombre: 'Juez Municipal', apellidos: 'de Canatlán', rol: 'JUEZ', municipio: 'Canatlán' },
  ];
  for (const v of VENTANILLAS) await crearUsuario({ ...v, alta: fecha(2025, 2, 10) });
  console.log('✅ 16 cuentas: activas, pendientes, suspendidas, bloqueada y ventanillas');

  // ── Propietarios y UPPs ─────────────────────────────────────────────────
  const mkProp = async (u: { id: string; nombre: string; apellidos: string; curp: string | null; rfc: string | null; telefono: string | null; direccion: string | null; municipio: string | null }, alta: Date) => {
    const p = await prisma.propietario.create({ data: { nombre: u.nombre, apellidos: u.apellidos, curp: u.curp, rfc: u.rfc, telefono: u.telefono, direccion: u.direccion, municipio: u.municipio ?? 'Durango', usuarioId: u.id, createdAt: alta } });
    await sellar('propietario', p.id, alta);
    return p;
  };
  const propJuan = await mkProp(juan, fecha(2025, 1, 21));
  const propMaria = await mkProp(maria, fecha(2025, 1, 23));
  const propCarlos = await mkProp(carlos, fecha(2025, 3, 11));
  const propRamon = await mkProp(ramonU, fecha(2025, 4, 3));

  const mkUpp = async (d: { clave: string; nombre: string; municipio: string; lat: number; lon: number; tipo: string; ha: number; cap: number; prop: { id: string }; alta: Date; aprob?: string; rechazo?: string; activa?: boolean; lora?: boolean; sanitario?: string }) => {
    const u = await prisma.uPP.create({
      data: {
        claveUPP: d.clave, nombre: d.nombre, municipio: d.municipio, latitud: d.lat, longitud: d.lon, tipoExplotacion: d.tipo,
        superficieHa: d.ha, capacidadAnimales: d.cap, propietarioId: d.prop.id, createdAt: d.alta,
        estatusAprobacion: (d.aprob ?? 'APROBADA') as never, motivoRechazo: d.rechazo, activa: d.activa ?? true,
        estatusSanitario: d.sanitario ?? 'LIBRE', loraNetworkKey: d.lora ? crypto.randomBytes(16).toString('hex') : null,
      },
    });
    await sellar('upp', u.id, d.alta);
    return u;
  };
  const upp1 = await mkUpp({ clave: '100100000001', nombre: 'Rancho El Mezquite', municipio: 'Durango', lat: 24.02, lon: -104.67, tipo: 'Cría', ha: 150, cap: 200, prop: propJuan, alta: fecha(2025, 1, 25), lora: true });
  const upp2 = await mkUpp({ clave: '100500000002', nombre: 'Rancho Las Flores', municipio: 'Canatlán', lat: 24.52, lon: -104.78, tipo: 'Doble propósito', ha: 300, cap: 400, prop: propMaria, alta: fecha(2025, 1, 27), lora: true });
  // La UPP de Carlos queda en cuarentena por el reactor de TB de noviembre 2026 (ver abajo).
  const upp3 = await mkUpp({ clave: 'DGO-000012', nombre: 'Rancho Santa Rita', municipio: 'Nombre de Dios', lat: 23.84, lon: -104.24, tipo: 'Engorda', ha: 220, cap: 300, prop: propCarlos, alta: fecha(2025, 3, 14), lora: true, sanitario: 'EN_PROCESO' });
  await mkUpp({ clave: 'DGO-000013', nombre: 'Rancho La Esperanza', municipio: 'Nombre de Dios', lat: 23.9, lon: -104.3, tipo: 'Cría', ha: 80, cap: 100, prop: propCarlos, alta: fecha(2026, 12, 2), aprob: 'PENDIENTE', activa: false, sanitario: 'EN_PROCESO' });
  await mkUpp({ clave: 'DGO-000014', nombre: 'Rancho Los Álamos', municipio: 'Canatlán', lat: 24.6, lon: -104.9, tipo: 'Doble propósito', ha: 60, cap: 90, prop: propMaria, alta: fecha(2026, 10, 15), aprob: 'RECHAZADA', rechazo: 'Escritura ilegible: presentar copia certificada del título de propiedad', activa: false, sanitario: 'EN_PROCESO' });
  const upp6 = await mkUpp({ clave: 'DGO-000015', nombre: 'Rancho El Sauz', municipio: 'Durango', lat: 24.1, lon: -104.5, tipo: 'Engorda', ha: 110, cap: 150, prop: propRamon, alta: fecha(2025, 4, 6) });
  console.log('✅ 4 propietarios y 6 UPPs (aprobadas, pendiente y rechazada)');

  // ── Animales ────────────────────────────────────────────────────────────
  type Sexo = 'MACHO' | 'HEMBRA';
  interface Esp {
    clave: string; nombre?: string; sexo: Sexo; raza: string; nace: Date; prop: { id: string }; upp: { id: string };
    proposito: string; color: string; peso: number; madre?: string; padre?: string; iris?: boolean; collar?: number; exportacion?: boolean;
    parto?: { tipo: string; hora: string; pesoNac: number; gemelar?: boolean; camada?: number };
  }
  const E: Esp[] = [];
  const add = (e: Esp) => E.push(e);

  // Juan · Rancho El Mezquite (cría y engorda)
  add({ clave: 'J01', nombre: 'Luna', sexo: 'HEMBRA', raza: 'Hereford', nace: fecha(2019, 3, 8), prop: propJuan, upp: upp1, proposito: 'CRIA', color: 'Rojo', peso: 520, iris: true, collar: 1 });
  add({ clave: 'J02', nombre: 'Estrella', sexo: 'HEMBRA', raza: 'Angus', nace: fecha(2018, 11, 19), prop: propJuan, upp: upp1, proposito: 'CRIA', color: 'Negro', peso: 545, iris: true, collar: 2 });
  add({ clave: 'J03', nombre: 'Canela', sexo: 'HEMBRA', raza: 'Hereford', nace: fecha(2020, 2, 4), prop: propJuan, upp: upp1, proposito: 'CRIA', color: 'Colorado', peso: 498, collar: 3 });
  add({ clave: 'J04', nombre: 'Paloma', sexo: 'HEMBRA', raza: 'Charolais', nace: fecha(2019, 7, 23), prop: propJuan, upp: upp1, proposito: 'CRIA', color: 'Blanco', peso: 560, iris: true, collar: 4 });
  add({ clave: 'J05', nombre: 'Princesa', sexo: 'HEMBRA', raza: 'Angus', nace: fecha(2020, 5, 11), prop: propJuan, upp: upp1, proposito: 'CRIA', color: 'Negro', peso: 510, collar: 5 });
  add({ clave: 'J06', nombre: 'Toro Negro', sexo: 'MACHO', raza: 'Angus', nace: fecha(2018, 4, 2), prop: propJuan, upp: upp1, proposito: 'CRIA', color: 'Negro', peso: 890, iris: true, collar: 6 });
  add({ clave: 'J07', nombre: 'Brisa', sexo: 'HEMBRA', raza: 'Hereford', nace: fecha(2025, 4, 12, 6), prop: propJuan, upp: upp1, proposito: 'CRIA', color: 'Rojo', peso: 310, madre: 'J01', padre: 'J06', parto: { tipo: 'NORMAL', hora: '06:20', pesoNac: 34.5 } });
  add({ clave: 'J08', nombre: 'Bravo', sexo: 'MACHO', raza: 'Angus', nace: fecha(2025, 6, 3, 21), prop: propJuan, upp: upp1, proposito: 'ENGORDA', color: 'Negro', peso: 360, madre: 'J02', padre: 'J06', parto: { tipo: 'ASISTIDO', hora: '21:45', pesoNac: 39 } });
  add({ clave: 'J09', sexo: 'HEMBRA', raza: 'Hereford', nace: fecha(2025, 9, 21, 5), prop: propJuan, upp: upp1, proposito: 'CRIA', color: 'Colorado', peso: 240, madre: 'J03', padre: 'J06', parto: { tipo: 'NORMAL', hora: '05:10', pesoNac: 33 } });
  add({ clave: 'J10', sexo: 'MACHO', raza: 'Charolais', nace: fecha(2026, 2, 14, 14), prop: propJuan, upp: upp1, proposito: 'ENGORDA', color: 'Blanco', peso: 185, madre: 'J04', padre: 'J06', parto: { tipo: 'NORMAL', hora: '14:05', pesoNac: 41 } });
  add({ clave: 'J13', sexo: 'HEMBRA', raza: 'Hereford', nace: fecha(2026, 3, 8, 3), prop: propJuan, upp: upp1, proposito: 'CRIA', color: 'Rojo', peso: 165, madre: 'J01', padre: 'J06', parto: { tipo: 'NORMAL', hora: '03:30', pesoNac: 32 } });
  add({ clave: 'J11', sexo: 'HEMBRA', raza: 'Angus', nace: fecha(2026, 5, 30, 7), prop: propJuan, upp: upp1, proposito: 'CRIA', color: 'Negro', peso: 110, madre: 'J05', padre: 'J06', parto: { tipo: 'ASISTIDO', hora: '07:15', pesoNac: 29, gemelar: true, camada: 1 } });
  add({ clave: 'J12', sexo: 'MACHO', raza: 'Angus', nace: fecha(2026, 5, 30, 7), prop: propJuan, upp: upp1, proposito: 'ENGORDA', color: 'Negro', peso: 118, madre: 'J05', padre: 'J06', parto: { tipo: 'ASISTIDO', hora: '07:40', pesoNac: 31, gemelar: true, camada: 2 } });
  add({ clave: 'J14', nombre: 'Relámpago', sexo: 'MACHO', raza: 'Hereford', nace: fecha(2024, 1, 17), prop: propJuan, upp: upp1, proposito: 'ENGORDA', color: 'Rojo', peso: 470 });
  add({ clave: 'J15', nombre: 'Trueno', sexo: 'MACHO', raza: 'Angus', nace: fecha(2024, 3, 9), prop: propJuan, upp: upp1, proposito: 'ENGORDA', color: 'Negro', peso: 445 });

  // María · Rancho Las Flores (leche y doble propósito)
  const lecheras: Array<[string, string, string, Date, string, number]> = [
    ['M01', 'Blanca Nieves', 'Holstein', fecha(2019, 8, 14), 'Pinto', 610],
    ['M02', 'Margarita', 'Holstein', fecha(2018, 12, 1), 'Pinto', 625],
    ['M03', 'Amapola', 'Jersey', fecha(2020, 3, 27), 'Bayo', 430],
    ['M04', 'Tulipán', 'Simmental', fecha(2019, 10, 5), 'Colorado', 585],
    ['M05', 'Rosita', 'Holstein', fecha(2020, 9, 18), 'Pinto', 600],
    ['M06', 'Lola', 'Jersey', fecha(2021, 1, 9), 'Bayo', 420],
    ['M07', 'Camelia', 'Simmental', fecha(2020, 6, 22), 'Colorado', 575],
  ];
  lecheras.forEach(([clave, nombre, raza, nace, color, peso], i) => add({ clave, nombre, sexo: 'HEMBRA', raza, nace, prop: propMaria, upp: upp2, proposito: 'LECHE', color, peso, iris: i < 4, collar: 7 + i }));
  add({ clave: 'M08', nombre: 'Tormenta', sexo: 'MACHO', raza: 'Simmental', nace: fecha(2018, 5, 30), prop: propMaria, upp: upp2, proposito: 'CRIA', color: 'Colorado', peso: 920, iris: true });
  add({ clave: 'M09', nombre: 'Gotita', sexo: 'HEMBRA', raza: 'Holstein', nace: fecha(2025, 3, 5, 4), prop: propMaria, upp: upp2, proposito: 'LECHE', color: 'Pinto', peso: 330, madre: 'M01', padre: 'M08', parto: { tipo: 'NORMAL', hora: '04:30', pesoNac: 38 } });
  add({ clave: 'M10', sexo: 'MACHO', raza: 'Holstein', nace: fecha(2025, 7, 19, 17), prop: propMaria, upp: upp2, proposito: 'ENGORDA', color: 'Pinto', peso: 295, madre: 'M02', padre: 'M08', parto: { tipo: 'CESAREA', hora: '17:20', pesoNac: 44 } });
  add({ clave: 'M11', nombre: 'Perla', sexo: 'HEMBRA', raza: 'Jersey', nace: fecha(2025, 11, 2, 8), prop: propMaria, upp: upp2, proposito: 'LECHE', color: 'Bayo', peso: 190, madre: 'M03', padre: 'M08', parto: { tipo: 'NORMAL', hora: '08:00', pesoNac: 27 } });
  add({ clave: 'M12', sexo: 'MACHO', raza: 'Simmental', nace: fecha(2026, 4, 25, 12), prop: propMaria, upp: upp2, proposito: 'ENGORDA', color: 'Colorado', peso: 130, madre: 'M04', padre: 'M08', parto: { tipo: 'NORMAL', hora: '12:10', pesoNac: 40 } });
  add({ clave: 'M13', nombre: 'Dalia', sexo: 'HEMBRA', raza: 'Holstein', nace: fecha(2024, 4, 11), prop: propMaria, upp: upp2, proposito: 'LECHE', color: 'Pinto', peso: 430 });
  add({ clave: 'M14', nombre: 'Violeta', sexo: 'HEMBRA', raza: 'Jersey', nace: fecha(2024, 6, 30), prop: propMaria, upp: upp2, proposito: 'LECHE', color: 'Bayo', peso: 340 });

  // Carlos · Rancho Santa Rita (engorda y exportación)
  add({ clave: 'C01', nombre: 'Reina', sexo: 'HEMBRA', raza: 'Brahman', nace: fecha(2019, 9, 3), prop: propCarlos, upp: upp3, proposito: 'CRIA', color: 'Gris', peso: 540, iris: true, collar: 14 });
  add({ clave: 'C02', nombre: 'Soledad', sexo: 'HEMBRA', raza: 'Beefmaster', nace: fecha(2020, 1, 28), prop: propCarlos, upp: upp3, proposito: 'CRIA', color: 'Colorado', peso: 515, collar: 15 });
  add({ clave: 'C03', nombre: 'Aurora', sexo: 'HEMBRA', raza: 'Charolais', nace: fecha(2020, 8, 15), prop: propCarlos, upp: upp3, proposito: 'CRIA', color: 'Blanco', peso: 565, collar: 16 });
  add({ clave: 'C04', nombre: 'Zeus', sexo: 'MACHO', raza: 'Brahman', nace: fecha(2018, 10, 12), prop: propCarlos, upp: upp3, proposito: 'CRIA', color: 'Gris', peso: 950, iris: true });
  for (let i = 5; i <= 12; i++) {
    add({
      clave: `C${String(i).padStart(2, '0')}`, sexo: 'MACHO', raza: elegir(['Brahman', 'Beefmaster', 'Charolais']),
      nace: fecha(2024, entero(1, 6), entero(1, 27)), prop: propCarlos, upp: upp3, proposito: 'EXPORTACION',
      color: elegir(['Gris', 'Colorado', 'Blanco']), peso: entero(380, 470), exportacion: i <= 9, iris: i % 2 === 1,
    });
  }

  // Ramón · Rancho El Sauz (cuenta hoy bloqueada)
  for (let i = 1; i <= 4; i++) add({ clave: `R0${i}`, sexo: i === 4 ? 'HEMBRA' : 'MACHO', raza: 'Beefmaster', nace: fecha(2024, 2 + i, 10), prop: propRamon, upp: upp6, proposito: 'ENGORDA', color: 'Colorado', peso: entero(400, 460) });

  // Los adultos se dan de alta cuando su dueno entra a la plataforma; las crias, al nacer.
  const ALTA_DUENO = new Map<string, Date>([[propJuan.id, fecha(2025, 2, 1)], [propMaria.id, fecha(2025, 2, 5)], [propCarlos.id, fecha(2025, 3, 20)], [propRamon.id, fecha(2025, 4, 10)]]);
  const registroDe = (e: Esp) => (e.madre ? e.nace : sumaDias(ALTA_DUENO.get(e.prop.id)!, entero(0, 20)));

  // Crear: las madres/padre antes que las crias (madreId es una FK)
  const idDe: Record<string, string> = {};
  const aretePorClave: Record<string, string> = {};
  const registroPorClave: Record<string, Date> = {};
  const razaPorClave: Record<string, string> = Object.fromEntries(E.map((e) => [e.clave, e.raza]));
  const orden = [...E].sort((a, b) => Number(!!a.madre) - Number(!!b.madre) || a.nace.getTime() - b.nace.getTime());

  for (const e of orden) {
    const arete = nuevoArete();
    aretePorClave[e.clave] = arete;
    const registro = registroDe(e);
    registroPorClave[e.clave] = registro;
    const a = await prisma.animal.create({
      data: {
        areteNacional: arete, rfidTag: nuevoRfid(), loraNodeId: e.collar ?? null, nombre: e.nombre ?? null, raza: e.raza,
        sexo: e.sexo, fechaNacimiento: e.nace, color: e.color, peso: e.peso, proposito: e.proposito,
        irisHash: e.iris ? irisSimulado(arete) : null,
        pesoNacimiento: e.parto?.pesoNac ?? null, horaNacimiento: e.parto?.hora ?? null,
        condicionCorporal: e.parto ? null : redondea(entre(2.8, 4.2)),
        areteNacionalPadre: e.padre ? aretePorClave[e.padre] ?? null : null, razaPadre: e.padre ? razaPorClave[e.padre] : null,
        tipoParto: e.parto?.tipo ?? null, esGemelar: e.parto?.gemelar ?? false, numCriaCamada: e.parto?.camada ?? null,
        areteExportacion: e.exportacion ? nuevoExp() : null,
        madreId: e.madre ? idDe[e.madre] : null, propietarioId: e.prop.id, uppId: e.upp.id,
        createdAt: registro,
      },
    });
    idDe[e.clave] = a.id;
    await prisma.historialArete.create({ data: { tipoArete: 'NACIONAL', numeroArete: arete, accion: 'ASIGNADO', motivo: e.madre ? 'Nacimiento' : 'Registro inicial', fecha: registro, animalId: a.id } });
    if (e.exportacion) {
      await prisma.historialArete.create({ data: { tipoArete: 'EXPORTACION', numeroArete: a.areteExportacion!, accion: 'ASIGNADO', motivo: 'Solicitud de arete de exportación aprobada', fecha: sumaDias(registro, 120), animalId: a.id } });
    }
    await sellar('animal', a.id, registro);
  }
  // Un arete perdido y repuesto (historial con mas de un movimiento).
  for (const clave of ['J03', 'M05', 'C02']) {
    const nuevo = nuevoArete();
    const vieja = aretePorClave[clave];
    await prisma.animal.update({ where: { id: idDe[clave] }, data: { areteNacional: nuevo } });
    await prisma.historialArete.createMany({ data: [
      { tipoArete: 'NACIONAL', numeroArete: vieja, accion: 'BAJA', motivo: 'Arete perdido en el corral', fecha: fecha(2026, 2, 3), animalId: idDe[clave] },
      { tipoArete: 'NACIONAL', numeroArete: nuevo, accion: 'ASIGNADO', motivo: 'Reposición por pérdida', fecha: fecha(2026, 2, 3, 11), animalId: idDe[clave] },
    ] });
    aretePorClave[clave] = nuevo;
    await sellar('animal', idDe[clave], fecha(2026, 2, 3, 11));
  }
  await prisma.areteDisponible.createMany({
    data: [
      ...Array.from({ length: 30 }, (_, i) => ({ numero: `MX10${String(500 + i).padStart(7, '0')}`, tipo: 'NACIONAL' })),
      ...Array.from({ length: 15 }, (_, i) => ({ numero: `EXP-MX-${String(500 + i).padStart(7, '0')}`, tipo: 'EXPORTACION' })),
    ],
  });
  console.log(`✅ ${E.length} animales con genealogía, aretes e historial`);

  // ── Ciclo reproductivo: celo → monta/IA → diagnóstico → parto ──────────
  let nReproductivos = 0;
  const repro = async (animal: string, tipo: string, cuando: Date, por: { id: string }, extra: Record<string, unknown> = {}) => {
    await prisma.registroReproductivo.create({ data: { tipo: tipo as never, fecha: cuando, animalId: idDe[animal], registradoPorId: por.id, ...extra } });
    nReproductivos++;
  };
  for (const cria of E.filter((e) => e.madre)) {
    const duenio = cria.prop === propMaria ? maria : cria.prop === propCarlos ? carlos : juan;
    const mvz = cria.prop === propMaria ? mvzB : mvzA;
    const parto = cria.nace;
    const servicio = sumaDias(parto, -283);
    const ia = cria.prop === propMaria || cria.clave === 'J10';
    // Hay servicios de 2024: solo se registran los que caen despues de que la madre estaba en la plataforma.
    if (servicio < registroPorClave[cria.madre!]) continue;
    await repro(cria.madre!, 'CELO_DETECTADO', sumaDias(servicio, -1), duenio, { observaciones: 'Celo observado por el vaquero en la mañana' });
    if (ia) await repro(cria.madre!, 'INSEMINACION_ARTIFICIAL', servicio, mvz, { idSemen: `PAJ-${cria.padre}-${entero(1000, 9999)}`, observaciones: `Inseminada por ${mvz === mvzA ? MVZ_A.nombre : MVZ_B.nombre}` });
    else await repro(cria.madre!, 'MONTA_NATURAL', servicio, duenio, { toroSemental: aretePorClave[cria.padre!] });
    await repro(cria.madre!, 'DIAGNOSTICO_GESTACION_POSITIVO', sumaDias(servicio, 62), mvz, { resultado: 'POSITIVO', observaciones: 'Palpación rectal, 60 días' });
    await repro(cria.madre!, 'PARTO', parto, duenio, { observaciones: `${cria.parto!.tipo}${cria.parto!.gemelar ? ', gemelar' : ''}; cría ${aretePorClave[cria.clave]}` });
    if (cria.madre!.startsWith('M')) await repro(cria.madre!, 'SECADO', sumaDias(parto, -60), duenio, { observaciones: 'Secado antes del parto' });
  }
  // Casos que no terminan en parto, para que la pantalla no sea todo exito.
  await repro('M05', 'INSEMINACION_ARTIFICIAL', fecha(2026, 6, 4), mvzB, { idSemen: 'PAJ-M08-4471' });
  await repro('M05', 'DIAGNOSTICO_GESTACION_NEGATIVO', fecha(2026, 8, 6), mvzB, { resultado: 'NEGATIVO' });
  await repro('M06', 'MONTA_NATURAL', fecha(2026, 3, 2), maria, { toroSemental: aretePorClave['M08'] });
  await repro('M06', 'DIAGNOSTICO_GESTACION_POSITIVO', fecha(2026, 5, 5), mvzB, { resultado: 'POSITIVO' });
  await repro('M06', 'ABORTO', fecha(2026, 8, 19), maria, { observaciones: 'Aborto a los 5 meses; se avisó al MVZ' });
  await repro('J02', 'MONTA_NATURAL', fecha(2026, 10, 1), juan, { toroSemental: aretePorClave['J06'] });
  await repro('J02', 'DIAGNOSTICO_GESTACION_POSITIVO', fecha(2026, 12, 3), mvzA, { resultado: 'POSITIVO', observaciones: 'Parto esperado para julio 2027' });
  await repro('C02', 'CELO_DETECTADO', fecha(2026, 12, 9), carlos, {});
  console.log(`✅ ${nReproductivos} registros reproductivos`);

  // ── Eventos sanitarios ──────────────────────────────────────────────────
  let nEventos = 0;
  const mvzDe = (e: Esp) => (e.prop === propMaria || e.prop === propRamon ? MVZ_B : MVZ_A);
  const evento = async (clave: string, tipo: string, cuando: Date, d: { resultado?: string; descripcion: string; lote?: string; proxima?: Date; obs?: string }, mvz: typeof MVZ_A) => {
    const ev = await prisma.eventoSanitario.create({
      data: {
        tipo: tipo as never, fecha: cuando, resultado: d.resultado ?? null, descripcion: d.descripcion, lote: d.lote ?? null,
        proximaFecha: d.proxima ?? null, observaciones: d.obs ?? null, mvzResponsable: mvz.nombre, cedulaMvz: mvz.cedula,
        rnmvz: mvz.rnmvz, vigenciaMvz: mvz.vigencia, animalId: idDe[clave], createdAt: cuando,
      },
    });
    nEventos++;
    await sellar('evento', ev.id, cuando);
    return ev;
  };

  for (const e of E) {
    const mvz = mvzDe(e);
    const registro = registroPorClave[e.clave];
    const adulto = !e.madre;
    // Campañas anuales de tuberculosis y brucelosis.
    for (const [anio, mes] of [[2025, 5], [2026, 3]] as const) {
      const f = fecha(anio, mes, entero(10, 24));
      if (f < sumaDias(registro, 7)) continue;
      await evento(e.clave, 'PRUEBA_TB', f, { resultado: 'NEGATIVO', descripcion: `Prueba de tuberculosis, campaña ${anio}`, lote: `LOTE-TB-${anio}-001`, proxima: sumaDias(f, 365) }, mvz);
      if (e.sexo === 'HEMBRA' && e.nace < sumaDias(f, -240)) await evento(e.clave, 'PRUEBA_BR', f, { resultado: 'NEGATIVO', descripcion: `Prueba de brucelosis, campaña ${anio}`, lote: `LOTE-BR-${anio}-001`, proxima: sumaDias(f, 365) }, mvz);
    }
    // Vacunas: las crias a los 3 y 6 meses, los adultos una vez al año.
    if (adulto) {
      await evento(e.clave, 'VACUNACION', fecha(2026, 4, entero(2, 20)), { resultado: 'APLICADA', descripcion: 'Vacuna triple bovina (clostridiales + pasteurella)', lote: `VAC-TRI-${entero(1000, 9999)}`, proxima: fecha(2027, 4, 15) }, mvz);
      await evento(e.clave, 'DESPARASITACION', fecha(2026, 9, entero(1, 20)), { resultado: 'APLICADA', descripcion: 'Desparasitación interna y externa (ivermectina)', lote: `IVM-${entero(100, 999)}`, proxima: fecha(2027, 3, 15) }, mvz);
    } else {
      const v1 = sumaDias(e.nace, 95);
      if (v1 < AHORA) await evento(e.clave, 'VACUNACION', v1, { resultado: 'APLICADA', descripcion: 'Primera dosis: clostridiales', lote: `VAC-CLO-${entero(1000, 9999)}`, proxima: sumaDias(v1, 30) }, mvz);
      const v2 = sumaDias(e.nace, 190);
      if (v2 < AHORA) await evento(e.clave, 'VACUNACION', v2, { resultado: 'APLICADA', descripcion: e.sexo === 'HEMBRA' ? 'Vacuna contra brucelosis (RB51), becerra' : 'Refuerzo de clostridiales', lote: `VAC-${entero(1000, 9999)}`, proxima: sumaDias(v2, 365) }, mvz);
      if (sumaDias(e.nace, 60) < AHORA) await evento(e.clave, 'DESPARASITACION', sumaDias(e.nace, 60), { resultado: 'APLICADA', descripcion: 'Primera desparasitación', lote: `IVM-${entero(100, 999)}` }, mvz);
      await evento(e.clave, 'INSPECCION', sumaDias(e.nace, 3), { resultado: 'SANO', descripcion: 'Revisión del recién nacido: calostro y cordón umbilical', obs: `Parto ${e.parto!.tipo.toLowerCase()}, peso al nacer ${e.parto!.pesoNac} kg` }, mvz);
    }
  }
  // Tratamientos puntuales.
  await evento('M07', 'TRATAMIENTO', fecha(2026, 7, 14), { resultado: 'RECUPERADO', descripcion: 'Mastitis clínica: penicilina intramamaria 5 días', lote: 'PEN-LM-2207', obs: 'Descartar leche 72 h tras el último tratamiento' }, MVZ_B);
  await evento('J14', 'TRATAMIENTO', fecha(2026, 5, 21), { resultado: 'RECUPERADO', descripcion: 'Pododermatitis: limpieza y antibiótico tópico' }, MVZ_A);
  await evento('M10', 'TRATAMIENTO', fecha(2026, 1, 9), { resultado: 'RECUPERADO', descripcion: 'Diarrea en becerro: suero oral y antibiótico' }, MVZ_B);
  await evento('C09', 'PESAJE', fecha(2026, 10, 5), { resultado: 'APTO', descripcion: 'Pesaje previo a exportación', obs: 'Peso mínimo de embarque alcanzado' }, MVZ_A);

  // El reactor: TB positivo → cuarentena, y su vecino en prueba.
  const rTB = await evento('C11', 'PRUEBA_TB', fecha(2026, 11, 5), { resultado: 'POSITIVO', descripcion: 'Prueba de tuberculosis (caudal): REACTOR', lote: 'LOTE-TB-2026-009', obs: 'Se notifica a SENASICA y se aísla el animal' }, MVZ_A);
  await prisma.animal.update({ where: { id: idDe['C11'] }, data: { estatusSanitario: 'CUARENTENADO' } });
  await sellar('animal', idDe['C11'], sumaDias(rTB.fecha, 1));
  await evento('C11', 'INSPECCION', fecha(2026, 11, 6), { resultado: 'CUARENTENA', descripcion: 'Inspección tras reactor: corral de aislamiento asignado' }, MVZ_A);
  await prisma.animal.update({ where: { id: idDe['C12'] }, data: { estatusSanitario: 'EN_PRUEBA' } });
  await evento('C12', 'PRUEBA_TB', fecha(2026, 11, 26), { resultado: 'PENDIENTE', descripcion: 'Segunda prueba (comparativa) por contacto con reactor' }, MVZ_A);
  await sellar('animal', idDe['C12'], fecha(2026, 11, 26, 10));
  await prisma.uPP.update({ where: { id: upp3.id }, data: { estatusSanitario: 'EN_CUARENTENA' } });
  await sellar('upp', upp3.id, fecha(2026, 11, 6, 12));
  console.log(`✅ ${nEventos} eventos sanitarios (vacunas, pruebas, tratamientos y un reactor en cuarentena)`);

  // ── Control ganadero: pesos y leche ─────────────────────────────────────
  const duenoDe = (e: Esp) => (e.prop === propMaria ? maria : e.prop === propCarlos ? carlos : e.prop === propRamon ? ramonU : juan);
  // Despues de venderse, el animal ya no lo pesa su antiguo dueno.
  const VENDIDO: Record<string, Date> = { J14: fecha(2026, 8, 12), M13: fecha(2026, 9, 14), C05: fecha(2026, 10, 9), R03: fecha(2026, 4, 2) };
  const filasPeso: Array<{ peso: number; fecha: Date; animalId: string; registradoPorId: string; observaciones?: string }> = [];
  for (const e of E.filter((x) => x.proposito !== 'LECHE' || x.madre)) {
    const inicio = e.parto ? e.nace : fecha(2026, 1, 15);
    const base = e.parto ? e.parto.pesoNac : e.peso - 40;
    const meses = Math.max(1, Math.min(10, Math.floor((AHORA.getTime() - inicio.getTime()) / (30 * 86_400_000))));
    for (let m = 0; m <= meses; m++) {
      const f = sumaDias(inicio, m * 30);
      if (f > AHORA || (VENDIDO[e.clave] && f > VENDIDO[e.clave])) break;
      const subida = e.parto ? m * entre(24, 32) : m * entre(3, 7);
      filasPeso.push({ peso: redondea(base + subida, 1), fecha: f, animalId: idDe[e.clave], registradoPorId: duenoDe(e).id, observaciones: m === 0 && e.parto ? 'Peso al nacer' : undefined });
    }
  }
  await prisma.registroPeso.createMany({ data: filasPeso });

  const filasLeche: Array<{ fecha: Date; turno: never; litros: number; animalId: string; registradoPorId: string; observaciones?: string }> = [];
  for (const clave of ['M01', 'M02', 'M03', 'M04', 'M05', 'M07', 'M14']) {
    const jersey = clave === 'M03';
    for (let dia = 21; dia >= 0; dia--) {
      const f = sumaDias(AHORA, -dia);
      const base = jersey ? 9 : clave === 'M14' ? 12 : 17;
      const d = [f.getUTCFullYear(), f.getUTCMonth() + 1, f.getUTCDate()] as const;
      filasLeche.push({ fecha: fecha(...d, 6), turno: 'MANANA' as never, litros: redondea(base + entre(-1.5, 2), 1), animalId: idDe[clave], registradoPorId: maria.id });
      filasLeche.push({ fecha: fecha(...d, 17), turno: 'TARDE' as never, litros: redondea(base * 0.8 + entre(-1.2, 1.5), 1), animalId: idDe[clave], registradoPorId: maria.id });
    }
  }
  await prisma.registroLeche.createMany({ data: filasLeche });
  console.log(`✅ ${filasPeso.length} pesajes y ${filasLeche.length} ordeños`);

  // ── Formularios (cada uno queda sellado en la cadena) ───────────────────
  const form = async (tipo: string, folio: string, estatus: string, usuario: { id: string }, cuando: Date, datos: Record<string, unknown>) => {
    const f = await prisma.formulario.create({ data: { tipo: tipo as never, folio, estatus, usuarioId: usuario.id, createdAt: cuando, updatedAt: cuando, datos: datos as never } });
    await sellar('formulario', f.id, cuando);
    return f;
  };

  // ── Marketplace: todos los estatus ──────────────────────────────────────
  const oferta = (d: { animal: string; vendedor: { id: string }; comprador?: { id: string }; pide: number; ofrece?: number; estatus: string; publica: Date; cierre?: Date; motivo: string; desc: string }) =>
    prisma.ofertaMarketplace.create({
      data: {
        animalId: idDe[d.animal], vendedorId: d.vendedor.id, compradorId: d.comprador?.id ?? null, precioSolicitado: d.pide,
        precioOfertado: d.ofrece ?? null, estatus: d.estatus as never, fechaPublicacion: d.publica, fechaCierre: d.cierre ?? null,
        motivoVenta: d.motivo, descripcion: d.desc,
      },
    });
  let folioVenta = 0;
  const transferir = async (clave: string, nuevoProp: { id: string }, nuevaUpp: { id: string }, cuando: Date, venta: { id: string }, vendedor: { id: string }, comprador: { id: string }, precio: number, autor: { id: string }) => {
    await prisma.animal.update({ where: { id: idDe[clave] }, data: { propietarioId: nuevoProp.id, uppId: nuevaUpp.id } });
    await sellar('venta', venta.id, cuando);
    await sellar('animal', idDe[clave], cuando);
    await form('CONTRATO_COMPRAVENTA', `CV-2026-${String(++folioVenta).padStart(4, '0')}`, 'APROBADO', autor, cuando, {
      ofertaId: venta.id, animalId: idDe[clave], areteAnimal: aretePorClave[clave], vendedorId: vendedor.id, compradorId: comprador.id,
      precioAcordado: precio, fechaContrato: cuando.toISOString(),
    });
  };

  const o1 = await oferta({ animal: 'J14', vendedor: propJuan, comprador: propCarlos, pide: 21500, ofrece: 20800, estatus: 'TRANSFERIDA', publica: fecha(2026, 7, 28), cierre: VENDIDO.J14, motivo: 'Reducción de hato', desc: 'Novillo Hereford de 30 meses, desparasitado y vacunado.' });
  await transferir('J14', propCarlos, upp3, VENDIDO.J14, o1, propJuan, propCarlos, 20800, juan);
  const o2 = await oferta({ animal: 'M13', vendedor: propMaria, comprador: propJuan, pide: 24000, ofrece: 23500, estatus: 'TRANSFERIDA', publica: fecha(2026, 8, 30), cierre: VENDIDO.M13, motivo: 'Cambio de línea genética', desc: 'Vaquilla Holstein de 2 años, primer servicio pendiente.' });
  await transferir('M13', propJuan, upp1, VENDIDO.M13, o2, propMaria, propJuan, 23500, maria);
  const o3 = await oferta({ animal: 'C05', vendedor: propCarlos, comprador: propMaria, pide: 26500, ofrece: 26500, estatus: 'TRANSFERIDA', publica: fecha(2026, 9, 25), cierre: VENDIDO.C05, motivo: 'Exceso de animales de exportación', desc: 'Novillo Brahman con arete de exportación.' });
  await transferir('C05', propMaria, upp2, VENDIDO.C05, o3, propCarlos, propMaria, 26500, carlos);
  const o4 = await oferta({ animal: 'R03', vendedor: propRamon, comprador: propCarlos, pide: 19000, ofrece: 18200, estatus: 'TRANSFERIDA', publica: fecha(2026, 3, 15), cierre: VENDIDO.R03, motivo: 'Liquidez', desc: 'Novillo Beefmaster en buen estado.' });
  await transferir('R03', propCarlos, upp3, VENDIDO.R03, o4, propRamon, propCarlos, 18200, ramonU);

  await oferta({ animal: 'J15', vendedor: propJuan, pide: 22000, estatus: 'PUBLICADO', publica: fecha(2026, 12, 5), motivo: 'Reducción de hato', desc: 'Novillo Angus de 33 meses, listo para engorda final.' });
  await oferta({ animal: 'M14', vendedor: propMaria, pide: 18500, estatus: 'PUBLICADO', publica: fecha(2026, 12, 9), motivo: 'Exceso de reemplazos', desc: 'Vaquilla Jersey de 2 años.' });
  await oferta({ animal: 'C06', vendedor: propCarlos, comprador: propJuan, pide: 27000, ofrece: 25500, estatus: 'CON_OFERTA', publica: fecha(2026, 11, 28), motivo: 'Exportación completa', desc: 'Novillo con arete de exportación.' });
  await oferta({ animal: 'C07', vendedor: propCarlos, comprador: propMaria, pide: 26000, ofrece: 26000, estatus: 'ACEPTADA', publica: fecha(2026, 11, 15), motivo: 'Exportación completa', desc: 'Novillo Beefmaster, pendiente de pago.' });
  await oferta({ animal: 'M07', vendedor: propMaria, comprador: propCarlos, pide: 28500, ofrece: 28000, estatus: 'EN_VERIFICACION', publica: fecha(2026, 11, 20), motivo: 'Baja producción', desc: 'Vaca Simmental en tercera lactancia; MVZ verifica sanidad.' });
  await oferta({ animal: 'C08', vendedor: propCarlos, comprador: propMaria, pide: 27500, ofrece: 21000, estatus: 'RECHAZADA', publica: fecha(2026, 10, 20), cierre: fecha(2026, 10, 27), motivo: 'Exportación', desc: 'La oferta estuvo muy por debajo del precio pedido.' });
  await oferta({ animal: 'R01', vendedor: propRamon, pide: 17500, estatus: 'CANCELADA', publica: fecha(2026, 10, 1), cierre: fecha(2026, 11, 9), motivo: 'Publicación cancelada al suspender la cuenta', desc: 'Cancelada por el administrador.' });
  await oferta({ animal: 'R02', vendedor: propRamon, pide: 17800, estatus: 'CANCELADA', publica: fecha(2026, 10, 3), cierre: fecha(2026, 11, 9), motivo: 'Publicación cancelada al suspender la cuenta', desc: 'Cancelada por el administrador.' });
  console.log('✅ 12 ofertas en los 7 estatus, con 4 transferencias de propiedad y su contrato');

  // ── Formularios de los 7 tipos ──────────────────────────────────────────
  const crias = E.filter((x) => x.madre);
  for (const [i, e] of crias.entries()) {
    const mvz = e.prop === propMaria ? mvzB : mvzA;
    const dueno = e.prop === propMaria ? maria : juan;
    await form('ACTA_NACIMIENTO', `ACT-2026-${String(1001 + i)}`, 'APROBADO', dueno, sumaDias(e.nace, 5), {
      animalId: idDe[e.clave], solicitanteId: dueno.id, mvzUsuarioId: mvz.id, mvzNombre: mvz === mvzA ? MVZ_A.nombre : MVZ_B.nombre,
      testigo: 'Vaquero encargado del corral', observaciones: `Parto ${e.parto!.tipo.toLowerCase()}, ${e.parto!.pesoNac} kg`,
    });
  }
  const solExp = (animal: string) => ({ uppId: upp3.id, animalId: idDe[animal], areteAnimal: aretePorClave[animal], razaAnimal: razaPorClave[animal], sexoAnimal: 'MACHO', propietarioId: propCarlos.id, propositoAnterior: 'ENGORDA' });
  await form('SOLICITUD_ARETES_EXPORTACION', 'SOL-EXP-2026-10001', 'APROBADO', carlos, fecha(2026, 5, 4), solExp('C05'));
  await form('SOLICITUD_ARETES_EXPORTACION', 'SOL-EXP-2026-10002', 'ENVIADO', carlos, fecha(2026, 12, 4), solExp('C10'));
  await form('SOLICITUD_ARETES_EXPORTACION', 'SOL-EXP-2026-10003', 'RECHAZADO', carlos, fecha(2026, 11, 8), { ...solExp('C11'), motivoRechazo: 'Animal reactor a tuberculosis: no puede exportarse' });
  await form('SOLICITUD_TB_BR', 'SOL-TB-2026-2001', 'APROBADO', juan, fecha(2026, 2, 20), { uppId: upp1.id, motivo: 'Campaña anual 2026', animales: ['J01', 'J02', 'J03', 'J04', 'J05'].map((c) => idDe[c]), fechaSolicitada: fecha(2026, 3, 12).toISOString() });
  await form('SOLICITUD_TB_BR', 'SOL-TB-2026-2002', 'ENVIADO', carlos, fecha(2026, 11, 28), { uppId: upp3.id, motivo: 'Contacto con animal reactor', animales: ['C09', 'C10', 'C12'].map((c) => idDe[c]), fechaSolicitada: fecha(2026, 12, 14).toISOString() });
  await form('PROGRAMACION_CAMPO', 'PRG-2026-3001', 'APROBADO', mvzA, fecha(2026, 2, 25), { uppId: upp1.id, municipio: 'Durango', mvzId: mvzA.id, fecha: fecha(2026, 3, 12).toISOString(), animalesEstimados: 12 });
  await form('PROGRAMACION_CAMPO', 'PRG-2026-3002', 'BORRADOR', mvzB, fecha(2026, 12, 10), { uppId: upp2.id, municipio: 'Canatlán', mvzId: mvzB.id, fecha: fecha(2027, 3, 10).toISOString(), animalesEstimados: 14 });
  const guia = (folio: string, origen: typeof upp1, maestro: typeof juan, animales: string[], extra: Record<string, unknown>) => ({
    tipo: 'MOVILIZACION', folio, uppOrigen: origen.nombre, claveUppOrigen: origen.claveUPP, municipioOrigen: origen.municipio,
    curpOrigen: maestro.curp, telefonoOrigen: maestro.telefono, totalAnimales: animales.length, animales: animales.map((c) => idDe[c]), ...extra,
  });
  await form('GUIA_REEMO', 'GR-DGO-2026-1001001', 'APROBADO', juan, fecha(2026, 8, 11), guia('GR-DGO-2026-1001001', upp1, juan, ['J14'], { placas: 'DGO-4521', transportista: 'Transportes Hernández', uppDestino: upp3.nombre, claveUppDestino: upp3.claveUPP, fechaEmision: fecha(2026, 8, 11).toISOString(), vigenciaHasta: fecha(2026, 8, 14).toISOString(), motivoMovilizacion: 'Venta' }));
  await form('GUIA_REEMO', 'GR-DGO-2026-1001002', 'ENVIADO', maria, fecha(2026, 12, 11), guia('GR-DGO-2026-1001002', upp2, maria, ['M07'], { placas: 'DGO-7710', transportista: 'Fletes del Norte', uppDestino: upp3.nombre, claveUppDestino: upp3.claveUPP, fechaEmision: fecha(2026, 12, 11).toISOString(), vigenciaHasta: fecha(2026, 12, 14).toISOString(), motivoMovilizacion: 'Venta' }));
  await form('GUIA_REEMO', 'GR-DGO-2026-1001003', 'BORRADOR', carlos, fecha(2026, 12, 12), guia('GR-DGO-2026-1001003', upp3, carlos, ['C06', 'C07', 'C08', 'C09'], { placas: '', transportista: '', motivoMovilizacion: 'Exportación' }));
  await form('CERTIFICADO_ZOOSANITARIO', 'CZ-DGO-2026-4001', 'APROBADO', mvzA, fecha(2026, 10, 2), { animalIds: ['C06', 'C07', 'C08', 'C09'].map((c) => idDe[c]), uppOrigen: upp3.claveUPP, destino: 'Frontera Norte (exportación)', vigenciaHasta: fecha(2026, 10, 30).toISOString(), mvzUsuarioId: mvzA.id });
  await form('CERTIFICADO_ZOOSANITARIO', 'CZ-DGO-2026-4002', 'RECHAZADO', mvzA, fecha(2026, 11, 10), { animalIds: [idDe['C11']], uppOrigen: upp3.claveUPP, destino: 'Frontera Norte (exportación)', vigenciaHasta: fecha(2026, 11, 30).toISOString(), mvzUsuarioId: mvzA.id, motivoRechazo: 'Animal en cuarentena por reactor TB' });
  await form('ACTA_NACIMIENTO', 'ACT-2026-1099', 'ENVIADO', juan, fecha(2026, 12, 6), { animalId: idDe['J12'], solicitanteId: juan.id, mvzUsuarioId: mvzA.id, mvzNombre: MVZ_A.nombre, testigo: 'Capataz del rancho', observaciones: 'Pendiente de revisión del administrador' });
  console.log('✅ formularios de los 7 tipos (borrador, enviado, aprobado y rechazado)');

  // ── IoT: nodos, lecturas y alertas ──────────────────────────────────────
  const NODOS = [
    { nodoId: 'ESP32-001', nombre: 'Collar prueba ESP32-001', tipo: 'ESP32', ubicacion: 'Banco de pruebas', lat: 24.02, lon: -104.67 },
    { nodoId: 'ESP32-002', nombre: 'Collar prueba ESP32-002', tipo: 'ESP32', ubicacion: 'Banco de pruebas', lat: 24.02, lon: -104.67 },
    { nodoId: 'LORA-001', nombre: 'Baliza Rancho El Mezquite', tipo: 'LORA', ubicacion: 'Corral principal, Durango', lat: 24.0205, lon: -104.6702 },
    { nodoId: 'LORA-002', nombre: 'Baliza Rancho Las Flores', tipo: 'LORA', ubicacion: 'Establo, Canatlán', lat: 24.5203, lon: -104.7801 },
    { nodoId: 'LORA-003', nombre: 'Baliza Rancho Santa Rita', tipo: 'LORA', ubicacion: 'Corral de engorda, Nombre de Dios', lat: 23.8402, lon: -104.2398 },
  ];
  for (const n of NODOS) {
    await prisma.nodoIoT.create({ data: { nodoId: n.nodoId, nombre: n.nombre, tipo: n.tipo, ubicacion: n.ubicacion, latitud: n.lat, longitud: n.lon, bateria: entero(62, 98), ultimaConexion: AHORA } });
  }
  const collares = E.filter((e) => e.collar);
  const baseUpp = (e: Esp) => (e.upp === upp1 ? { lat: 24.0205, lon: -104.6702, nodo: 'LORA-001' } : e.upp === upp2 ? { lat: 24.5203, lon: -104.7801, nodo: 'LORA-002' } : { lat: 23.8402, lon: -104.2398, nodo: 'LORA-003' });
  const ACTIVIDADES = ['RUMIANDO', 'COMIENDO', 'CAMINANDO', 'DESCANSO'] as const;
  const lecturas: Array<Record<string, unknown>> = [];
  for (const e of collares) {
    const b = baseUpp(e);
    for (let paso = 0; paso < 56; paso++) { // 14 dias, una lectura cada 6 h
      const cuando = sumaDias(AHORA, -14 + paso * 0.25);
      const fiebre = e.clave === 'C01' && paso > 50;
      const bateria = e.clave === 'J05' ? 40 - paso * 0.5 : 96 - paso * 0.5 - (e.collar ?? 0);
      lecturas.push({
        nodoId: b.nodo, animalId: idDe[e.clave], timestamp: cuando,
        latitud: redondea(b.lat + entre(-0.0012, 0.0012), 6), longitud: redondea(b.lon + entre(-0.0012, 0.0012), 6),
        temperatura: redondea(fiebre ? entre(40.1, 40.9) : entre(38.1, 39.1), 1), rssi: entero(-112, -78),
        bateria: redondea(Math.max(8, bateria), 1), ritmoCardiaco: entero(fiebre ? 88 : 52, fiebre ? 104 : 74),
        estres: entero(fiebre ? 70 : 8, fiebre ? 92 : 38), saturacionO2: redondea(entre(94.5, 99), 1), actividad: elegir(ACTIVIDADES),
      });
    }
  }
  await prisma.lecturaIoT.createMany({ data: lecturas as never });
  const alertas = [
    { tipo: 'TEMPERATURA_ALTA', mensaje: `Fiebre en ${aretePorClave['C01']}: 40.6 °C sostenidos por 12 h`, severidad: 'CRITICA', animalId: idDe['C01'], nodoId: 'LORA-003', valor: 40.6, umbral: 39.5, leida: false, timestamp: sumaDias(AHORA, -0.4) },
    { tipo: 'estres', mensaje: `Estrés elevado en ${aretePorClave['C01']}`, severidad: 'ALTA', animalId: idDe['C01'], nodoId: 'LORA-003', valor: 86, umbral: 60, leida: false, timestamp: sumaDias(AHORA, -0.3) },
    { tipo: 'CUARENTENA_UPP', mensaje: `Animal ${aretePorClave['C11']} en cuarentena: se revisan los contactos de las últimas 24 h`, severidad: 'ALTA', animalId: idDe['C11'], nodoId: 'LORA-003', leida: false, timestamp: fecha(2026, 11, 6, 10) },
    { tipo: 'FUERA_GEOCERCA', mensaje: `${aretePorClave['M06']} salió de la geocerca del Rancho Las Flores`, severidad: 'ALTA', animalId: idDe['M06'], nodoId: 'LORA-002', valor: 410, umbral: 300, leida: false, timestamp: sumaDias(AHORA, -1.2) },
    { tipo: 'BATERIA_BAJA', mensaje: `Collar de ${aretePorClave['J05']} con batería al 12 %`, severidad: 'MEDIA', animalId: idDe['J05'], nodoId: 'LORA-001', valor: 12, umbral: 15, leida: false, timestamp: sumaDias(AHORA, -2) },
    { tipo: 'TEMPERATURA_ALTA', mensaje: `Temperatura de ${aretePorClave['J02']}: 39.8 °C`, severidad: 'ALTA', animalId: idDe['J02'], nodoId: 'LORA-001', valor: 39.8, umbral: 39.5, leida: true, timestamp: sumaDias(AHORA, -6) },
    { tipo: 'estres', mensaje: `Estrés alto en ${aretePorClave['M02']} durante el ordeño`, severidad: 'MEDIA', animalId: idDe['M02'], nodoId: 'LORA-002', valor: 64, umbral: 60, leida: true, timestamp: sumaDias(AHORA, -9) },
  ];
  await prisma.alertaIoT.createMany({ data: alertas as never });
  console.log(`✅ ${NODOS.length} nodos, ${lecturas.length} lecturas y ${alertas.length} alertas IoT`);

  // ── La cadena, en orden cronologico y firmada ───────────────────────────
  const n = await escribirCadena();
  const r = await cadena.verificarCadena();

  console.log('\n📊 Resumen', {
    usuarios: await prisma.usuario.count(), propietarios: await prisma.propietario.count(), upps: await prisma.uPP.count(),
    animales: await prisma.animal.count(), eventos: await prisma.eventoSanitario.count(), reproductivos: await prisma.registroReproductivo.count(),
    ofertas: await prisma.ofertaMarketplace.count(), formularios: await prisma.formulario.count(),
    pesos: await prisma.registroPeso.count(), ordenos: await prisma.registroLeche.count(),
    lecturas: await prisma.lecturaIoT.count(), alertas: await prisma.alertaIoT.count(),
  });
  console.log(`⛓️  Cadena: ${n} bloques escritos · íntegra=${r.integra} · segmentos=${r.segmentos} · firmados=${r.bloquesFirmados} · sin firma=${r.bloquesSinFirmaLegado}`);
  if (!r.integra || r.bloquesFirmados !== n || r.segmentos !== 1) {
    console.error('❌ La cadena resultante no es íntegra, tiene más de un segmento o bloques sin firma:', JSON.stringify(r.bloquesCorruptos.slice(0, 5)));
    process.exit(1);
  }

  console.log(`
🔑 Cuentas de prueba (datos simulados)
   superadmin@siggan.mx / super123     SUPER_ADMIN (primario)
   admin@siggan.mx / admin123          ADMIN
   mvz@siggan.mx / mvz123              MVZ
   mvz2@siggan.mx / mvz2123            MVZ (segunda)
   juan@email.com / prod123            PRODUCTOR · Rancho El Mezquite
   maria@email.com / prod123           PRODUCTOR · Rancho Las Flores (lechería)
   carlos@email.com / prod123          PRODUCTOR · Rancho Santa Rita (exportación)
   pendiente@email.com / pend123       PRODUCTOR pendiente de aprobación
   mvzpendiente@siggan.mx / pend123    MVZ pendiente de aprobación
   suspendido@email.com / susp123      suspendida temporalmente (no entra)
   bloqueado@email.com / bloq123       suspendido definitivamente (no entra)
   siniiga.durango@example.com / siniiga123 · union.durango@example.com / union123
   union.regional@example.com / union123 · juez.durango@example.com / juez123 · juez.canatlan@example.com / juez123`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
