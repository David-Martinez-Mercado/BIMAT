import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/decorators/current-user.decorator';
import { TipoRegistro } from './blockchain.service';

// La firma (3.3 KB en base64) no viaja en los listados: se expone solo si hay una y con
// que algoritmo/llave se hizo. Verificarla es trabajo de verificarCadena.
//
// `indice` es BigInt en la base pero el tipo GraphQL es String, y graphql-js no sabe
// serializar un BigInt ("String cannot represent value"): se convierte aqui.
export function conEstadoDeFirma<T extends { firma: string | null; indice: bigint }>(
  b: T,
): Omit<T, 'firma' | 'indice'> & { firmado: boolean; indice: string } {
  const { firma, indice, ...resto } = b;
  return { ...resto, indice: indice.toString(), firmado: firma !== null };
}

const TIPOS_VALIDOS: TipoRegistro[] = ['animal', 'evento', 'certificado', 'venta', 'usuario', 'propietario', 'upp', 'formulario', 'historial_arete', 'documento'];

// Espejo de routes/blockchain.ts — consultas/listados de la cadena, separado del
// servicio criptográfico core para mantener este último como port 1:1 puro.
@Injectable()
export class BlockchainQueriesService {
  constructor(private readonly prisma: PrismaService) {}

  async cadena(page = 1, limit = 50, tipo?: string) {
    const where: Prisma.BlockchainSimuladaWhereInput = tipo && TIPOS_VALIDOS.includes(tipo as TipoRegistro) ? { tipoRegistro: tipo } : {};
    const [total, bloques] = await Promise.all([
      this.prisma.blockchainSimulada.count({ where }),
      this.prisma.blockchainSimulada.findMany({ where, orderBy: { indice: 'desc' }, skip: (page - 1) * limit, take: limit }),
    ]);
    return { total, pagina: page, porPagina: limit, totalPaginas: Math.ceil(total / limit), bloques: bloques.map(conEstadoDeFirma) };
  }

  async alertas(page = 1, limit = 50, tipoAlerta?: string, incluirRevisadas = false) {
    const where: Prisma.LogIntegridadWhereInput = {
      ...(tipoAlerta ? { tipoAlerta } : {}),
      ...(incluirRevisadas ? {} : { revisadaEn: null }),
    };
    const [total, logs] = await Promise.all([
      this.prisma.logIntegridad.count({ where }),
      this.prisma.logIntegridad.findMany({ where, orderBy: { timestamp: 'desc' }, skip: (page - 1) * limit, take: limit }),
    ]);
    const resumen = await this.prisma.logIntegridad.groupBy({ by: ['tipoAlerta'], _count: { tipoAlerta: true }, orderBy: { _count: { tipoAlerta: 'desc' } } });
    return { total, pagina: page, resumen, logs };
  }

  // Archiva, no borra. Una alerta de manipulacion es la evidencia de auditoria del
  // sistema: poder vaciarla desde la propia pantalla anulaba la razon de ser del
  // modulo. Se marca como revisada, con quien y cuando, y deja de listarse por
  // defecto; el historial completo sigue disponible con `incluirRevisadas`.
  async archivarAlertas(revisadaPor: string) {
    const { count } = await this.prisma.logIntegridad.updateMany({
      where: { revisadaEn: null },
      data: { revisadaEn: new Date(), revisadaPor },
    });
    return { mensaje: `${count} alertas marcadas como revisadas por ${revisadaPor}` };
  }

  private async verificarAccesoAuditoria(user: AuthUser, tipo: TipoRegistro, id: string): Promise<{ permitido: boolean; motivo?: string }> {
    if (['ADMIN', 'SUPER_ADMIN', 'MVZ'].includes(user.rol)) return { permitido: true };

    if (user.rol === 'PRODUCTOR') {
      const prop = await this.prisma.propietario.findFirst({ where: { usuarioId: user.id }, select: { id: true } });
      if (!prop) return { permitido: false, motivo: 'Sin perfil de propietario' };

      switch (tipo) {
        case 'animal': {
          const a = await this.prisma.animal.findFirst({ where: { id, propietarioId: prop.id } });
          return a ? { permitido: true } : { permitido: false, motivo: 'No eres propietario de este animal' };
        }
        case 'venta': {
          const o = await this.prisma.ofertaMarketplace.findFirst({ where: { id, OR: [{ vendedorId: prop.id }, { compradorId: prop.id }] } });
          return o ? { permitido: true } : { permitido: false, motivo: 'No participaste en esta transacción' };
        }
        case 'evento': {
          const e = await this.prisma.eventoSanitario.findFirst({ where: { id, animal: { propietarioId: prop.id } } });
          return e ? { permitido: true } : { permitido: false, motivo: 'Evento no pertenece a tus animales' };
        }
        default:
          return { permitido: false, motivo: 'Tipo de auditoría restringido a ADMIN/MVZ' };
      }
    }

    return { permitido: false, motivo: 'Rol no reconocido' };
  }

  async auditoria(user: AuthUser, tipo: TipoRegistro, id: string) {
    const acceso = await this.verificarAccesoAuditoria(user, tipo, id);
    if (!acceso.permitido) throw new ForbiddenException(acceso.motivo ?? 'Acceso denegado');

    const [bloques, logs] = await Promise.all([
      this.prisma.blockchainSimulada.findMany({ where: { tipoRegistro: tipo, referenciaId: id }, orderBy: { indice: 'asc' } }),
      this.prisma.logIntegridad.findMany({ where: { tipoRegistro: tipo, referenciaId: id }, orderBy: { timestamp: 'desc' }, take: 20 }),
    ]);

    let bloquesVentas: typeof bloques = [];
    let logsVentas: typeof logs = [];
    if (tipo === 'animal') {
      const ofertas = await this.prisma.ofertaMarketplace.findMany({ where: { animalId: id, estatus: 'TRANSFERIDA' }, select: { id: true } });
      if (ofertas.length > 0) {
        const ofertaIds = ofertas.map((o) => o.id);
        [bloquesVentas, logsVentas] = await Promise.all([
          this.prisma.blockchainSimulada.findMany({ where: { tipoRegistro: 'venta', referenciaId: { in: ofertaIds } }, orderBy: { indice: 'asc' } }),
          this.prisma.logIntegridad.findMany({ where: { tipoRegistro: 'venta', referenciaId: { in: ofertaIds } }, orderBy: { timestamp: 'desc' }, take: 20 }),
        ]);
      }
    }

    const todosBloques = [...bloques, ...bloquesVentas].sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
    const todosLogs = [...logs, ...logsVentas].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()).slice(0, 30);

    return {
      tipo, referenciaId: id, totalRegistros: todosBloques.length,
      primerRegistro: todosBloques[0]?.timestamp ?? null,
      ultimoRegistro: todosBloques[todosBloques.length - 1]?.timestamp ?? null,
      historialBloques: todosBloques.map(conEstadoDeFirma), logsIntegridad: todosLogs,
    };
  }
}
