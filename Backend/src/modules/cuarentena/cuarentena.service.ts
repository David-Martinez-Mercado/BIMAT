import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AccionCuarentenaInput } from './dto/accion-cuarentena.input';

@Injectable()
export class CuarentenaService {
  constructor(private readonly prisma: PrismaService) {}

  private async movimientosUpp(uppId: string) {
    const upp = await this.prisma.uPP.findUnique({ where: { id: uppId }, include: { propietario: true } });
    if (!upp) return null;

    const contratos = await this.prisma.formulario.findMany({
      where: { tipo: 'CONTRATO_COMPRAVENTA', estatus: 'APROBADO' },
      orderBy: { updatedAt: 'desc' },
    });

    const vendidos = contratos
      .filter((f) => (f.datos as Record<string, unknown>)?.vendedorClaveUPP === upp.claveUPP)
      .map((f) => {
        const d = f.datos as Record<string, unknown>;
        const fecha = (d.fechaCelebracion as string) ?? f.updatedAt;
        return {
          formularioId: f.id, folio: d.folio ?? f.folio, animalId: d.animalId, areteAnimal: d.areteAnimal,
          razaAnimal: d.razaAnimal, fechaContrato: fecha,
          compradorNombre: d.compradorNombre, compradorEmail: d.compradorEmail,
          compradorUsuarioId: d.compradorUsuarioId, compradorRancho: d.compradorRancho,
          compradorUPPId: d.compradorUPPId, compradorClaveUPP: d.compradorClaveUPP,
          diasTranscurridos: Math.floor((Date.now() - new Date(fecha).getTime()) / 86400000),
        };
      });

    const comprados = contratos
      .filter((f) => (f.datos as Record<string, unknown>)?.compradorUPPId === uppId)
      .map((f) => {
        const d = f.datos as Record<string, unknown>;
        const fecha = (d.fechaCelebracion as string) ?? f.updatedAt;
        return {
          formularioId: f.id, folio: d.folio ?? f.folio, animalId: d.animalId, areteAnimal: d.areteAnimal,
          razaAnimal: d.razaAnimal, fechaContrato: fecha,
          vendedorNombre: d.vendedorNombre, vendedorEmail: d.vendedorEmail,
          vendedorRancho: d.vendedorRancho, vendedorClaveUPP: d.vendedorClaveUPP,
          diasTranscurridos: Math.floor((Date.now() - new Date(fecha).getTime()) / 86400000),
        };
      });

    return { upp, vendidos, comprados };
  }

  async investigar(uppId: string) {
    const data = await this.movimientosUpp(uppId);
    if (!data) throw new NotFoundException('UPP no encontrada');
    return data;
  }

  async activar(uppId: string, motivo?: string) {
    const upp = await this.prisma.uPP.findUnique({ where: { id: uppId } });
    if (!upp) throw new NotFoundException('UPP no encontrada');

    await this.prisma.uPP.update({ where: { id: upp.id }, data: { estatusSanitario: 'EN_CUARENTENA' } });
    await this.prisma.animal.updateMany({ where: { uppId: upp.id, activo: true }, data: { estatusSanitario: 'CUARENTENADO' } });

    const animales = await this.prisma.animal.findMany({ where: { uppId: upp.id, activo: true }, select: { id: true } });
    await this.prisma.alertaIoT.createMany({
      data: animales.map((a) => ({
        tipo: 'CUARENTENA_UPP',
        mensaje: `El rancho "${upp.nombre}" (${upp.claveUPP}) fue puesto en CUARENTENA${motivo ? ': ' + motivo : ''}. Este animal pertenece a dicho rancho.`,
        severidad: 'ALTA', animalId: a.id, leida: false,
      })),
      skipDuplicates: true,
    });

    const data = await this.movimientosUpp(upp.id);
    return { mensaje: `UPP ${upp.nombre} puesta en cuarentena`, ...data! };
  }

  async levantar(uppId: string) {
    const upp = await this.prisma.uPP.findUnique({ where: { id: uppId } });
    if (!upp) throw new NotFoundException('UPP no encontrada');
    await this.prisma.uPP.update({ where: { id: upp.id }, data: { estatusSanitario: 'LIBRE' } });
    await this.prisma.animal.updateMany({
      where: { uppId: upp.id, activo: true, estatusSanitario: 'CUARENTENADO' },
      data: { estatusSanitario: 'SANO' },
    });
    return { mensaje: `Cuarentena levantada en ${upp.nombre}` };
  }

