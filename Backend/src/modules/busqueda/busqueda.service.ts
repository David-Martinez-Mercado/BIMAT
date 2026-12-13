import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/decorators/current-user.decorator';

@Injectable()
export class BusquedaService {
  constructor(private readonly prisma: PrismaService) {}

  private async propietarioIdDe(usuarioId: string): Promise<string | null> {
    const prop = await this.prisma.propietario.findFirst({ where: { usuarioId }, select: { id: true } });
    return prop?.id ?? null;
  }

  async buscarGlobal(user: AuthUser, q: string) {
    if (!q || q.length < 2) throw new BadRequestException('Búsqueda debe tener al menos 2 caracteres');
    if (q.length > 100) throw new BadRequestException('Búsqueda demasiado larga (máximo 100 caracteres)');
    const termino = q.trim();

    const [animales, propietarios, upps] = await Promise.all([
      this.prisma.animal.findMany({
        where: {
          activo: true,
          OR: [
            { areteNacional: { contains: termino, mode: 'insensitive' } },
            { areteExportacion: { contains: termino, mode: 'insensitive' } },
            { rfidTag: { contains: termino, mode: 'insensitive' } },
            { nombre: { contains: termino, mode: 'insensitive' } },
            { raza: { contains: termino, mode: 'insensitive' } },
          ],
        },
        take: 10,
        select: {
          id: true, areteNacional: true, areteExportacion: true, nombre: true,
          raza: true, sexo: true, estatusSanitario: true,
          propietario: { select: { nombre: true, apellidos: true, municipio: true, ...(user.rol !== 'PRODUCTOR' && { telefono: true }) } },
          upp: { select: { claveUPP: true, nombre: true, municipio: true } },
        },
      }),
      user.rol !== 'PRODUCTOR'
        ? this.prisma.propietario.findMany({
            where: {
              OR: [
                { nombre: { contains: termino, mode: 'insensitive' } },
                { apellidos: { contains: termino, mode: 'insensitive' } },
                { curp: { contains: termino, mode: 'insensitive' } },
              ],
            },
            take: 10,
            select: { id: true, nombre: true, apellidos: true, municipio: true, _count: { select: { animales: true } } },
          })
        : Promise.resolve([]),
      this.prisma.uPP.findMany({
        where: {
          activa: true,
          OR: [
            { claveUPP: { contains: termino, mode: 'insensitive' } },
            { nombre: { contains: termino, mode: 'insensitive' } },
            { municipio: { contains: termino, mode: 'insensitive' } },
          ],
        },
        take: 10,
        select: { id: true, claveUPP: true, nombre: true, municipio: true, estatusSanitario: true, _count: { select: { animales: true } } },
      }),
    ]);

    return {
      termino,
      resultados: {
        animales: { data: animales, total: animales.length },
        propietarios: { data: propietarios, total: propietarios.length },
        upps: { data: upps, total: upps.length },
      },
      totalResultados: animales.length + propietarios.length + upps.length,
    };
  }

  async historialPorArete(arete: string) {
    const animal = await this.prisma.animal.findFirst({
      where: { OR: [{ areteNacional: arete }, { areteExportacion: arete }, { rfidTag: arete }] },
      select: {
        id: true, areteNacional: true, areteExportacion: true, rfidTag: true,
        nombre: true, raza: true, sexo: true, color: true, peso: true,
        fechaNacimiento: true, estatusSanitario: true, proposito: true,
        propietario: { select: { nombre: true, apellidos: true, municipio: true, telefono: true } },
        upp: { select: { claveUPP: true, nombre: true, municipio: true, estatusSanitario: true } },
        eventos: {
          orderBy: { fecha: 'desc' },
          select: { tipo: true, descripcion: true, fecha: true, resultado: true, mvzResponsable: true, observaciones: true, lote: true },
        },
        aretes: {
          orderBy: { fecha: 'desc' },
          select: { tipoArete: true, numeroArete: true, accion: true, motivo: true, fecha: true },
        },
      },
    });
    if (!animal) throw new NotFoundException('No se encontró animal con ese identificador');

    const pruebasTB = animal.eventos.filter((e) => e.tipo === 'PRUEBA_TB');
    const pruebasBR = animal.eventos.filter((e) => e.tipo === 'PRUEBA_BR');
    const vacunas = animal.eventos.filter((e) => e.tipo === 'VACUNACION');

    return {
      animal,
      resumenSalud: {
        estatusActual: animal.estatusSanitario,
        totalPruebasTB: pruebasTB.length, ultimaPruebaTB: pruebasTB[0] || null,
        totalPruebasBR: pruebasBR.length, ultimaPruebaBR: pruebasBR[0] || null,
        totalVacunas: vacunas.length, ultimaVacuna: vacunas[0] || null,
        totalEventos: animal.eventos.length,
      },
    };
  }

  async estadisticasPorMunicipio(user: AuthUser) {
    const where: { activo: boolean; propietarioId?: string } = { activo: true };
    if (user.rol === 'PRODUCTOR') {
      const miId = await this.propietarioIdDe(user.id);
      if (miId) where.propietarioId = miId;
    }

    const animales = await this.prisma.animal.findMany({ where, select: { upp: { select: { municipio: true } } } });
    const conteo: Record<string, number> = {};
    animales.forEach((a) => { conteo[a.upp.municipio] = (conteo[a.upp.municipio] || 0) + 1; });
    return Object.entries(conteo).map(([municipio, animales]) => ({ municipio, animales }));
  }

  async estadisticasPorRaza(user: AuthUser) {
    const where: { activo: boolean; propietarioId?: string } = { activo: true };
    if (user.rol === 'PRODUCTOR') {
      const miId = await this.propietarioIdDe(user.id);
      if (miId) where.propietarioId = miId;
    }

    const porRaza = await this.prisma.animal.groupBy({ by: ['raza'], where, _count: true, orderBy: { _count: { raza: 'desc' } } });
    return porRaza.map((r) => ({ raza: r.raza, total: r._count }));
  }
}
