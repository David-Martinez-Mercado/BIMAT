/**
 * SIGGAN — Servicio de Blockchain Simulada (port de Backend/src/services/blockchain.service.ts)
 *
 * Port casi 1:1 — el archivo original no tenía dependencias de Express, solo de
 * `crypto` y del cliente Prisma a nivel de módulo. Único cambio real: `prisma` pasa
 * de import directo a inyección de PrismaService. La lógica criptográfica
 * (SHA-256 + función polinomial + hash final salteado, encadenado vía hashAnterior)
 * se preserva byte a byte para que los hashes ya almacenados sigan siendo verificables.
 */

import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
// El algoritmo vive en UN solo archivo, compartido con el arbol heredado de Express.
// Ver la cabecera de blockchain-core.ts: dos copias de una formula de hash sobre la
// misma tabla es una bomba de tiempo, no una duplicacion cosmetica.
import {
  TipoRegistro,
  generarHash, funcionMatematica, generarHashFinal, hashDeBloque,
  hashFinalDesdeAlmacenado, serializar,
} from '../../blockchain-core';
import { anexarBloque } from '../../blockchain-append';
import { cargarPolitica, verificarFirmaBloque } from '../../pqc/chain-signer';

export { generarHash, funcionMatematica, generarHashFinal };
export type { TipoRegistro };

export interface ResultadoVerificacion {
  valido: boolean;
  tipoAlerta: 'VERIFICADO' | 'MANIPULACION' | 'FRAUDE' | 'SIN_REGISTRO';
  hashEsperado: string;
  hashAlmacenado: string | null;
  mensaje: string;
}

// Por que un bloque se reporta como roto. Antes todo era "corrupto" a secas y las
// causas se confundian: un hash que no cuadra es manipulacion del contenido; un padre
// que no existe en la tabla es un bloque BORRADO; un hueco en el contador es la prueba
// independiente de ese borrado. Distinguirlas cambia por completo que hay que hacer.
export type MotivoRuptura =
  | 'HASH_ALTERADO'        // el propio hashActual no se recalcula igual
  | 'HASH_FINAL_ALTERADO'  // hashDatos/funcionMatem no producen el hashFinal guardado
  | 'PADRE_AUSENTE'        // hashAnterior no corresponde a ningun bloque de la tabla
  | 'ORDEN_INCONSISTENTE'  // el padre existe, pero no es el bloque anterior
  | 'HUECO_DE_INDICE'      // faltan indices entre este bloque y el anterior
  | 'FIRMA_INVALIDA'       // la firma ML-DSA no corresponde al bloque (o su llave esta revocada)
  | 'FIRMA_AUSENTE';       // bloque sin firma donde la politica la exige: alguien la quito

export interface BloqueRoto {
  indice: number;
  indiceCadena: string;
  id: string;
  tipo: string;
  referenciaId: string;
  motivos: MotivoRuptura[];
}

export interface ResultadoCadena {
  integra: boolean;
  totalBloques: number;
  // Una cadena sana tiene un segmento. Mas de uno significa que en algun punto se
  // perdio el enlace, y el numero dice cuantas veces.
  segmentos: number;
  bloquesCorruptos: BloqueRoto[];
  // Cuantos bloques llevan una firma valida, y cuantos son anteriores a la politica de
  // firmas (informativo: no cuentan como corruptos).
  bloquesFirmados: number;
  bloquesSinFirmaLegado: number;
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

    // Lock, enlace con el bloque anterior, indice y firma ML-DSA: todo en anexarBloque,
    // el unico camino de escritura de la cadena (lo comparte el servicio Express heredado).
    const bloque = await this.prisma.$transaction((tx) =>
      anexarBloque(tx, { tipo, referenciaId, hashDatos, funcionMatem: fmat, hashFinal, ts }),
    );