  async ejecutarAccion(input: AccionCuarentenaInput) {
    const uppAfectada = await this.prisma.uPP.findUnique({ where: { id: input.uppAfectadaId }, include: { propietario: true } });
    if (!uppAfectada) throw new NotFoundException('UPP afectada no encontrada');

    const animales = await this.prisma.animal.findMany({ where: { uppId: input.uppAfectadaId, activo: true }, select: { id: true } });

    if (input.accion === 'poner_cuarentena') {
      await this.prisma.uPP.update({ where: { id: input.uppAfectadaId }, data: { estatusSanitario: 'EN_CUARENTENA' } });
      await this.prisma.animal.updateMany({ where: { uppId: input.uppAfectadaId, activo: true }, data: { estatusSanitario: 'CUARENTENADO' } });
      await this.prisma.alertaIoT.createMany({
        data: animales.map((a) => ({
          tipo: 'CUARENTENA_RELACIONADA',
          mensaje: `Tu rancho "${uppAfectada.nombre}" fue puesto en CUARENTENA por relación con otra UPP bajo cuarentena${input.notas ? '. ' + input.notas : ''}. Espera instrucciones del veterinario.`,
          severidad: 'ALTA', animalId: a.id, leida: false,
        })),
        skipDuplicates: true,
      });
      return { mensaje: `UPP ${uppAfectada.nombre} puesta en cuarentena` };
    }

    if (input.accion === 'enviar_mvz') {
      const mvz = input.mvzUsuarioId
        ? await this.prisma.usuario.findUnique({ where: { id: input.mvzUsuarioId }, select: { nombre: true, apellidos: true } })
        : null;
      await this.prisma.alertaIoT.createMany({
        data: animales.map((a) => ({
          tipo: 'ENVIO_MVZ',
          mensaje: `Se enviará a un Médico Veterinario${mvz ? ` (${mvz.nombre} ${mvz.apellidos})` : ''} a realizar estudios en tu rancho "${uppAfectada.nombre}" como medida preventiva por cuarentena en rancho relacionado${input.notas ? '. ' + input.notas : ''}.`,
          severidad: 'MEDIA', animalId: a.id, leida: false,
        })),
        skipDuplicates: true,
      });
      return { mensaje: `Notificación de envío de MVZ creada para ${uppAfectada.nombre}` };
    }

    // input.accion === 'nada' (única opción restante permitida por @IsIn en el DTO)
    if (animales.length > 0) {
      await this.prisma.alertaIoT.createMany({
        data: animales.map((a) => ({
          tipo: 'INFO_CUARENTENA',
          mensaje: `Tu rancho "${uppAfectada.nombre}" fue revisado por relación con una UPP en cuarentena. Las autoridades determinaron que no se requiere acción adicional${input.notas ? '. ' + input.notas : ''}.`,
          severidad: 'BAJA', animalId: a.id, leida: false,
        })),
        skipDuplicates: true,
      });
    }
    return { mensaje: `Registrado: sin acción para ${uppAfectada.nombre}` };
  }

  async misAlertas(usuarioId: string) {
    const prop = await this.prisma.propietario.findFirst({
      where: { usuarioId },
      include: { animales: { select: { id: true, areteNacional: true, nombre: true, upp: { select: { nombre: true } } } } },
    });
    if (!prop) return [];

    const animalIds = prop.animales.map((a) => a.id);
    const alertas = await this.prisma.alertaIoT.findMany({
      where: { animalId: { in: animalIds }, tipo: { in: ['CUARENTENA_UPP', 'CUARENTENA_RELACIONADA', 'ENVIO_MVZ', 'INFO_CUARENTENA'] } },
      orderBy: { timestamp: 'desc' },
    });

    const animalMap = new Map(prop.animales.map((a) => [a.id, { ...a, uppNombre: a.upp?.nombre }]));
    return alertas.map((al) => ({ ...al, animal: al.animalId ? animalMap.get(al.animalId) : undefined }));
  }
}
