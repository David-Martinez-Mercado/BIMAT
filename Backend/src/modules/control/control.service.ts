import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/decorators/current-user.decorator';
import { PesoService } from './peso.service';
import { HojaDeVidaItem } from './types/hoja-de-vida.object-type';

@Injectable()
export class ControlService {
  constructor(private readonly prisma: PrismaService, private readonly acceso: PesoService) {}

  async hojaDeVida(user: AuthUser, animalId: string, fechaDesde?: Date, fechaHasta?: Date): Promise<HojaDeVidaItem[]> {
    await this.acceso.assertAccesoAnimal(user, animalId);

    const rangoFecha: { gte?: Date; lte?: Date } = {};
    if (fechaDesde) rangoFecha.gte = fechaDesde;
    if (fechaHasta) rangoFecha.lte = fechaHasta;
    const conRango = <T extends { fecha?: unknown }>(where: T) =>
      fechaDesde || fechaHasta ? { ...where, fecha: rangoFecha } : where;

    const [eventos, pesos, leches, repros] = await Promise.all([
      this.prisma.eventoSanitario.findMany({ where: conRango<Prisma.EventoSanitarioWhereInput>({ animalId }) }),
      this.prisma.registroPeso.findMany({ where: conRango<Prisma.RegistroPesoWhereInput>({ animalId, activo: true }) }),
      this.prisma.registroLeche.findMany({ where: conRango<Prisma.RegistroLecheWhereInput>({ animalId, activo: true }) }),
      this.prisma.registroReproductivo.findMany({ where: conRango<Prisma.RegistroReproductivoWhereInput>({ animalId, activo: true }) }),
    ]);

    const items: HojaDeVidaItem[] = [
      ...eventos.map((e) => ({
        id: e.id,
        categoria: 'SANITARIO',
        tipo: e.tipo,
        fecha: e.fecha,
        resumen: `${e.tipo.replace(/_/g, ' ')}${e.resultado ? `: ${e.resultado}` : ''}`,
        detalle: e.descripcion ?? e.observaciones ?? null,
        registradoPor: e.mvzResponsable ?? null,
      })),
      ...pesos.map((p) => ({
        id: p.id,
        categoria: 'PESO',
        tipo: 'PESAJE',
        fecha: p.fecha,
        resumen: `Peso registrado: ${p.peso} kg`,
        detalle: p.observaciones ?? null,
        registradoPor: null as string | null,
      })),
      ...leches.map((l) => ({
        id: l.id,
        categoria: 'LECHE',
        tipo: l.turno,
        fecha: l.fecha,
        resumen: `Producción de leche: ${l.litros} L (${l.turno.replace(/_/g, ' ')})`,
        detalle: l.observaciones ?? null,
        registradoPor: null as string | null,
      })),
      ...repros.map((r) => ({
        id: r.id,
        categoria: 'REPRODUCTIVO',
        tipo: r.tipo,
        fecha: r.fecha,
        resumen: `${r.tipo.replace(/_/g, ' ')}${r.resultado ? `: ${r.resultado}` : ''}`,
        detalle: r.observaciones ?? null,
        registradoPor: null as string | null,
      })),
    ];

    // Autoría de peso/leche/reproductivo requiere el nombre del usuario; se resuelve
    // en un segundo paso para no forzar un include distinto por cada findMany de arriba.
    const registradoPorIds = [...new Set([...pesos, ...leches, ...repros].map((r) => r.registradoPorId))];
    if (registradoPorIds.length > 0) {
      const usuarios = await this.prisma.usuario.findMany({
        where: { id: { in: registradoPorIds } },
        select: { id: true, nombre: true, apellidos: true },
      });
      const nombrePorId = new Map(usuarios.map((u) => [u.id, `${u.nombre} ${u.apellidos}`]));
      const idPorRegistro = new Map([...pesos, ...leches, ...repros].map((r) => [r.id, r.registradoPorId]));
      for (const item of items) {
        if (item.categoria === 'SANITARIO') continue;
        const registradorId = idPorRegistro.get(item.id);
        item.registradoPor = registradorId ? nombrePorId.get(registradorId) ?? null : null;
      }
    }

    return items.sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
  }
}
