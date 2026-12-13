import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { RegistroReproductivo as RegistroReproductivoPrisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/decorators/current-user.decorator';
import { CreateRegistroReproductivoInput } from './dto/create-registro-reproductivo.input';
import { PesoService } from './peso.service';
import { EstadoReproductivo, EstadoReproductivoResult } from './types/estado-reproductivo.object-type';

const REGISTRADO_POR_RESUMEN = { select: { id: true, nombre: true, apellidos: true } } as const;

export const DURACION_GESTACION_DIAS = 283;
export const CICLO_ESTRAL_DIAS = 21;
export const DIAS_ABIERTOS_OBJETIVO = 100;

const SERVICIOS: RegistroReproductivoPrisma['tipo'][] = ['CELO_DETECTADO', 'MONTA_NATURAL', 'INSEMINACION_ARTIFICIAL'];

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function diffDays(a: Date, b: Date): number {
  return Math.floor((a.getTime() - b.getTime()) / 86400000);
}

// Deliberadamente SIN BlockchainService: datos autoreportados por el productor,
// no verificados — no se registran en BlockchainSimulada.
@Injectable()
export class ReproduccionService {
  constructor(private readonly prisma: PrismaService, private readonly acceso: PesoService) {}

  async findAll(user: AuthUser, animalId: string) {
    await this.acceso.assertAccesoAnimal(user, animalId);
    return this.prisma.registroReproductivo.findMany({
      where: { animalId, activo: true },
      include: { registradoPor: REGISTRADO_POR_RESUMEN },
      orderBy: { fecha: 'desc' },
    });
  }

  async registrar(user: AuthUser, input: CreateRegistroReproductivoInput) {
    await this.acceso.assertAccesoAnimal(user, input.animalId);

    return this.prisma.registroReproductivo.create({
      data: { ...input, fecha: new Date(input.fecha), registradoPorId: user.id },
      include: { registradoPor: REGISTRADO_POR_RESUMEN },
    });
  }

  async anular(user: AuthUser, id: string) {
    const registro = await this.prisma.registroReproductivo.findUnique({ where: { id } });
    if (!registro) throw new NotFoundException('Registro no encontrado');

    await this.acceso.assertAccesoAnimal(user, registro.animalId);
    if (registro.registradoPorId !== user.id && !['ADMIN', 'MVZ', 'SUPER_ADMIN'].includes(user.rol)) {
      throw new ForbiddenException('No puedes anular un registro que no capturaste');
    }

    await this.prisma.registroReproductivo.update({ where: { id }, data: { activo: false } });
    return { mensaje: 'Registro reproductivo anulado' };
  }

  async estadoReproductivo(user: AuthUser, animalId: string): Promise<EstadoReproductivoResult | null> {
    const animal = await this.acceso.assertAccesoAnimal(user, animalId);
    if (animal.sexo === 'MACHO') return null;

    const eventos = await this.prisma.registroReproductivo.findMany({
      where: { animalId, activo: true },
      orderBy: { fecha: 'desc' },
    });

    return this.calcular(animalId, eventos);
  }

  // Extraído para poder probarlo/reutilizarlo sin ir a la base de datos.
  calcular(animalId: string, eventos: RegistroReproductivoPrisma[]): EstadoReproductivoResult {
    const ultimoParto = eventos.find((e) => e.tipo === 'PARTO') ?? null;
    const ultimoAborto = eventos.find((e) => e.tipo === 'ABORTO') ?? null;
    const ultimoSecado = eventos.find((e) => e.tipo === 'SECADO') ?? null;

    const cotaInferior = ultimoParto?.fecha ?? null;

    const ultimaConcepcion = eventos.find(
      (e) => e.tipo === 'DIAGNOSTICO_GESTACION_POSITIVO' && (!cotaInferior || e.fecha > cotaInferior),
    ) ?? null;

    const abortoInvalidaConcepcion =
      ultimaConcepcion && ultimoAborto && ultimoAborto.fecha > ultimaConcepcion.fecha;
    const partoPosteriorAConcepcion =
      ultimaConcepcion && ultimoParto && ultimoParto.fecha > ultimaConcepcion.fecha;

    const concepcionVigente =
      ultimaConcepcion && !abortoInvalidaConcepcion && !partoPosteriorAConcepcion ? ultimaConcepcion : null;

    const ultimoServicio = eventos.find(
      (e) => SERVICIOS.includes(e.tipo) && (!cotaInferior || e.fecha > cotaInferior),
    ) ?? null;

    const hoy = new Date();

    // días abiertos
    let diasAbiertos: number | null = null;
    if (concepcionVigente && cotaInferior) {
      diasAbiertos = diffDays(concepcionVigente.fecha, cotaInferior);
    } else if (concepcionVigente) {
      diasAbiertos = diffDays(concepcionVigente.fecha, cotaInferior ?? concepcionVigente.fecha);
    } else if (ultimoParto) {
      diasAbiertos = diffDays(hoy, ultimoParto.fecha);
    }

    // fecha probable de parto — solo con diagnóstico positivo vigente
    const fechaProbableParto = concepcionVigente ? addDays(concepcionVigente.fecha, DURACION_GESTACION_DIAS) : null;

    // próximo celo esperado — solo si no está preñada
    const proximoCeloEsperado =
      !concepcionVigente && ultimoServicio ? addDays(ultimoServicio.fecha, CICLO_ESTRAL_DIAS) : null;

    // estado reproductivo, en orden de prioridad
    let estado: EstadoReproductivo;
    const diasParaParir = fechaProbableParto ? diffDays(fechaProbableParto, hoy) : null;

    if (fechaProbableParto && diasParaParir !== null && diasParaParir <= 21) {
      estado = EstadoReproductivo.PROXIMA_A_PARIR;
    } else if (fechaProbableParto) {
      estado = EstadoReproductivo.GESTANTE;
    } else if (ultimoSecado && (!ultimoParto || ultimoSecado.fecha > ultimoParto.fecha)) {
      estado = EstadoReproductivo.SECA;
    } else if (ultimoServicio) {
      estado = EstadoReproductivo.SERVIDA;
    } else if (proximoCeloEsperado && Math.abs(diffDays(proximoCeloEsperado, hoy)) <= 3) {
      estado = EstadoReproductivo.EN_CELO_ESPERADO;
    } else {
      estado = EstadoReproductivo.VACIA;
    }

    return { animalId, estadoReproductivo: estado, diasAbiertos, fechaProbableParto, proximoCeloEsperado };
  }
}
