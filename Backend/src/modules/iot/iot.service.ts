import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/decorators/current-user.decorator';
import { CreateLecturaInput } from './dto/create-lectura.input';
import { CreateAlertaIotInput } from './dto/create-alerta.input';

const GEOCERCAS: Record<string, { lat: number; lng: number; radio: number }> = {
  Durango: { lat: 24.0277, lng: -104.6532, radio: 0.01 },
  Canatlán: { lat: 24.5208, lng: -104.7814, radio: 0.015 },
  'Nombre de Dios': { lat: 23.8475, lng: -104.2456, radio: 0.012 },
  'Santiago Papasquiaro': { lat: 25.0442, lng: -105.4194, radio: 0.02 },
};

function haversineMetros(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

@Injectable()
export class IotService {
  constructor(private readonly prisma: PrismaService) {}

  // El módulo IoT es exclusivo de cada PRODUCTOR viendo sus propios animales — a diferencia
  // del resto del sistema (Animales/Eventos/Formularios), ADMIN/SUPER_ADMIN/MVZ NO tienen
  // vista global aquí: no son Propietarios, así que "lo suyo" es nada. Sí conservan acceso a
  // la administración de infraestructura (nodos, simular) por fuera de este filtro.
  private async animalIdsPermitidos(user: AuthUser): Promise<string[] | null> {
    if (user.rol !== 'PRODUCTOR') return [];

    const propietario = await this.prisma.propietario.findFirst({ where: { usuarioId: user.id }, select: { id: true } });
    if (!propietario) return [];

    const animales = await this.prisma.animal.findMany({ where: { propietarioId: propietario.id, activo: true }, select: { id: true } });
    return animales.map((a) => a.id);
  }

  async lecturas(user: AuthUser, limit = 50, animalId?: string) {
    const permitidos = await this.animalIdsPermitidos(user);
    const where: Prisma.LecturaIoTWhereInput = {};

    if (animalId) {
      if (permitidos !== null && !permitidos.includes(animalId)) throw new ForbiddenException('No tienes acceso a ese animal');
      where.animalId = animalId;
    } else if (permitidos !== null) {
      where.animalId = { in: permitidos };
    }

    return this.prisma.lecturaIoT.findMany({
      where, take: limit, orderBy: { timestamp: 'desc' },
      include: { animal: { select: { id: true, areteNacional: true, nombre: true, raza: true } } },
    });
  }

  async crearLectura(input: CreateLecturaInput) {
    let resolvedAnimalId = input.animalId;
    if (!resolvedAnimalId && input.loraNodeId != null) {
      const animal = await this.prisma.animal.findFirst({ where: { loraNodeId: input.loraNodeId } });
      if (!animal) throw new NotFoundException(`Animal con loraNodeId ${input.loraNodeId} no encontrado`);
      resolvedAnimalId = animal.id;
    }
    if (!resolvedAnimalId && input.rfidTag) {
      const animal = await this.prisma.animal.findFirst({ where: { rfidTag: input.rfidTag } });
      if (!animal) throw new NotFoundException(`Animal con rfidTag ${input.rfidTag} no encontrado`);
      resolvedAnimalId = animal.id;
    }
    if (!resolvedAnimalId && input.areteNacional) {
      const animal = await this.prisma.animal.findUnique({ where: { areteNacional: input.areteNacional } });
      if (!animal) throw new NotFoundException(`Animal con areteNacional ${input.areteNacional} no encontrado`);
      resolvedAnimalId = animal.id;
    }
    if (!resolvedAnimalId) throw new BadRequestException('Se requiere animalId, loraNodeId, rfidTag o areteNacional');

    return this.prisma.lecturaIoT.create({
      data: {
        nodoId: input.nodoId, latitud: input.latitud, longitud: input.longitud,
        temperatura: input.temperatura ?? null, rssi: input.rssi ?? null, bateria: input.bateria ?? null,
        ritmoCardiaco: input.ritmoCardiaco ?? null, estres: input.estres ?? null, saturacionO2: input.saturacionO2 ?? null,
        actividad: input.actividad ?? null, animalId: resolvedAnimalId,
      },
    });
  }

  async alertas(user: AuthUser, limit = 50, leida?: boolean, severidad?: string) {
    const permitidos = await this.animalIdsPermitidos(user);
    const where: Prisma.AlertaIoTWhereInput = {};
    if (leida !== undefined) where.leida = leida;
    if (severidad) where.severidad = severidad;
    if (permitidos !== null) where.OR = [{ animalId: { in: permitidos } }, { animalId: null }];

    return this.prisma.alertaIoT.findMany({ where, take: limit, orderBy: { timestamp: 'desc' } });
  }

  crearAlerta(input: CreateAlertaIotInput) {
    return this.prisma.alertaIoT.create({
      data: {
        tipo: input.tipo, mensaje: input.mensaje, severidad: input.severidad ?? 'MEDIA',
        animalId: input.animalId ?? null, nodoId: input.nodoId ?? null,
        valor: input.valor ?? null, umbral: input.umbral ?? null,
      },
    });
  }

  async marcarLeida(id: string) {
    await this.prisma.alertaIoT.update({ where: { id }, data: { leida: true } }).catch((error) => {
      if (error.code === 'P2025') throw new NotFoundException('Alerta no encontrada');
      throw error;
    });
    return { mensaje: 'Alerta marcada como leída' };
  }

  nodos() {
    return this.prisma.nodoIoT.findMany({ orderBy: { nombre: 'asc' } });
  }

  async dashboard(user: AuthUser) {
    const permitidos = await this.animalIdsPermitidos(user);
    const whereAnimales: Prisma.LecturaIoTWhereInput = permitidos !== null ? { animalId: { in: permitidos } } : {};

    const [totalLecturas, alertasNoLeidas, nodosActivos, ultimasLecturas] = await Promise.all([
      this.prisma.lecturaIoT.count({ where: whereAnimales }),
      this.prisma.alertaIoT.count({
        where: permitidos !== null ? { leida: false, OR: [{ animalId: { in: permitidos } }, { animalId: null }] } : { leida: false },
      }),
      this.prisma.nodoIoT.count({ where: { activo: true } }),
      this.prisma.lecturaIoT.findMany({
        where: whereAnimales, take: 10, orderBy: { timestamp: 'desc' },
        include: { animal: { select: { id: true, areteNacional: true, nombre: true } } },
      }),
    ]);

    const tempStats = await this.prisma.lecturaIoT.aggregate({ where: whereAnimales, _avg: { temperatura: true }, _max: { temperatura: true }, _min: { temperatura: true } });

    return {
      totalLecturas, alertasNoLeidas, nodosActivos,
      temperatura: { promedio: tempStats._avg.temperatura, max: tempStats._max.temperatura, min: tempStats._min.temperatura },
      ultimasLecturas,
    };
  }

  async cuarentenaContactos(user: AuthUser, radioMetros = 50, horasAtras = 24) {
    const permitidos = await this.animalIdsPermitidos(user);
    const whereAnimales: Prisma.AnimalWhereInput = { estatusSanitario: 'CUARENTENADO', activo: true };
    if (permitidos !== null) whereAnimales.id = { in: permitidos };

    const animalesCuarentena = await this.prisma.animal.findMany({
      where: whereAnimales,
      select: {
        id: true, areteNacional: true, nombre: true, raza: true,
        upp: { select: { municipio: true } },
        lecturas: { orderBy: { timestamp: 'desc' }, take: 1, select: { latitud: true, longitud: true, timestamp: true } },
      },
    });

    if (animalesCuarentena.length === 0) return [];

    const desde = new Date(Date.now() - horasAtras * 60 * 60 * 1000);
    const lecturasRecientes = await this.prisma.lecturaIoT.findMany({
      where: { timestamp: { gte: desde } },
      select: { animalId: true, latitud: true, longitud: true, timestamp: true, animal: { select: { areteNacional: true, nombre: true, raza: true } } },
      orderBy: { timestamp: 'desc' },
    });

    return animalesCuarentena.map((animalQ) => {
      const ultimaPos = animalQ.lecturas[0];
      if (!ultimaPos) return { animal: animalQ, ultimaPos: null, contactos: [] };

      const contactosMap = new Map<string, { areteNacional: string; nombre: string | null; raza: string; distanciaMin: number; ultimoContacto: Date }>();

      for (const lectura of lecturasRecientes) {
        if (lectura.animalId === animalQ.id) continue;
        const distancia = haversineMetros(ultimaPos.latitud, ultimaPos.longitud, lectura.latitud, lectura.longitud);
        if (distancia <= radioMetros) {
          const prev = contactosMap.get(lectura.animalId);
          if (!prev || distancia < prev.distanciaMin) {
            contactosMap.set(lectura.animalId, {
              areteNacional: lectura.animal.areteNacional, nombre: lectura.animal.nombre, raza: lectura.animal.raza,
              distanciaMin: Math.round(distancia), ultimoContacto: lectura.timestamp,
            });
          }
        }
      }

      const contactos = Array.from(contactosMap.values()).sort((a, b) => a.distanciaMin - b.distanciaMin);

      return {
        animal: { id: animalQ.id, areteNacional: animalQ.areteNacional, nombre: animalQ.nombre, raza: animalQ.raza, municipio: animalQ.upp?.municipio },
        ultimaPos: { latitud: ultimaPos.latitud, longitud: ultimaPos.longitud, timestamp: ultimaPos.timestamp },
        radioMetros, horasAtras, contactos,
      };
    });
  }

  // Última posición conocida de cada animal (vía sus lecturas IoT) + distancia real entre
  // cada par — alimenta el grafo de "qué tan lejos está un animal de otro" en el frontend.
  // No es un mapa georeferenciado: el frontend dibuja un layout de fuerzas donde la distancia
  // visual entre nodos es proporcional a `metros`, no a sus coordenadas reales.
  async mapaDistancias(user: AuthUser) {
    const permitidos = await this.animalIdsPermitidos(user);
    const whereAnimales: Prisma.AnimalWhereInput = { activo: true };
    if (permitidos !== null) whereAnimales.id = { in: permitidos };

    const animales = await this.prisma.animal.findMany({
      where: whereAnimales,
      select: {
        id: true, areteNacional: true, nombre: true,
        lecturas: { orderBy: { timestamp: 'desc' }, take: 1, select: { nodoId: true, latitud: true, longitud: true, timestamp: true } },
      },
    });

    const nodos = animales
      .filter((a) => a.lecturas[0])
      .map((a) => ({
        animalId: a.id, areteNacional: a.areteNacional, nombre: a.nombre,
        nodoId: a.lecturas[0].nodoId, latitud: a.lecturas[0].latitud, longitud: a.lecturas[0].longitud,
        timestamp: a.lecturas[0].timestamp,
      }));

    const pares: { animalAId: string; animalBId: string; metros: number }[] = [];
    for (let i = 0; i < nodos.length; i++) {
      for (let j = i + 1; j < nodos.length; j++) {
        const metros = haversineMetros(nodos[i].latitud, nodos[i].longitud, nodos[j].latitud, nodos[j].longitud);
        pares.push({ animalAId: nodos[i].animalId, animalBId: nodos[j].animalId, metros: Math.round(metros) });
      }
    }

    return { nodos, pares };
  }

  async simular() {
    const animales = await this.prisma.animal.findMany({ where: { activo: true }, include: { upp: { select: { municipio: true, latitud: true, longitud: true } } } });

    const lecturas: Prisma.LecturaIoTCreateManyInput[] = [];
    const alertas: Prisma.AlertaIoTCreateManyInput[] = [];
    const nodoIds = ['ESP32-001', 'ESP32-002', 'LORA-001', 'LORA-002', 'LORA-003'];

    for (const animal of animales) {
      const baseCoords = GEOCERCAS[animal.upp?.municipio || 'Durango'] || GEOCERCAS.Durango;
      const baseLat = animal.upp?.latitud ?? baseCoords.lat;
      const baseLng = animal.upp?.longitud ?? baseCoords.lng;

      const esFiebre = Math.random() < 0.05;
      const temp = esFiebre ? 40.5 + Math.random() * 1.5 : 38.0 + Math.random() * 1.5;
      const fueraGeocerca = Math.random() < 0.03;
      const latVariacion = fueraGeocerca ? Math.random() * 0.05 : Math.random() * baseCoords.radio - baseCoords.radio / 2;
      const lngVariacion = fueraGeocerca ? Math.random() * 0.05 : Math.random() * baseCoords.radio - baseCoords.radio / 2;

      lecturas.push({
        nodoId: nodoIds[Math.floor(Math.random() * nodoIds.length)],
        latitud: baseLat + latVariacion, longitud: baseLng + lngVariacion,
        temperatura: parseFloat(temp.toFixed(1)), rssi: -40 - Math.floor(Math.random() * 80),
        bateria: 20 + Math.random() * 80, animalId: animal.id,
      });

      if (esFiebre) {
        alertas.push({
          tipo: 'TEMPERATURA_ALTA', severidad: temp > 41.5 ? 'CRITICA' : 'ALTA',
          mensaje: `🌡️ ${animal.areteNacional} (${animal.nombre || animal.raza}) registra ${temp.toFixed(1)}°C — posible fiebre`,
          animalId: animal.id, nodoId: nodoIds[0], valor: parseFloat(temp.toFixed(1)), umbral: 40.0,
        });
      }
      if (fueraGeocerca) {
        alertas.push({
          tipo: 'FUERA_GEOCERCA', severidad: 'ALTA',
          mensaje: `📍 ${animal.areteNacional} (${animal.nombre || animal.raza}) detectado fuera de geocerca en ${animal.upp?.municipio}`,
          animalId: animal.id, nodoId: nodoIds[1],
        });
      }
      if (animal.estatusSanitario === 'CUARENTENADO') {
        alertas.push({ tipo: 'ANIMAL_CUARENTENADO', severidad: 'ALTA', mensaje: `⚠️ ${animal.areteNacional} está en CUARENTENA — monitoreo activo`, animalId: animal.id, nodoId: nodoIds[0] });
      }
    }

    if (Math.random() < 0.2) {
      alertas.push({
        tipo: 'BATERIA_BAJA', severidad: 'MEDIA',
        mensaje: `🔋 Nodo ESP32-002 con batería al ${(5 + Math.random() * 10).toFixed(0)}%`,
        nodoId: 'ESP32-002', valor: 8, umbral: 20,
      });
    }

    const [lecResult] = await Promise.all([
      this.prisma.lecturaIoT.createMany({ data: lecturas }),
      alertas.length > 0 ? this.prisma.alertaIoT.createMany({ data: alertas }) : Promise.resolve({ count: 0 }),
    ]);

    for (const nId of nodoIds) {
      const nodoExistente = await this.prisma.nodoIoT.findFirst({ where: { nodoId: nId } });
      if (nodoExistente) {
        await this.prisma.nodoIoT.update({ where: { id: nodoExistente.id }, data: { ultimaConexion: new Date(), bateria: parseFloat((20 + Math.random() * 80).toFixed(1)) } });
      } else {
        await this.prisma.nodoIoT.create({
          data: { nodoId: nId, nombre: nId, tipo: nId.startsWith('ESP') ? 'ESP32' : 'LORA', bateria: parseFloat((80 + Math.random() * 20).toFixed(1)), activo: true, ultimaConexion: new Date() },
        });
      }
    }

    return { mensaje: `Simulación completada: ${lecResult.count} lecturas, ${alertas.length} alertas generadas`, lecturas: lecResult.count, alertas: alertas.length };
  }
}
