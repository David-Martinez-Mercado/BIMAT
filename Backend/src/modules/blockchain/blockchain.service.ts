/**
 * SIGGAN — Servicio de Blockchain Simulada (port de Backend/src/services/blockchain.service.ts)
 *
 * Port casi 1:1 — el archivo original no tenía dependencias de Express, solo de
 * `crypto` y del cliente Prisma a nivel de módulo. Único cambio real: `prisma` pasa
 * de import directo a inyección de PrismaService. La lógica criptográfica
 * (SHA-256 + función polinomial + hash final salteado, encadenado vía hashAnterior)
 * se preserva byte a byte para que los hashes ya almacenados sigan siendo verificables.
 */

import crypto from 'crypto';
import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

const SALT = process.env.BLOCKCHAIN_SALT ?? (() => {
  if (process.env.NODE_ENV !== 'test') {
    console.warn('[blockchain] ADVERTENCIA: BLOCKCHAIN_SALT no configurada. Usando valor por defecto inseguro.');
  }
  return 'SIGGAN_INTEGRITY_SALT_2026';
})();
const N = 1_000_000_007n;
const GENESIS_HASH = '0'.repeat(64);
const ADVISORY_LOCK_ID = 7777n;

export type TipoRegistro =
  | 'animal' | 'evento' | 'certificado' | 'venta' | 'usuario'
  | 'propietario' | 'upp' | 'formulario' | 'historial_arete' | 'documento';

export interface ResultadoVerificacion {
  valido: boolean;
  tipoAlerta: 'VERIFICADO' | 'MANIPULACION' | 'FRAUDE' | 'SIN_REGISTRO';
  hashEsperado: string;
  hashAlmacenado: string | null;
  mensaje: string;
}

export interface ResultadoCadena {
  integra: boolean;
  totalBloques: number;
  bloquesCorruptos: Array<{ indice: number; id: string; tipo: string; referenciaId: string }>;
}

function generarPrimos(limit: number): number[] {
  const comp = new Uint8Array(limit + 1);
  const primos: number[] = [];
  for (let i = 2; i <= limit; i++) {
    if (!comp[i]) {
      primos.push(i);
      for (let j = i * i; j <= limit; j += i) comp[j] = 1;
    }
  }
  return primos;
}

const PRIMOS = generarPrimos(10_000);

function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  if (mod === 1n) return 0n;
  let result = 1n;
  base = base % mod;
  while (exp > 0n) {
    if (exp & 1n) result = (result * base) % mod;
    exp >>= 1n;
    base = (base * base) % mod;
  }
  return result;
}

function serializar(data: Record<string, unknown>): string {
  const ordenado = Object.keys(data).sort().reduce<Record<string, unknown>>((acc, k) => { acc[k] = data[k]; return acc; }, {});
  return JSON.stringify(ordenado);
}

export function generarHash(data: string): string {
  return crypto.createHash('sha256').update(data, 'utf8').digest('hex');
}

export function funcionMatematica(data: string): string {
  let acc = 0n;
  for (let i = 0; i < data.length; i++) {
    const ascii = BigInt(data.charCodeAt(i));
    const primo = BigInt(PRIMOS[i % PRIMOS.length]);
    const expo = BigInt(i + 1);
    acc = (acc + ascii * modPow(primo, expo, N)) % N;
  }
  return acc.toString();
}

export function generarHashFinal(data: string, timestamp: string): string {
  const sha = generarHash(data);
  const fmat = funcionMatematica(data);
  return generarHash(sha + fmat + SALT + timestamp);
}

@Injectable()
export class BlockchainService {
  constructor(private readonly prisma: PrismaService) {}

