import { BadRequestException, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import QRCode from 'qrcode';
import { PrismaService } from '../../prisma/prisma.service';
import { BlockchainService } from '../blockchain/blockchain.service';

const IRIS_SERVICE = process.env.IRIS_SERVICE_URL || 'http://localhost:5000';

// Port de routes/biometria.ts — preserva el patrón fetch() plano sin SDK hacia el
// microservicio Python (fuera de alcance formalizarlo en esta migración).
@Injectable()
export class BiometriaService {
  constructor(private readonly prisma: PrismaService, private readonly blockchain: BlockchainService) {}

  private async getAnimalCompleto(animalId: string) {
    return this.prisma.animal.findUnique({
      where: { id: animalId },
      include: {
        propietario: { select: { id: true, nombre: true, apellidos: true, curp: true, municipio: true, telefono: true } },
        upp: { select: { id: true, nombre: true, claveUPP: true, municipio: true, estatusSanitario: true } },
        eventos: { orderBy: { fecha: 'desc' }, take: 10, select: { tipo: true, fecha: true, resultado: true, descripcion: true, mvzResponsable: true } },
        aretes: { orderBy: { fecha: 'desc' }, take: 10, select: { tipoArete: true, numeroArete: true, accion: true, fecha: true, motivo: true } },
      },
    });
  }

  private formatAnimalInfo(animal: Awaited<ReturnType<BiometriaService['getAnimalCompleto']>>) {
    if (!animal) return null;
    return {
      id: animal.id, arete: animal.areteNacional, areteExportacion: animal.areteExportacion, rfid: animal.rfidTag,
      nombre: animal.nombre, raza: animal.raza, sexo: animal.sexo, color: animal.color,
      fechaNacimiento: animal.fechaNacimiento, peso: animal.peso, proposito: animal.proposito,
      estatusSanitario: animal.estatusSanitario, irisRegistrado: !!animal.irisHash, irisHash: animal.irisHash,
      propietario: animal.propietario ? { nombre: `${animal.propietario.nombre} ${animal.propietario.apellidos}`, curp: animal.propietario.curp, municipio: animal.propietario.municipio, telefono: animal.propietario.telefono } : null,
      upp: animal.upp, eventosSanitarios: animal.eventos, historialAretes: animal.aretes,
    };
  }

  async registrarIris(animalId: string, imagenBase64?: string, modo?: string) {
    if (!animalId) throw new BadRequestException('Se requiere animalId');

    const animal = await this.prisma.animal.findUnique({ where: { id: animalId }, select: { id: true, areteNacional: true, irisHash: true } });
    if (!animal) throw new NotFoundException('Animal no encontrado');

    let response: Response;
    let resultado: any;
    try {
      response = await fetch(`${IRIS_SERVICE}/api/iris/registrar`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ animal_id: animalId, imagen_base64: imagenBase64 || null, modo: modo || 'simulado' }),
      });
      resultado = await response.json();
    } catch (e) {
      console.error('Error iris registrar:', e instanceof Error ? e.message : e);
      throw new InternalServerErrorException('Error al registrar iris. Verifica que el servicio de IA esté activo (puerto 5000).');
    }

    if (response.status === 409 && resultado.animal_existente) {
      const animalExistente = await this.getAnimalCompleto(resultado.animal_existente);
      resultado.info_animal_existente = this.formatAnimalInfo(animalExistente);
      return resultado;
    }
    if (!response.ok) return resultado;

    await this.prisma.animal.update({ where: { id: animalId }, data: { irisHash: resultado.iris_hash } });

    try {
      await this.blockchain.registrarPorId('animal', animalId);
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : String(e);
      console.error('[blockchain] error registrar iris:', mensaje);
      await this.prisma.logIntegridad.create({
        data: { tipoAlerta: 'MANIPULACION', tipoRegistro: 'animal', referenciaId: animalId, detalles: `Registro blockchain fallido al actualizar iris: ${mensaje}` },
      }).catch(() => undefined);
    }

    return {
      success: true, animal: animal.areteNacional, irisHash: resultado.iris_hash, modo: resultado.modo,
      codeBits: resultado.code_length, bitsActivos: resultado.bits_activos,
      preprocesamiento: resultado.preprocess_info, validacion_ia: resultado.validacion_ia,
      mensaje: `Iris registrado para ${animal.areteNacional}`,
    };
  }

  async verificarIris(animalId: string, imagenBase64?: string, modo?: string) {
    if (!animalId) throw new BadRequestException('Se requiere animalId');

    const animal = await this.prisma.animal.findUnique({ where: { id: animalId }, select: { id: true, areteNacional: true, irisHash: true } });
    if (!animal) throw new NotFoundException('Animal no encontrado');
    if (!animal.irisHash) throw new BadRequestException('Este animal no tiene iris registrado');

    let response: Response;
    let resultado: any;
    try {
      response = await fetch(`${IRIS_SERVICE}/api/iris/verificar`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ animal_id: animalId, imagen_base64: imagenBase64 || null, modo: modo || 'simulado' }),
      });
      resultado = await response.json();
    } catch (e) {
      console.error('Error iris verificar:', e instanceof Error ? e.message : e);
      throw new InternalServerErrorException('Error al verificar iris');
    }
    if (!response.ok) return resultado;

    if (resultado.alerta_fraude?.animal_real) {
      const animalReal = await this.getAnimalCompleto(resultado.alerta_fraude.animal_real);
      resultado.alerta_fraude.info_animal_real = this.formatAnimalInfo(animalReal);
    }

    const animalCompleto = await this.getAnimalCompleto(animalId);

    return {
      success: true, animal: animal.areteNacional, irisHashRegistrado: animal.irisHash,
      verificacion: resultado.verificacion, validacion_ia: resultado.validacion_ia,
      alerta_fraude: resultado.alerta_fraude || null,
      info_animal_solicitado: this.formatAnimalInfo(animalCompleto),
    };
  }

  async buscarIris(imagenBase64?: string) {
    let response: Response;
    let resultado: any;
    try {
      response = await fetch(`${IRIS_SERVICE}/api/iris/buscar`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imagen_base64: imagenBase64 || null, modo: 'real' }),
      });
      resultado = await response.json();
    } catch (e) {
      console.error('Error iris buscar:', e instanceof Error ? e.message : e);
      throw new InternalServerErrorException('Error al buscar por iris');
    }
    if (!response.ok) return resultado;

    if (resultado.matches?.length > 0) {
      const ids = resultado.matches.map((m: { animal_id: string }) => m.animal_id);
      const animales = await this.prisma.animal.findMany({
        where: { id: { in: ids } },
        include: {
          propietario: { select: { id: true, nombre: true, apellidos: true, curp: true, municipio: true, telefono: true } },
          upp: { select: { id: true, nombre: true, claveUPP: true, municipio: true, estatusSanitario: true } },
          eventos: { orderBy: { fecha: 'desc' }, take: 10, select: { tipo: true, fecha: true, resultado: true, descripcion: true, mvzResponsable: true } },
          aretes: { orderBy: { fecha: 'desc' }, take: 10, select: { tipoArete: true, numeroArete: true, accion: true, fecha: true, motivo: true } },
        },
      });
      const animalesMap = new Map(animales.map((a) => [a.id, a]));
      resultado.matches = resultado.matches.map((m: { animal_id: string }) => ({ ...m, animal: this.formatAnimalInfo(animalesMap.get(m.animal_id) ?? null) }));
    }
    return resultado;
  }

  async irisStatus() {
    try {
      const response = await fetch(`${IRIS_SERVICE}/api/iris/health`);
      const data: any = await response.json();
      return { ...data, backend: 'conectado' };
    } catch {
      return { status: 'offline', backend: 'conectado', error: 'Servicio IA no disponible' };
    }
  }

  async irisRegistros() {
    try {
      const response = await fetch(`${IRIS_SERVICE}/api/iris/registros`);
      const data: any = await response.json();

      if (data.registros?.length > 0) {
        const ids = data.registros.map((r: { animal_id: string }) => r.animal_id);
        const animales = await this.prisma.animal.findMany({
          where: { id: { in: ids } },
          select: { id: true, areteNacional: true, nombre: true, raza: true, sexo: true, irisHash: true, propietario: { select: { nombre: true, apellidos: true } } },
        });
        const animalesMap = new Map(animales.map((a) => [a.id, a]));
        data.registros = data.registros.map((reg: { animal_id: string }) => ({ ...reg, animal: animalesMap.get(reg.animal_id) ?? null }));
      }
      return data;
    } catch {
      return { total: 0, registros: [], error: 'Servicio IA no disponible' };
    }
  }

  async resetIris() {
    await fetch(`${IRIS_SERVICE}/api/iris/reset`, { method: 'DELETE' });
    await this.prisma.animal.updateMany({ data: { irisHash: null } });
    return { success: true, mensaje: 'Todos los registros de iris eliminados' };
  }

  async resetIrisAnimal(animalId: string) {
    await fetch(`${IRIS_SERVICE}/api/iris/reset/${animalId}`, { method: 'DELETE' });
    await this.prisma.animal.update({ where: { id: animalId }, data: { irisHash: null } });
    return { success: true, mensaje: `Iris de ${animalId} eliminado` };
  }

  async demoImagenBuffer(animalId: string): Promise<Buffer> {
    const response = await fetch(`${IRIS_SERVICE}/api/iris/demo-image/${animalId}`);
    if (!response.ok) throw new BadRequestException('Error generando imagen');
    return Buffer.from(await response.arrayBuffer());
  }

  async qrData(animalId: string) {
    const animal = await this.prisma.animal.findUnique({ where: { id: animalId }, select: { id: true, areteNacional: true, nombre: true } });
    if (!animal) throw new NotFoundException('No encontrado');
    const baseUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    const url = `${baseUrl}/trazabilidad/${animal.areteNacional}`;
    const qrDataUrl = await QRCode.toDataURL(url, { width: 300, margin: 2, color: { dark: '#006847', light: '#FFFFFF' }, errorCorrectionLevel: 'H' });
    return { animal: animal.areteNacional, nombre: animal.nombre, url, qrDataUrl };
  }

  async qrImageBuffer(animalId: string): Promise<Buffer> {
    const animal = await this.prisma.animal.findUnique({ where: { id: animalId }, select: { areteNacional: true } });
    if (!animal) throw new NotFoundException('No encontrado');
    const url = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/trazabilidad/${animal.areteNacional}`;
    return QRCode.toBuffer(url, { width: 400, margin: 2, color: { dark: '#006847', light: '#FFFFFF' }, errorCorrectionLevel: 'H' });
  }

  async verificarPublica(imagenBase64?: string, arete?: string) {
    if (arete) {
      const animal = await this.prisma.animal.findFirst({
        where: { OR: [{ areteNacional: arete.trim() }, { areteExportacion: arete.trim() }] },
        include: {
          propietario: { select: { nombre: true, apellidos: true, municipio: true } },
          upp: { select: { nombre: true, claveUPP: true, municipio: true, estatusSanitario: true } },
          eventos: { orderBy: { fecha: 'desc' }, take: 5, select: { tipo: true, fecha: true, resultado: true, descripcion: true } },
        },
      });
      if (!animal) throw new NotFoundException(`No se encontró ningún animal con arete "${arete}"`);
      return {
        metodo: 'arete',
        animal: {
          arete: animal.areteNacional, areteExportacion: animal.areteExportacion, rfid: animal.rfidTag,
          nombre: animal.nombre, raza: animal.raza, sexo: animal.sexo, color: animal.color, peso: animal.peso,
          fechaNacimiento: animal.fechaNacimiento, proposito: animal.proposito, estatusSanitario: animal.estatusSanitario,
          irisRegistrado: !!animal.irisHash,
          propietario: animal.propietario ? { nombre: `${animal.propietario.nombre} ${animal.propietario.apellidos}`, municipio: animal.propietario.municipio } : null,
          upp: animal.upp, ultimosEventos: animal.eventos,
        },
      };
    }

    if (imagenBase64) {
      const response = await fetch(`${IRIS_SERVICE}/api/iris/buscar`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imagen_base64: imagenBase64, modo: 'real' }),
      });
      const resultado: any = await response.json();
      if (!response.ok) return resultado;

      if (resultado.matches?.length > 0) {
        const ids = resultado.matches.map((m: { animal_id: string }) => m.animal_id);
        const animales = await this.prisma.animal.findMany({
          where: { id: { in: ids } },
          include: {
            propietario: { select: { nombre: true, apellidos: true, municipio: true } },
            upp: { select: { nombre: true, claveUPP: true, municipio: true, estatusSanitario: true } },
            eventos: { orderBy: { fecha: 'desc' }, take: 5, select: { tipo: true, fecha: true, resultado: true, descripcion: true } },
          },
        });
        const animalesMap = new Map(animales.map((a) => [a.id, a]));
        resultado.matches = resultado.matches.map((m: { animal_id: string }) => {
          const a = animalesMap.get(m.animal_id);
          return {
            ...m,
            animal: a ? {
              arete: a.areteNacional, areteExportacion: a.areteExportacion, rfid: a.rfidTag, nombre: a.nombre, raza: a.raza, sexo: a.sexo,
              color: a.color, peso: a.peso, proposito: a.proposito, estatusSanitario: a.estatusSanitario, irisRegistrado: !!a.irisHash,
              propietario: a.propietario ? { nombre: `${a.propietario.nombre} ${a.propietario.apellidos}`, municipio: a.propietario.municipio } : null,
              upp: a.upp, ultimosEventos: a.eventos,
            } : null,
          };
        });
      }
      return { metodo: 'iris', ...resultado };
    }

    throw new BadRequestException('Se requiere "arete" o "imagenBase64"');
  }

  async trazabilidad(arete: string) {
    const animal = await this.prisma.animal.findFirst({
      where: { areteNacional: arete },
      include: {
        propietario: { select: { nombre: true, apellidos: true, municipio: true } },
        upp: { select: { nombre: true, claveUPP: true, municipio: true, estatusSanitario: true } },
        eventos: { orderBy: { fecha: 'desc' }, take: 10, select: { tipo: true, fecha: true, resultado: true, descripcion: true, mvzResponsable: true } },
        aretes: { orderBy: { fecha: 'desc' }, take: 10, select: { tipoArete: true, numeroArete: true, accion: true, fecha: true, motivo: true } },
      },
    });
    if (!animal) throw new NotFoundException('Animal no encontrado');

    return {
      animal: {
        arete: animal.areteNacional, areteExportacion: animal.areteExportacion, rfid: animal.rfidTag,
        nombre: animal.nombre, raza: animal.raza, sexo: animal.sexo, color: animal.color,
        fechaNacimiento: animal.fechaNacimiento, peso: animal.peso, proposito: animal.proposito,
        estatusSanitario: animal.estatusSanitario, irisRegistrado: !!animal.irisHash,
      },
      propietario: animal.propietario ? { nombre: `${animal.propietario.nombre} ${animal.propietario.apellidos}`, municipio: animal.propietario.municipio } : null,
      upp: animal.upp, eventosSanitarios: animal.eventos, historialAretes: animal.aretes,
    };
  }
}