    return { blockId: bloque.id, hashActual: bloque.hashActual, hashFinal: bloque.hashFinal };
  }

  async verificarIntegridad(tipo: TipoRegistro, referenciaId: string, datosActuales: Record<string, unknown>): Promise<ResultadoVerificacion> {
    const bloque = await this.prisma.blockchainSimulada.findFirst({ where: { tipoRegistro: tipo, referenciaId }, orderBy: { indice: 'desc' } });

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

    // Solo se registra la anomalia. Antes se escribia una fila por cada consulta,
    // incluidas las exitosas: cualquier usuario con sesion podia llenar la tabla de
    // auditoria de ruido y ahogar las alertas que importan.
    if (!valido) {
      await this.prisma.logIntegridad.create({
        data: { tipoAlerta: resultado.tipoAlerta, tipoRegistro: tipo, referenciaId, detalles: resultado.mensaje },
      });
    }

    return resultado;
  }

  async verificarCadena(): Promise<ResultadoCadena> {
    // Mismo criterio que registrarEnBlockchainSimulada: `indice`, nunca `timestamp`.
    const bloques = await this.prisma.blockchainSimulada.findMany({ orderBy: { indice: 'asc' } });
    const corruptos: BloqueRoto[] = [];
    const porId = new Map<string, BloqueRoto>();
    const hashesConocidos = new Set(bloques.map((b) => b.hashActual));

    const marcar = (i: number, b: (typeof bloques)[0], motivo: MotivoRuptura) => {
      let roto = porId.get(b.id);
      if (!roto) {
        roto = { indice: i, indiceCadena: b.indice.toString(), id: b.id, tipo: b.tipoRegistro, referenciaId: b.referenciaId, motivos: [] };
        porId.set(b.id, roto);
        corruptos.push(roto);
      }
      if (!roto.motivos.includes(motivo)) roto.motivos.push(motivo);
    };

    let segmentos = bloques.length > 0 ? 1 : 0;

    // Desde que indice la firma es obligatoria: la politica versionada con el codigo
    // (no la base, que es justo lo que un atacante puede escribir) o, a falta de ella,
    // el primer bloque firmado. Los anteriores son "legado" informativo.
    const politica = cargarPolitica();
    const primerFirmado = bloques.find((b) => b.firma);
    const exigirDesde = politica.firmasObligatoriasDesde ?? (primerFirmado ? primerFirmado.indice : null);
    let firmados = 0;
    let sinFirmaLegado = 0;

    for (let i = 0; i < bloques.length; i++) {
      const b = bloques[i];
      const ts = b.timestamp.toISOString();

      const hashEsperado = hashDeBloque(b.hashAnterior, b.tipoRegistro, b.referenciaId, b.hashFinal, ts);
      if (hashEsperado !== b.hashActual) marcar(i, b, 'HASH_ALTERADO');

      const hashFinalRecalc = hashFinalDesdeAlmacenado(b.hashDatos, b.funcionMatem, ts);
      if (hashFinalRecalc !== b.hashFinal) marcar(i, b, 'HASH_FINAL_ALTERADO');

      const firma = verificarFirmaBloque(b, politica);
      if (firma.estado === 'VALIDA') {
        firmados += 1;
      } else if (firma.estado === 'INVALIDA') {
        marcar(i, b, 'FIRMA_INVALIDA');
      } else if (exigirDesde !== null && b.indice >= exigirDesde) {
        marcar(i, b, 'FIRMA_AUSENTE');
      } else {
        sinFirmaLegado += 1;
      }

      if (i > 0) {
        const previo = bloques[i - 1];
        if (b.hashAnterior !== previo.hashActual) {
          // El padre existe en otro sitio de la tabla -> el orden esta mal.
          // El padre no existe en ninguna parte -> ese bloque fue borrado.
          marcar(i, b, hashesConocidos.has(b.hashAnterior) ? 'ORDEN_INCONSISTENTE' : 'PADRE_AUSENTE');
          segmentos += 1;
        }
        // Un hueco en el contador es evidencia independiente de un borrado: sobrevive
        // aunque quien borre reescriba los enlaces de los bloques vecinos.
        if (b.indice - previo.indice > 1n) marcar(i, b, 'HUECO_DE_INDICE');
      }
    }

    if (corruptos.length > 0) {
      // La misma cadena rota verificada cinco veces son cinco alertas identicas, y el
      // historial deja de leerse. Se registra solo cuando el conjunto de bloques
      // afectados cambia respecto de la ultima alerta abierta.
      const detalles = `Cadena en ${segmentos} segmentos. ${corruptos.map((c) => `${c.id} (${c.motivos.join('+')})`).join('; ')}`;
      const ultima = await this.prisma.logIntegridad.findFirst({
        where: { tipoAlerta: 'CADENA_INVALIDA', revisadaEn: null },
        orderBy: { timestamp: 'desc' },
        select: { detalles: true },
      });
      if (ultima?.detalles !== detalles) {
        await this.prisma.logIntegridad.create({
          data: { tipoAlerta: 'CADENA_INVALIDA', tipoRegistro: 'sistema', referenciaId: 'cadena_completa', detalles },
        });
      }
    }

    return {
      integra: corruptos.length === 0, totalBloques: bloques.length, segmentos, bloquesCorruptos: corruptos,
      bloquesFirmados: firmados, bloquesSinFirmaLegado: sinFirmaLegado,
    };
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
