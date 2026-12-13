import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { EstatusOferta } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/decorators/current-user.decorator';
import { BlockchainService } from '../blockchain/blockchain.service';
import { PublicarOfertaInput } from './dto/publicar-oferta.input';

const ANIMAL_RESUMEN = {
  select: {
    id: true, areteNacional: true, nombre: true, raza: true, sexo: true,
    color: true, peso: true, fechaNacimiento: true, estatusSanitario: true, proposito: true,
    upp: { select: { municipio: true } },
  },
} as const;

const ANIMAL_RESUMEN_MINI = { select: { id: true, areteNacional: true, nombre: true, raza: true } } as const;
const PROPIETARIO_RESUMEN = { select: { nombre: true, apellidos: true } } as const;

@Injectable()
export class MarketplaceService {
  constructor(private readonly prisma: PrismaService, private readonly blockchain: BlockchainService) {}

  private async propietarioIdDe(usuarioId: string): Promise<string | null> {
    const prop = await this.prisma.propietario.findFirst({ where: { usuarioId }, select: { id: true } });
    return prop?.id ?? null;
  }

  findAll(estatus: string = 'PUBLICADO') {
    return this.prisma.ofertaMarketplace.findMany({
      where: { estatus: estatus as EstatusOferta },
      include: { animal: ANIMAL_RESUMEN, vendedor: { select: { nombre: true, apellidos: true, municipio: true } } },
      orderBy: { fechaPublicacion: 'desc' },
    });
  }

  async misOfertas(user: AuthUser) {
    const miId = await this.propietarioIdDe(user.id);
    if (!miId) return [];
    return this.prisma.ofertaMarketplace.findMany({
      where: { OR: [{ vendedorId: miId }, { compradorId: miId }] },
      include: { animal: ANIMAL_RESUMEN_MINI, vendedor: PROPIETARIO_RESUMEN, comprador: PROPIETARIO_RESUMEN },
      orderBy: { fechaPublicacion: 'desc' },
    });
  }

  async publicar(user: AuthUser, input: PublicarOfertaInput) {
    if (user.rol !== 'PRODUCTOR') throw new ForbiddenException('Solo los productores pueden poner animales a la venta');

    const animal = await this.prisma.animal.findUnique({ where: { id: input.animalId } });
    if (!animal) throw new NotFoundException('Animal no encontrado');

    const miId = await this.propietarioIdDe(user.id);
    if (animal.propietarioId !== miId) throw new ForbiddenException('Solo puedes vender tus propios animales');

    const existe = await this.prisma.ofertaMarketplace.findFirst({
      where: { animalId: input.animalId, estatus: { in: ['PUBLICADO', 'CON_OFERTA'] } },
    });
    if (existe) throw new BadRequestException('Este animal ya tiene una oferta activa');

    return this.prisma.ofertaMarketplace.create({
      data: {
        animalId: input.animalId, vendedorId: animal.propietarioId, precioSolicitado: input.precioSolicitado,
        descripcion: input.descripcion, motivoVenta: input.motivoVenta, estatus: 'PUBLICADO',
      },
      include: { animal: ANIMAL_RESUMEN_MINI },
    });
  }

  async ofertar(user: AuthUser, id: string) {
    const miId = await this.propietarioIdDe(user.id);
    if (!miId) throw new BadRequestException('No tienes perfil de propietario');

    const oferta = await this.prisma.ofertaMarketplace.findUnique({ where: { id } });
    if (!oferta) throw new NotFoundException('Oferta no encontrada');
    if (oferta.estatus !== 'PUBLICADO') throw new BadRequestException('Oferta ya no disponible');
    if (oferta.vendedorId === miId) throw new BadRequestException('No puedes comprar tu propio animal');

    return this.prisma.ofertaMarketplace.update({
      where: { id },
      data: { compradorId: miId, precioOfertado: oferta.precioSolicitado, estatus: 'CON_OFERTA' },
    });
  }

  async cancelar(user: AuthUser, id: string) {
    const oferta = await this.prisma.ofertaMarketplace.findUnique({ where: { id } });
    if (!oferta) throw new NotFoundException('No encontrada');

    const miId = await this.propietarioIdDe(user.id);
    if (user.rol === 'PRODUCTOR' && oferta.vendedorId !== miId) throw new ForbiddenException('Solo el vendedor puede cancelar');

    await this.prisma.ofertaMarketplace.update({ where: { id }, data: { estatus: 'CANCELADA' } });
    return { mensaje: 'Oferta cancelada' };
  }

  async aceptar(user: AuthUser, id: string) {
    const oferta = await this.prisma.ofertaMarketplace.findUnique({
      where: { id },
      include: { animal: true, comprador: { include: { upps: { take: 1 } } } },
    });
    if (!oferta) throw new NotFoundException('Oferta no encontrada');
    if (oferta.estatus !== 'CON_OFERTA') throw new BadRequestException('No hay oferta pendiente');

    const miId = await this.propietarioIdDe(user.id);
    if (user.rol === 'PRODUCTOR' && oferta.vendedorId !== miId) throw new ForbiddenException('Solo el vendedor puede aceptar');
    if (!oferta.comprador?.upps?.[0]) throw new BadRequestException('Comprador no tiene UPP');

    await this.prisma.$transaction([
      this.prisma.ofertaMarketplace.update({ where: { id }, data: { estatus: 'TRANSFERIDA' } }),
      this.prisma.historialArete.create({
        data: {
          animalId: oferta.animalId, tipoArete: 'NACIONAL', numeroArete: oferta.animal.areteNacional,
          accion: 'TRANSFERIDO', motivo: `Venta marketplace $${oferta.precioOfertado || oferta.precioSolicitado}`,
        },
      }),
      this.prisma.animal.update({ where: { id: oferta.animalId }, data: { propietarioId: oferta.compradorId!, uppId: oferta.comprador!.upps[0].id } }),
    ]);

    let advertencia: string | undefined;
    for (const [bTipo, bId] of [['venta', id], ['animal', oferta.animalId]] as const) {
      try {
        await this.blockchain.registrarPorId(bTipo, bId);
      } catch (e) {
        const mensaje = e instanceof Error ? e.message : String(e);
        advertencia = 'Registro blockchain pendiente. Contacte al administrador.';
        console.error(`CRITICO [blockchain] ${bTipo} ${bId}:`, mensaje);
        await this.prisma.logIntegridad.create({
          data: { tipoAlerta: 'SIN_SELLAR', tipoRegistro: bTipo, referenciaId: bId, detalles: `Registro blockchain fallido tras transferencia: ${mensaje}. Requiere registro manual.` },
        }).catch(() => undefined);
      }
    }

    return { mensaje: 'Venta completada. Animal transferido al comprador.', advertencia };
  }
}