  async registrarEnBlockchainSimulada(
    tipo: TipoRegistro,
    referenciaId: string,
    datos: Record<string, unknown>,
  ): Promise<{ blockId: string; hashActual: string; hashFinal: string }> {
    const ts = new Date().toISOString();
    const payload = serializar(datos);
    const hashDatos = generarHash(payload);
    const fmat = funcionMatematica(payload);
    const hashFinal = generarHashFinal(payload, ts);

    const bloque = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${ADVISORY_LOCK_ID})`;

      const ultimo = await tx.blockchainSimulada.findFirst({ orderBy: { timestamp: 'desc' }, select: { hashActual: true } });
      const hashAnterior = ultimo?.hashActual ?? GENESIS_HASH;
      const hashActual = generarHash(hashAnterior + tipo + referenciaId + hashFinal + ts);

      return tx.blockchainSimulada.create({
        data: { hashActual, hashAnterior, tipoRegistro: tipo, referenciaId, hashDatos, funcionMatem: fmat, hashFinal, timestamp: new Date(ts) },
      });
    });

    return { blockId: bloque.id, hashActual: bloque.hashActual, hashFinal: bloque.hashFinal };
  }

  async verificarIntegridad(tipo: TipoRegistro, referenciaId: string, datosActuales: Record<string, unknown>): Promise<ResultadoVerificacion> {
    const bloque = await this.prisma.blockchainSimulada.findFirst({ where: { tipoRegistro: tipo, referenciaId }, orderBy: { timestamp: 'desc' } });

    if (!bloque) {
      return { valido: false, tipoAlerta: 'SIN_REGISTRO', hashEsperado: '', hashAlmacenado: null, mensaje: `No existe registro en la cadena para ${tipo}:${referenciaId}` };
    }

    const payload = serializar(datosActuales);
    const tsAlmacenado = bloque.timestamp.toISOString();
    const hashRecalc = generarHashFinal(payload, tsAlmacenado);
    const valido = hashRecalc === bloque.hashFinal;

    const resultado: ResultadoVerificacion = {
      valido,
      tipoAlerta: valido ? 'VERIFICADO' : 'MANIPULACION',
      hashEsperado: hashRecalc,
      hashAlmacenado: bloque.hashFinal,
      mensaje: valido ? `Integridad confirmada para ${tipo}:${referenciaId}` : `⚠️ ALERTA: datos manipulados en ${tipo}:${referenciaId}`,
    };

    await this.prisma.logIntegridad.create({
      data: { tipoAlerta: resultado.tipoAlerta, tipoRegistro: tipo, referenciaId, detalles: resultado.mensaje },
    });

    return resultado;
  }

  async verificarCadena(): Promise<ResultadoCadena> {
    const bloques = await this.prisma.blockchainSimulada.findMany({ orderBy: { timestamp: 'asc' } });
    const corruptos: ResultadoCadena['bloquesCorruptos'] = [];
    const yaAgregados = new Set<string>();

    const agregarCorrupto = (i: number, b: (typeof bloques)[0]) => {
      if (!yaAgregados.has(b.id)) {
        yaAgregados.add(b.id);
        corruptos.push({ indice: i, id: b.id, tipo: b.tipoRegistro, referenciaId: b.referenciaId });
      }
    };

    for (let i = 0; i < bloques.length; i++) {
      const b = bloques[i];
      const ts = b.timestamp.toISOString();

      const hashEsperado = generarHash(b.hashAnterior + b.tipoRegistro + b.referenciaId + b.hashFinal + ts);
      if (hashEsperado !== b.hashActual) agregarCorrupto(i, b);

      if (i > 0 && b.hashAnterior !== bloques[i - 1].hashActual) agregarCorrupto(i, b);

      const hashFinalRecalc = generarHash(b.hashDatos + b.funcionMatem + SALT + ts);
      if (hashFinalRecalc !== b.hashFinal) agregarCorrupto(i, b);
    }

    if (corruptos.length > 0) {
      await this.prisma.logIntegridad.create({
        data: { tipoAlerta: 'CADENA_INVALIDA', tipoRegistro: 'sistema', referenciaId: 'cadena_completa', detalles: `Bloques corruptos: ${corruptos.map((c) => c.id).join(', ')}` },
      });
    }

    return { integra: corruptos.length === 0, totalBloques: bloques.length, bloquesCorruptos: corruptos };
  }

  async obtenerDatosCanonicos(tipo: TipoRegistro, id: string): Promise<Record<string, unknown> | null> {
    switch (tipo) {
      case 'animal': {
        const r = await this.prisma.animal.findUnique({ where: { id } });
        if (!r) return null;
        return {
          id: r.id, areteNacional: r.areteNacional, nombre: r.nombre, raza: r.raza, sexo: r.sexo,
          fechaNacimiento: r.fechaNacimiento?.toISOString(), estatusSanitario: r.estatusSanitario,
          propietarioId: r.propietarioId, uppId: r.uppId, irisHash: r.irisHash,
          proposito: r.proposito, madreId: r.madreId, color: r.color, peso: r.peso,
        };
      }
      case 'evento': {
        const r = await this.prisma.eventoSanitario.findUnique({ where: { id } });
        if (!r) return null;
        return {
          id: r.id, tipo: r.tipo, fecha: r.fecha?.toISOString(), resultado: r.resultado,
          mvzResponsable: r.mvzResponsable, cedulaMvz: r.cedulaMvz, rnmvz: r.rnmvz, animalId: r.animalId,
          descripcion: r.descripcion, lote: r.lote, proximaFecha: r.proximaFecha?.toISOString(),
        };
      }
      case 'usuario': {
        const r = await this.prisma.usuario.findUnique({ where: { id } });
        if (!r) return null;
        return { id: r.id, email: r.email, nombre: r.nombre, apellidos: r.apellidos, rol: r.rol, estatus: r.estatus };
      }
      case 'propietario': {
        const r = await this.prisma.propietario.findUnique({ where: { id } });
        if (!r) return null;
        return { id: r.id, nombre: r.nombre, apellidos: r.apellidos, curp: r.curp, rfc: r.rfc, email: r.email, municipio: r.municipio, telefono: r.telefono };
      }
      case 'upp': {
        const r = await this.prisma.uPP.findUnique({ where: { id } });
        if (!r) return null;
        return { id: r.id, claveUPP: r.claveUPP, nombre: r.nombre, estatusSanitario: r.estatusSanitario, propietarioId: r.propietarioId, activa: r.activa, tipoExplotacion: r.tipoExplotacion, municipio: r.municipio };
      }
      case 'formulario': {
        const r = await this.prisma.formulario.findUnique({ where: { id } });
        if (!r) return null;
        return { id: r.id, tipo: r.tipo, folio: r.folio, datos: r.datos as Prisma.InputJsonValue, estatus: r.estatus, usuarioId: r.usuarioId };
      }
      case 'historial_arete': {
        const r = await this.prisma.historialArete.findUnique({ where: { id } });
        if (!r) return null;
        return { id: r.id, tipoArete: r.tipoArete, numeroArete: r.numeroArete, accion: r.accion, motivo: r.motivo, animalId: r.animalId, fecha: r.fecha?.toISOString() };
      }
      case 'documento': {
        const r = await this.prisma.documentoUsuario.findUnique({ where: { id } });
        if (!r) return null;
        return { id: r.id, tipo: r.tipo, nombreArchivo: r.nombreArchivo, rutaArchivo: r.rutaArchivo, usuarioId: r.usuarioId };
      }
      case 'venta': {
        const r = await this.prisma.ofertaMarketplace.findUnique({ where: { id } });
        if (!r) return null;
        return { id: r.id, precioSolicitado: r.precioSolicitado, precioOfertado: r.precioOfertado, estatus: r.estatus, animalId: r.animalId, vendedorId: r.vendedorId, compradorId: r.compradorId, fechaCierre: r.fechaCierre?.toISOString() };
      }
      default:
        return null;
    }
  }

  async registrarPorId(tipo: TipoRegistro, id: string) {
    const datos = await this.obtenerDatosCanonicos(tipo, id);
    if (!datos) return null;
    return this.registrarEnBlockchainSimulada(tipo, id, datos);
  }

  async verificarPorId(tipo: TipoRegistro, id: string): Promise<ResultadoVerificacion> {
    const datos = await this.obtenerDatosCanonicos(tipo, id);
    if (!datos) {
      return { valido: false, tipoAlerta: 'SIN_REGISTRO', hashEsperado: '', hashAlmacenado: null, mensaje: `Registro ${tipo}:${id} no encontrado en la BD` };
    }
    return this.verificarIntegridad(tipo, id, datos);
  }
}
