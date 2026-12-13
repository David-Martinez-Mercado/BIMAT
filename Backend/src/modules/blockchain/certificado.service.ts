/**
 * Port de Backend/src/services/certificado.service.ts — sin cambios de lógica,
 * solo BlockchainService inyectado en vez de importar funciones sueltas.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { BlockchainService, generarHash, funcionMatematica, generarHashFinal } from './blockchain.service';

const DIR_CERTIFICADOS = path.join(process.cwd(), 'uploads/certificados');
if (!fs.existsSync(DIR_CERTIFICADOS)) fs.mkdirSync(DIR_CERTIFICADOS, { recursive: true });

export interface CertificadoSanitario {
  version: string;
  folio: string;
  tipo: 'CERTIFICADO_ZOOSANITARIO';
  emitidoEn: string;
  animal: { id: string; areteNacional: string; nombre: string | null; raza: string; sexo: string; fechaNacimiento: string; propietario: string; upp: string };
  evento: { id: string; tipo: string; fecha: string; resultado: string | null; observaciones: string | null; lote: string | null; proximaFecha: string | null };
  mvz: { nombre: string | null; cedulaProfesional: string | null; rnmvz: string | null; vigencia: string | null };
  integridad: { hashDatos: string; funcionMatematica: string; hashFinal: string; blockchainId: string; hashBloque: string; timestamp: string };
}

export interface ResultadoVerificacionCert {
  valido: boolean;
  folio: string;
  mensaje: string;
  detalles: { hashRecalculado: string; hashCertificado: string; coinciden: boolean; blockchainValido: boolean };
}

function generarFolio(): string {
  const fecha = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CERT-${fecha}-${rand}`;
}

function serializarCertificado(cert: Omit<CertificadoSanitario, 'integridad'>): string {
  return JSON.stringify({ version: cert.version, folio: cert.folio, tipo: cert.tipo, emitidoEn: cert.emitidoEn, animal: cert.animal, evento: cert.evento, mvz: cert.mvz });
}

@Injectable()
export class CertificadoService {
  constructor(private readonly prisma: PrismaService, private readonly blockchain: BlockchainService) {}

  async generarCertificadoSanitario(animalId: string, eventoId?: string): Promise<{ certificado: CertificadoSanitario; rutaArchivo: string }> {
    const animal = await this.prisma.animal.findUnique({ where: { id: animalId }, include: { propietario: true, upp: true } });
    if (!animal) throw new NotFoundException(`Animal ${animalId} no encontrado`);

    const evento = eventoId
      ? await this.prisma.eventoSanitario.findUnique({ where: { id: eventoId } })
      : await this.prisma.eventoSanitario.findFirst({ where: { animalId }, orderBy: { fecha: 'desc' } });
    if (!evento) throw new NotFoundException(`No se encontró evento sanitario para el animal ${animalId}`);

    const ts = new Date().toISOString();
    const folio = generarFolio();

    const cuerpo: Omit<CertificadoSanitario, 'integridad'> = {
      version: '1.0', folio, tipo: 'CERTIFICADO_ZOOSANITARIO', emitidoEn: ts,
      animal: {
        id: animal.id, areteNacional: animal.areteNacional, nombre: animal.nombre, raza: animal.raza, sexo: animal.sexo,
        fechaNacimiento: animal.fechaNacimiento.toISOString(),
        propietario: `${animal.propietario.nombre} ${animal.propietario.apellidos}`,
        upp: `${animal.upp.claveUPP} - ${animal.upp.nombre}`,
      },
      evento: {
        id: evento.id, tipo: evento.tipo, fecha: evento.fecha.toISOString(), resultado: evento.resultado,
        observaciones: evento.observaciones, lote: evento.lote, proximaFecha: evento.proximaFecha?.toISOString() ?? null,
      },
      mvz: { nombre: evento.mvzResponsable, cedulaProfesional: evento.cedulaMvz, rnmvz: evento.rnmvz, vigencia: evento.vigenciaMvz },
    };

    const payload = serializarCertificado(cuerpo);
    const hashDatos = generarHash(payload);
    const fmat = funcionMatematica(payload);
    const hashFinal = generarHashFinal(payload, ts);

    const { blockId, hashActual } = await this.blockchain.registrarEnBlockchainSimulada('certificado', folio, { folio, animalId, eventoId: evento.id, hashFinal, emitidoEn: ts });

    const certificado: CertificadoSanitario = { ...cuerpo, integridad: { hashDatos, funcionMatematica: fmat, hashFinal, blockchainId: blockId, hashBloque: hashActual, timestamp: ts } };

    const nombreArchivo = `${folio}.json`;
    const rutaArchivo = path.join(DIR_CERTIFICADOS, nombreArchivo);
    fs.writeFileSync(rutaArchivo, JSON.stringify(certificado, null, 2), 'utf8');

    await this.prisma.formulario.updateMany({
      where: { datos: { path: ['animalId'], equals: animalId }, tipo: 'CERTIFICADO_ZOOSANITARIO' },
      data: { hashBlockchain: hashFinal, pdfUrl: rutaArchivo },
    }).catch(() => undefined);

    return { certificado, rutaArchivo };
  }

  async verificarCertificado(certificado: CertificadoSanitario): Promise<ResultadoVerificacionCert> {
    const { integridad, ...cuerpo } = certificado;

    const payload = serializarCertificado(cuerpo);
    const hashRecalc = generarHashFinal(payload, integridad.timestamp);
    const datosCoinciden = hashRecalc === integridad.hashFinal;

    const resultBC = await this.blockchain.verificarIntegridad('certificado', cuerpo.folio, {
      folio: cuerpo.folio, animalId: cuerpo.animal.id, eventoId: cuerpo.evento.id, hashFinal: integridad.hashFinal, emitidoEn: cuerpo.emitidoEn,
    });

    const valido = datosCoinciden && resultBC.valido;

    return {
      valido, folio: cuerpo.folio,
      mensaje: valido ? `Certificado ${cuerpo.folio} auténtico e íntegro` : datosCoinciden ? '⚠️ Datos del certificado OK pero bloque en cadena inválido' : `⚠️ FRAUDE: datos del certificado ${cuerpo.folio} han sido alterados`,
      detalles: { hashRecalculado: hashRecalc, hashCertificado: integridad.hashFinal, coinciden: datosCoinciden, blockchainValido: resultBC.valido },
    };
  }

  async verificarCertificadoDesdeArchivo(nombreArchivo: string): Promise<ResultadoVerificacionCert> {
    const ruta = path.join(DIR_CERTIFICADOS, nombreArchivo);
    if (!fs.existsSync(ruta)) throw new NotFoundException(`Archivo no encontrado: ${nombreArchivo}`);
    const certificado: CertificadoSanitario = JSON.parse(fs.readFileSync(ruta, 'utf8'));
    return this.verificarCertificado(certificado);
  }
}
