import { Router, Response } from 'express';
import prisma from '../config/database';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authMiddleware);

// Coordenadas base de UPPs en Durango para simular GPS
const GEOCERCAS: Record<string, { lat: number; lng: number; radio: number }> = {
  'Durango':              { lat: 24.0277, lng: -104.6532, radio: 0.01  },
  'Canatlán':             { lat: 24.5208, lng: -104.7814, radio: 0.015 },
  'Nombre de Dios':       { lat: 23.8475, lng: -104.2456, radio: 0.012 },
  'Santiago Papasquiaro': { lat: 25.0442, lng: -105.4194, radio: 0.02  },
};

// Haversine: distancia en metros entre dos coordenadas
function haversineMetros(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Helper: obtiene los IDs de animales que el usuario puede ver
async function getAnimalIdsPermitidos(req: AuthRequest): Promise<string[] | null> {
  const rol = req.userRol;
  if (rol === 'ADMIN' || rol === 'SUPER_ADMIN' || rol === 'MVZ') return null; // null = todos

  // PRODUCTOR: solo sus propios animales
  const propietario = await prisma.propietario.findFirst({
    where: { usuarioId: req.userId },
    select: { id: true },
  });
  if (!propietario) return [];

  const animales = await prisma.animal.findMany({
    where: { propietarioId: propietario.id, activo: true },
    select: { id: true },
  });
  return animales.map(a => a.id);
}

// GET /api/iot/lecturas - Lecturas recientes (filtradas por rol)
router.get('/lecturas', async (req: AuthRequest, res: Response) => {
  try {
    const { animalId, limit = '50' } = req.query;
    const animalIdsPermitidos = await getAnimalIdsPermitidos(req);

    const where: any = {};
    if (animalId) {
      // Verificar que el animal pedido está dentro de los permitidos
      if (animalIdsPermitidos !== null && !animalIdsPermitidos.includes(animalId as string)) {
        res.status(403).json({ error: 'No tienes acceso a ese animal' });
        return;
      }
      where.animalId = animalId as string;
    } else if (animalIdsPermitidos !== null) {
      where.animalId = { in: animalIdsPermitidos };
    }

    const lecturas = await prisma.lecturaIoT.findMany({
      where,
      take: parseInt(limit as string),
      include: {
        animal: {
          select: { id: true, areteNacional: true, nombre: true, raza: true, upp: { select: { municipio: true } } },
        },
      },
      orderBy: { timestamp: 'desc' },
    });
    res.json(lecturas);
  } catch (error) { console.error(error); res.status(500).json({ error: 'Error' }); }
});

// POST /api/iot/lecturas - Recibir lectura de sensor físico / simulador
router.post('/lecturas', async (req: AuthRequest, res: Response) => {
  try {
    const { animalId, rfidTag, areteNacional, nodoId, latitud, longitud, temperatura, rssi, bateria } = req.body;

    if (!nodoId || latitud === undefined || longitud === undefined) {
      res.status(400).json({ error: 'nodoId, latitud y longitud son requeridos' });
      return;
    }

    let resolvedAnimalId = animalId;
    if (!resolvedAnimalId && rfidTag) {
      const animal = await prisma.animal.findFirst({ where: { rfidTag } });
      if (!animal) { res.status(404).json({ error: `Animal con rfidTag ${rfidTag} no encontrado` }); return; }
      resolvedAnimalId = animal.id;
    }
    if (!resolvedAnimalId && areteNacional) {
      const animal = await prisma.animal.findUnique({ where: { areteNacional } });
      if (!animal) { res.status(404).json({ error: `Animal con areteNacional ${areteNacional} no encontrado` }); return; }
      resolvedAnimalId = animal.id;
    }
    if (!resolvedAnimalId) {
      res.status(400).json({ error: 'Se requiere animalId, rfidTag o areteNacional' });
      return;
    }

    const { ritmoCardiaco, estres, saturacionO2, actividad } = req.body;

    const lectura = await prisma.lecturaIoT.create({
      data: {
        nodoId,
        latitud:      parseFloat(latitud),
        longitud:     parseFloat(longitud),
        temperatura:  temperatura   !== undefined ? parseFloat(temperatura)  : null,
        rssi:         rssi          !== undefined ? parseInt(rssi)           : null,
        bateria:      bateria       !== undefined ? parseFloat(bateria)      : null,
        ritmoCardiaco: ritmoCardiaco !== undefined ? parseInt(ritmoCardiaco) : null,
        estres:       estres        !== undefined ? parseInt(estres)         : null,
        saturacionO2: saturacionO2  !== undefined ? parseFloat(saturacionO2) : null,
        actividad:    actividad     ?? null,
        animalId:     resolvedAnimalId,
      },
    });
    res.status(201).json(lectura);
  } catch (error) { console.error(error); res.status(500).json({ error: 'Error al guardar lectura' }); }
});

// GET /api/iot/alertas - Alertas (filtradas por rol)
router.get('/alertas', async (req: AuthRequest, res: Response) => {
  try {
    const { leida, severidad, limit = '50' } = req.query;
    const animalIdsPermitidos = await getAnimalIdsPermitidos(req);

    const where: any = {};
    if (leida !== undefined) where.leida = leida === 'true';
    if (severidad) where.severidad = severidad as string;

    // PRODUCTOR: solo alertas de sus animales (o alertas de sistema sin animalId)
    if (animalIdsPermitidos !== null) {
      where.OR = [
        { animalId: { in: animalIdsPermitidos } },
        { animalId: null },
      ];
    }

    const alertas = await prisma.alertaIoT.findMany({
      where,
      take: parseInt(limit as string),
      orderBy: { timestamp: 'desc' },
    });
    res.json(alertas);
  } catch (error) { console.error(error); res.status(500).json({ error: 'Error' }); }
});

// POST /api/iot/alertas - Crear alerta desde sensor físico / simulador
router.post('/alertas', async (req: AuthRequest, res: Response) => {
  try {
    const { tipo, mensaje, severidad, animalId, nodoId, valor, umbral } = req.body;

    if (!tipo || !mensaje) {
      res.status(400).json({ error: 'tipo y mensaje son requeridos' });
      return;
    }

    const alerta = await prisma.alertaIoT.create({
      data: {
        tipo,
        mensaje,
        severidad: severidad ?? 'MEDIA',
        animalId:  animalId  ?? null,
        nodoId:    nodoId    ?? null,
        valor:     valor     !== undefined ? parseFloat(valor)  : null,
        umbral:    umbral    !== undefined ? parseFloat(umbral) : null,
      },
    });
    res.status(201).json(alerta);
  } catch (error) { console.error(error); res.status(500).json({ error: 'Error al crear alerta' }); }
});

// PUT /api/iot/alertas/:id/leer
router.put('/alertas/:id/leer', async (req: AuthRequest, res: Response) => {
  try {
    await prisma.alertaIoT.update({ where: { id: req.params.id }, data: { leida: true } });
    res.json({ message: 'Alerta marcada como leída' });
  } catch (error) { console.error(error); res.status(500).json({ error: 'Error' }); }
});

// GET /api/iot/nodos - Nodos IoT
router.get('/nodos', async (req: AuthRequest, res: Response) => {
  try {
    const nodos = await prisma.nodoIoT.findMany({ orderBy: { nombre: 'asc' } });
    res.json(nodos);
  } catch (error) { console.error(error); res.status(500).json({ error: 'Error' }); }
});

// GET /api/iot/dashboard - Resumen IoT (filtrado por rol)
router.get('/dashboard', async (req: AuthRequest, res: Response) => {
  try {
    const animalIdsPermitidos = await getAnimalIdsPermitidos(req);
    const whereAnimales = animalIdsPermitidos !== null ? { animalId: { in: animalIdsPermitidos } } : {};

    const [totalLecturas, alertasNoLeidas, nodosActivos, ultimasLecturas] = await Promise.all([
      prisma.lecturaIoT.count({ where: whereAnimales }),
      prisma.alertaIoT.count({
        where: animalIdsPermitidos !== null
          ? { leida: false, OR: [{ animalId: { in: animalIdsPermitidos } }, { animalId: null }] }
          : { leida: false },
      }),
      prisma.nodoIoT.count({ where: { activo: true } }),
      prisma.lecturaIoT.findMany({
        where: whereAnimales,
        take: 10,
        orderBy: { timestamp: 'desc' },
        include: { animal: { select: { areteNacional: true, nombre: true } } },
      }),
    ]);

    const tempStats = await prisma.lecturaIoT.aggregate({
      where: whereAnimales,
      _avg: { temperatura: true },
      _max: { temperatura: true },
      _min: { temperatura: true },
    });

    res.json({
      totalLecturas, alertasNoLeidas, nodosActivos,
      temperatura: {
        promedio: tempStats._avg.temperatura,
        max:      tempStats._max.temperatura,
        min:      tempStats._min.temperatura,
      },
      ultimasLecturas,
    });
  } catch (error) { console.error(error); res.status(500).json({ error: 'Error' }); }
});

// GET /api/iot/cuarentena-contactos - Animales que han estado cerca de animales en cuarentena
// Devuelve animales en cuarentena con sus contactos cercanos (últimas 24h, radio 50m)
router.get('/cuarentena-contactos', async (req: AuthRequest, res: Response) => {
  try {
    const radioMetros  = parseInt(req.query.radio  as string) || 50;   // metros
    const horasAtras   = parseInt(req.query.horas  as string) || 24;   // horas hacia atrás
    const animalIdsPermitidos = await getAnimalIdsPermitidos(req);

    // 1. Animales en cuarentena
    const whereAnimales: any = { estatusSanitario: 'CUARENTENADO', activo: true };
    if (animalIdsPermitidos !== null) whereAnimales.id = { in: animalIdsPermitidos };

    const animalesCuarentena = await prisma.animal.findMany({
      where: whereAnimales,
      select: {
        id: true, areteNacional: true, nombre: true, raza: true,
        upp: { select: { municipio: true } },
        lecturas: {
          orderBy: { timestamp: 'desc' },
          take: 1,
          select: { latitud: true, longitud: true, timestamp: true },
        },
      },
    });

    if (animalesCuarentena.length === 0) {
      res.json([]);
      return;
    }

    // 2. Lecturas recientes de TODOS los animales (ventana de tiempo)
    const desde = new Date(Date.now() - horasAtras * 60 * 60 * 1000);
    const lecturasRecientes = await prisma.lecturaIoT.findMany({
      where: { timestamp: { gte: desde } },
      select: {
        animalId: true, latitud: true, longitud: true, timestamp: true,
        animal: { select: { areteNacional: true, nombre: true, raza: true } },
      },
      orderBy: { timestamp: 'desc' },
    });

    // 3. Para cada animal en cuarentena, buscar cuáles otros estuvieron cerca
    const resultado = animalesCuarentena.map(animalQ => {
      const ultimaPos = animalQ.lecturas[0];
      if (!ultimaPos) return { animal: animalQ, ultimaPos: null, contactos: [] };

      // Agrupar lecturas por animal y encontrar las que estuvieron dentro del radio
      const contactosMap = new Map<string, { areteNacional: string; nombre: string | null; raza: string; distanciaMin: number; ultimoContacto: Date }>();

      for (const lectura of lecturasRecientes) {
        if (lectura.animalId === animalQ.id) continue; // saltar al propio animal
        const distancia = haversineMetros(ultimaPos.latitud, ultimaPos.longitud, lectura.latitud, lectura.longitud);
        if (distancia <= radioMetros) {
          const prev = contactosMap.get(lectura.animalId);
          if (!prev || distancia < prev.distanciaMin) {
            contactosMap.set(lectura.animalId, {
              areteNacional: lectura.animal.areteNacional,
              nombre:        lectura.animal.nombre,
              raza:          lectura.animal.raza,
              distanciaMin:  Math.round(distancia),
              ultimoContacto: new Date(lectura.timestamp),
            });
          }
        }
      }

      const contactos = Array.from(contactosMap.values())
        .sort((a, b) => a.distanciaMin - b.distanciaMin);

      return {
        animal: {
          id:            animalQ.id,
          areteNacional: animalQ.areteNacional,
          nombre:        animalQ.nombre,
          raza:          animalQ.raza,
          municipio:     animalQ.upp?.municipio,
        },
        ultimaPos: {
          latitud:   ultimaPos.latitud,
          longitud:  ultimaPos.longitud,
          timestamp: ultimaPos.timestamp,
        },
        radioMetros,
        horasAtras,
        contactos,
      };
    });

    res.json(resultado);
  } catch (error) { console.error(error); res.status(500).json({ error: 'Error al obtener contactos de cuarentena' }); }
});

// POST /api/iot/simular - Simular lecturas de todos los animales (solo ADMIN)
router.post('/simular', async (req: AuthRequest, res: Response) => {
  try {
    if (req.userRol !== 'ADMIN' && req.userRol !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Solo admin puede simular' });
      return;
    }

    const animales = await prisma.animal.findMany({
      where: { activo: true },
      include: { upp: { select: { municipio: true, latitud: true, longitud: true } } },
    });

    const lecturas: any[] = [];
    const alertas:  any[] = [];
    const nodoIds = ['ESP32-001', 'ESP32-002', 'LORA-001', 'LORA-002', 'LORA-003'];

    for (const animal of animales) {
      const baseCoords = GEOCERCAS[animal.upp?.municipio || 'Durango'] || GEOCERCAS['Durango'];
      const baseLat = animal.upp?.latitud ?? baseCoords.lat;
      const baseLng = animal.upp?.longitud ?? baseCoords.lng;

      const esFiebre    = Math.random() < 0.05;
      const temp        = esFiebre ? 40.5 + Math.random() * 1.5 : 38.0 + Math.random() * 1.5;
      const fueraGeocerca = Math.random() < 0.03;
      const latVariacion  = fueraGeocerca
        ? Math.random() * 0.05
        : Math.random() * baseCoords.radio - baseCoords.radio / 2;
      const lngVariacion  = fueraGeocerca
        ? Math.random() * 0.05
        : Math.random() * baseCoords.radio - baseCoords.radio / 2;

      lecturas.push({
        nodoId:      nodoIds[Math.floor(Math.random() * nodoIds.length)],
        latitud:     baseLat + latVariacion,
        longitud:    baseLng + lngVariacion,
        temperatura: parseFloat(temp.toFixed(1)),
        rssi:        -40 - Math.floor(Math.random() * 80),
        bateria:     20 + Math.random() * 80,
        animalId:    animal.id,
      });

      if (esFiebre) {
        alertas.push({
          tipo:      'TEMPERATURA_ALTA',
          severidad: temp > 41.5 ? 'CRITICA' : 'ALTA',
          mensaje:   `🌡️ ${animal.areteNacional} (${animal.nombre || animal.raza}) registra ${temp.toFixed(1)}°C — posible fiebre`,
          animalId:  animal.id,
          nodoId:    nodoIds[0],
          valor:     parseFloat(temp.toFixed(1)),
          umbral:    40.0,
        });
      }
      if (fueraGeocerca) {
        alertas.push({
          tipo:      'FUERA_GEOCERCA',
          severidad: 'ALTA',
          mensaje:   `📍 ${animal.areteNacional} (${animal.nombre || animal.raza}) detectado fuera de geocerca en ${animal.upp?.municipio}`,
          animalId:  animal.id,
          nodoId:    nodoIds[1],
        });
      }

      // Alerta automática si el animal está en cuarentena y tiene posición GPS (para activar detección)
      if (animal.estatusSanitario === 'CUARENTENADO') {
        alertas.push({
          tipo:      'ANIMAL_CUARENTENADO',
          severidad: 'ALTA',
          mensaje:   `⚠️ ${animal.areteNacional} está en CUARENTENA — monitoreo activo`,
          animalId:  animal.id,
          nodoId:    nodoIds[0],
        });
      }
    }

    if (Math.random() < 0.2) {
      alertas.push({
        tipo:      'BATERIA_BAJA',
        severidad: 'MEDIA',
        mensaje:   `🔋 Nodo ESP32-002 con batería al ${(5 + Math.random() * 10).toFixed(0)}%`,
        nodoId:    'ESP32-002',
        valor:     8,
        umbral:    20,
      });
    }

    const [lecResult] = await Promise.all([
      prisma.lecturaIoT.createMany({ data: lecturas }),
      alertas.length > 0
        ? prisma.alertaIoT.createMany({ data: alertas })
        : Promise.resolve({ count: 0 }),
    ]);

    // Actualizar/crear nodos
    for (const nId of nodoIds) {
      const nodoExistente = await prisma.nodoIoT.findFirst({ where: { nodoId: nId } });
      if (nodoExistente) {
        await prisma.nodoIoT.update({
          where: { id: nodoExistente.id },
          data:  { ultimaConexion: new Date(), bateria: parseFloat((20 + Math.random() * 80).toFixed(1)) },
        });
      } else {
        await prisma.nodoIoT.create({
          data: {
            nodoId:        nId,
            nombre:        nId,
            tipo:          nId.startsWith('ESP') ? 'ESP32' : 'LORA',
            bateria:       parseFloat((80 + Math.random() * 20).toFixed(1)),
            activo:        true,
            ultimaConexion: new Date(),
          },
        });
      }
    }

    res.json({
      message:  `Simulación completada: ${lecResult.count} lecturas, ${alertas.length} alertas generadas`,
      lecturas: lecResult.count,
      alertas:  alertas.length,
    });
  } catch (error) { console.error(error); res.status(500).json({ error: 'Error al simular' }); }
});

export default router;
