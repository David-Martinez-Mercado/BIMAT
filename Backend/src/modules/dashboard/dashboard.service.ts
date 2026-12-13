import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/decorators/current-user.decorator';

type Notif = {
  id: string; tipo: string; icono: string; titulo: string; mensaje: string;
  severidad: string; fecha: Date; leida: boolean; accion: string;
};

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  private async propietarioIdDe(usuarioId: string): Promise<string | null> {
    const prop = await this.prisma.propietario.findFirst({ where: { usuarioId }, select: { id: true } });
    return prop?.id ?? null;
  }

  async stats(user: AuthUser) {
    const animalWhere: Prisma.AnimalWhereInput = { activo: true };
    const uppWhere: Prisma.UPPWhereInput = { activa: true };
    let miId: string | null = null;

    if (user.rol === 'PRODUCTOR') {
      miId = await this.propietarioIdDe(user.id);
      if (!miId) {
        return { totales: {}, animalesPorSexo: [], animalesPorEstatus: [], animalesPorProposito: [], peso: {}, tendenciaRegistros: [], eventosPorTipo: [], eventosRecientes: [], ultimosRegistros: [] };
      }
      animalWhere.propietarioId = miId;
      uppWhere.propietarioId = miId;
    }

    const eventoWhere: Prisma.EventoSanitarioWhereInput = miId ? { animal: { propietarioId: miId } } : {};

    const [
      totalAnimales, totalPropietarios, totalUPPs, totalEventos,
      animalesPorSexo, animalesPorEstatus,
      pesoStats, ultimosRegistros,
      eventosRecientes, ofertasActivas,
    ] = await Promise.all([
      this.prisma.animal.count({ where: animalWhere }),
      user.rol === 'PRODUCTOR' ? Promise.resolve(1) : this.prisma.propietario.count(),
      this.prisma.uPP.count({ where: uppWhere }),
      this.prisma.eventoSanitario.count({ where: eventoWhere }),
      this.prisma.animal.groupBy({ by: ['sexo'], where: animalWhere, _count: true }),
      this.prisma.animal.groupBy({ by: ['estatusSanitario'], where: animalWhere, _count: true }),
      this.prisma.animal.aggregate({ where: { ...animalWhere, peso: { not: null } }, _avg: { peso: true }, _max: { peso: true }, _min: { peso: true } }),
      this.prisma.animal.findMany({
        where: animalWhere, orderBy: { createdAt: 'desc' }, take: 5,
        select: { id: true, areteNacional: true, nombre: true, raza: true, sexo: true, createdAt: true, propietario: { select: { nombre: true, apellidos: true } } },
      }),
      this.prisma.eventoSanitario.findMany({
        where: eventoWhere, orderBy: { fecha: 'desc' }, take: 5,
        select: { id: true, tipo: true, descripcion: true, resultado: true, fecha: true, animal: { select: { areteNacional: true, nombre: true } } },
      }),
      this.prisma.ofertaMarketplace.count({ where: { estatus: 'PUBLICADO' } }),
    ]);

    const animalesPorProposito = await this.prisma.animal.groupBy({ by: ['proposito'], where: animalWhere, _count: true });

    const haceSeisMeses = new Date();
    haceSeisMeses.setMonth(haceSeisMeses.getMonth() - 6);
    const registrosPorMes = await this.prisma.animal.findMany({
      where: { ...animalWhere, createdAt: { gte: haceSeisMeses } },
      select: { createdAt: true },
    });
    const mesesMap: Record<string, number> = {};
    registrosPorMes.forEach((r) => {
      const key = `${r.createdAt.getFullYear()}-${String(r.createdAt.getMonth() + 1).padStart(2, '0')}`;
      mesesMap[key] = (mesesMap[key] || 0) + 1;
    });
    const tendenciaRegistros = Object.entries(mesesMap).sort().map(([mes, total]) => ({ mes, total }));

    const eventosPorTipo = await this.prisma.eventoSanitario.groupBy({ by: ['tipo'], where: eventoWhere, _count: true });

    return {
      totales: { animales: totalAnimales, propietarios: totalPropietarios, upps: totalUPPs, eventos: totalEventos, ofertasActivas },
      animalesPorSexo, animalesPorEstatus,
      animalesPorProposito: animalesPorProposito.map((p) => ({ proposito: p.proposito || 'Sin definir', total: p._count })),
      peso: { promedio: pesoStats._avg.peso, max: pesoStats._max.peso, min: pesoStats._min.peso },
      tendenciaRegistros,
      eventosPorTipo: eventosPorTipo.map((e) => ({ tipo: e.tipo, total: e._count })),
      eventosRecientes,
      ultimosRegistros,
    };
  }

  async notificaciones(user: AuthUser) {
    const miId = await this.propietarioIdDe(user.id);
    const notificaciones: Notif[] = [];

    try {
      const alertasIoT = await this.prisma.alertaIoT.findMany({ where: { leida: false }, orderBy: { timestamp: 'desc' }, take: 10 });
      alertasIoT.forEach((a) => notificaciones.push({
        id: a.id, tipo: 'IOT', icono: '📡', titulo: a.tipo.replace(/_/g, ' '),
        mensaje: a.mensaje, severidad: a.severidad, fecha: a.timestamp, leida: false, accion: '/iot',
      }));
    } catch {
      // tabla puede no existir
    }

    if (miId) {
      const ofertasPendientes = await this.prisma.ofertaMarketplace.findMany({
        where: { vendedorId: miId, estatus: 'CON_OFERTA' },
        include: { animal: { select: { areteNacional: true, nombre: true } }, comprador: { select: { nombre: true, apellidos: true } } },
      });
      ofertasPendientes.forEach((o) => notificaciones.push({
        id: o.id, tipo: 'MARKETPLACE', icono: '🛒', titulo: 'Oferta de compra',
        mensaje: `${o.comprador?.nombre} ${o.comprador?.apellidos} quiere comprar ${o.animal.areteNacional} (${o.animal.nombre || ''})`,
        severidad: 'MEDIA', fecha: o.fechaPublicacion, leida: false, accion: '/marketplace',
      }));

      const comprasAceptadas = await this.prisma.ofertaMarketplace.findMany({
        where: { compradorId: miId, estatus: 'TRANSFERIDA' },
        include: { animal: { select: { areteNacional: true, nombre: true } } },
        orderBy: { fechaPublicacion: 'desc' }, take: 5,
      });
      comprasAceptadas.forEach((o) => notificaciones.push({
        id: o.id + '-compra', tipo: 'MARKETPLACE', icono: '✅', titulo: 'Compra exitosa',
        mensaje: `Tu compra de ${o.animal.areteNacional} fue aceptada y transferida`,
        severidad: 'BAJA', fecha: o.fechaPublicacion, leida: true, accion: '/marketplace',
      }));
    }

    if (user.rol === 'ADMIN') {
      const formsPendientes = await this.prisma.formulario.findMany({
        where: { estatus: 'ENVIADO' }, orderBy: { createdAt: 'desc' }, take: 10,
        include: { usuario: { select: { nombre: true, apellidos: true } } },
      });
      formsPendientes.forEach((f) => notificaciones.push({
        id: f.id, tipo: 'SENASICA', icono: '📋', titulo: `${f.tipo.replace(/_/g, ' ')} pendiente`,
        mensaje: `${f.folio} — enviado por ${f.usuario.nombre} ${f.usuario.apellidos}`,
        severidad: 'MEDIA', fecha: f.createdAt, leida: false, accion: '/formularios',
      }));
    }

    const formsRechazados = await this.prisma.formulario.findMany({
      where: { estatus: 'RECHAZADO', usuarioId: user.id }, orderBy: { updatedAt: 'desc' }, take: 5,
    });
    formsRechazados.forEach((f) => notificaciones.push({
      id: f.id + '-rej', tipo: 'SENASICA', icono: '❌', titulo: 'Formulario rechazado',
      mensaje: `${f.folio} fue rechazado`, severidad: 'ALTA', fecha: f.updatedAt, leida: false, accion: '/formularios',
    }));

    const formsAprobados = await this.prisma.formulario.findMany({
      where: { estatus: 'APROBADO', usuarioId: user.id }, orderBy: { updatedAt: 'desc' }, take: 5,
    });
    formsAprobados.forEach((f) => notificaciones.push({
      id: f.id + '-apr', tipo: 'SENASICA', icono: '✅', titulo: 'Formulario aprobado',
      mensaje: `${f.folio} fue aprobado`, severidad: 'BAJA', fecha: f.updatedAt, leida: true, accion: '/formularios',
    }));

    if (miId) {
      const reactores = await this.prisma.animal.findMany({
        where: { propietarioId: miId, estatusSanitario: { in: ['REACTOR', 'CUARENTENADO'] } },
        select: { id: true, areteNacional: true, nombre: true, estatusSanitario: true },
      });
      reactores.forEach((a) => notificaciones.push({
        id: a.id + '-reactor', tipo: 'SANITARIO', icono: '⚠️', titulo: `Animal ${a.estatusSanitario}`,
        mensaje: `${a.areteNacional} (${a.nombre || 'Sin nombre'}) requiere atención`,
        severidad: 'ALTA', fecha: new Date(), leida: false, accion: `/animales/${a.id}`,
      }));

      const misAnimalesIds = await this.prisma.animal.findMany({ where: { propietarioId: miId }, select: { id: true } });
      if (misAnimalesIds.length > 0) {
        const ids = misAnimalesIds.map((a) => a.id);
        const alertasBlockchain = await this.prisma.logIntegridad.findMany({
          where: { tipoAlerta: { in: ['MANIPULACION', 'FRAUDE'] }, tipoRegistro: 'animal', referenciaId: { in: ids } },
          orderBy: { timestamp: 'desc' }, take: 10,
        });
        alertasBlockchain.forEach((al) => notificaciones.push({
          id: al.id + '-bc', tipo: 'BLOCKCHAIN', icono: '🔐',
          titulo: al.tipoAlerta === 'FRAUDE' ? 'Alerta de fraude en tu animal' : 'Posible manipulación detectada',
          mensaje: al.detalles || `Se detectó ${al.tipoAlerta} en registro ${al.referenciaId?.slice(0, 8)}...`,
          severidad: al.tipoAlerta === 'FRAUDE' ? 'CRITICA' : 'ALTA',
          fecha: al.timestamp, leida: false, accion: `/animales/${al.referenciaId}`,
        }));
      }
    }

    notificaciones.sort((a, b) => {
      if (a.leida !== b.leida) return a.leida ? 1 : -1;
      return new Date(b.fecha).getTime() - new Date(a.fecha).getTime();
    });

    const noLeidas = notificaciones.filter((n) => !n.leida).length;
    return { total: notificaciones.length, noLeidas, notificaciones };
  }
}
