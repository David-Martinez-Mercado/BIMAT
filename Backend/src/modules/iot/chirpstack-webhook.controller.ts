import { Body, Controller, Get, Post, Headers, UnauthorizedException, Logger } from '@nestjs/common';
import { IotService } from './iot.service';

interface ChirpStackUplink {
  deviceInfo?: {
    deviceName?: string;
    devEui?: string;
    tags?: Record<string, string>;
  };
  rxInfo?: Array<{ rssi?: number; snr?: number }>;
  fPort?: number;
  data?: string;   // payload base64
  time?: string;
}

// ─── Formato MESH (nuevo): byte[0] = count, luego count × MeshPacket de 10 bytes ───
// MeshPacket (10 bytes):
//   [0-1] packet_id  (uint16 LE)
//   [2]   cow_id     (1-255)
//   [3]   hop_count
//   [4]   temp_x2    (°C × 2)
//   [5]   hr_d2      (BPM / 2)
//   [6]   spo2       (%)
//   [7]   stress     (0-100)
//   [8]   activity   (0=reposo 1=camina 2=come 3=corre)
//   [9]   battery    (%)
//
// Formato LEGACY (6 bytes): [temp_x2, hr_d2, spo2, stress, activity, battery]
// El backend detecta el formato por la longitud del buffer.

const ACTIVITY = ['reposo', 'caminando', 'comiendo', 'corriendo'] as const;

function parseMeshPayload(b64: string) {
  const buf = Buffer.from(b64, 'base64');
  const PACKET_SIZE = 10;

  // Formato mesh: primer byte = cantidad de paquetes
  if (buf.length >= 2 && buf[0] > 0 && buf.length === 1 + buf[0] * PACKET_SIZE) {
    const count = buf[0];
    const packets: Array<{
      packetId: number; cowId: number; hopCount: number;
      temperatura: number; ritmoCardiaco: number; saturacionO2: number;
      estres: number; actividad: string; bateria: number;
    }> = [];

    for (let i = 0; i < count; i++) {
      const off = 1 + i * PACKET_SIZE;
      const packetId = buf.readUInt16LE(off);
      packets.push({
        packetId,
        cowId:         buf[off + 2],
        hopCount:      buf[off + 3],
        temperatura:   buf[off + 4] / 2,
        ritmoCardiaco: buf[off + 5] * 2,
        saturacionO2:  buf[off + 6],
        estres:        buf[off + 7],
        actividad:     ACTIVITY[buf[off + 8]] ?? 'reposo',
        bateria:       buf[off + 9],
      });
    }
    return { format: 'mesh' as const, packets };
  }

  // Formato legacy (6 bytes directos del nodo)
  if (buf.length >= 6) {
    return {
      format: 'legacy' as const,
      packets: [{
        packetId:      0,
        cowId:         0,
        hopCount:      0,
        temperatura:   buf[0] / 2,
        ritmoCardiaco: buf[1] * 2,
        saturacionO2:  buf[2],
        estres:        buf[3],
        actividad:     ACTIVITY[buf[4]] ?? 'reposo',
        bateria:       buf[5],
      }],
    };
  }

  return null;
}

@Controller('api/iot')
export class ChirpStackWebhookController {
  private readonly logger = new Logger(ChirpStackWebhookController.name);

  constructor(private readonly service: IotService) {}

  @Get('chirpstack-uplink')
  healthCheck() {
    return { ok: true };
  }

  // ChirpStack → POST /api/iot/chirpstack-uplink
  // Header: Authorization: Bearer <CHIRPSTACK_WEBHOOK_SECRET>
  @Post('chirpstack-uplink')
  async recibirUplink(
    @Body() body: ChirpStackUplink,
    @Headers('authorization') auth: string,
  ) {
    const expectedToken = process.env.CHIRPSTACK_WEBHOOK_SECRET || 'siggan-webhook-2026';
    if (auth !== `Bearer ${expectedToken}`) {
      throw new UnauthorizedException('Token de webhook inválido');
    }

    const devEui = body.deviceInfo?.devEui ?? 'desconocido';
    const rssi   = body.rxInfo?.[0]?.rssi ?? undefined;

    if (!body.data) {
      this.logger.warn(`Uplink sin payload de ${devEui}`);
      return { ok: false, motivo: 'sin payload' };
    }

    const parsed = parseMeshPayload(body.data);
    if (!parsed) {
      this.logger.warn(`Payload inválido de ${devEui}: ${body.data}`);
      return { ok: false, motivo: 'payload inválido' };
    }

    const results: Array<{ cowId: number; ok: boolean; lecturaId?: string; motivo?: string }> = [];

    for (const pkt of parsed.packets) {
      // Identificar el animal:
      // - Formato mesh: loraNodeId = pkt.cowId (número programado en el dispositivo)
      // - Formato legacy: usar tags de ChirpStack (rfidTag / arete)
      let loraNodeId: number | undefined;
      let rfidTag: string | undefined;
      let areteNacional: string | undefined;
      let cowLabel: string;

      if (parsed.format === 'mesh' && pkt.cowId > 0) {
        loraNodeId = pkt.cowId;
        cowLabel   = `LoRa-${pkt.cowId}`;
      } else {
        rfidTag       = body.deviceInfo?.tags?.rfidTag;
        areteNacional = body.deviceInfo?.tags?.arete;
        cowLabel      = devEui.slice(-4).toUpperCase();
      }

      const nodoId = `LORA-${devEui.slice(-4).toUpperCase()}`;

      this.logger.log(
        `Uplink ${parsed.format} devEUI=${devEui} ${cowLabel} ` +
        `hop=${pkt.hopCount} T=${pkt.temperatura}°C HR=${pkt.ritmoCardiaco}`,
      );

      try {
        const lectura = await this.service.crearLectura({
          loraNodeId,
          rfidTag:       loraNodeId ? undefined : rfidTag,
          areteNacional: loraNodeId || rfidTag ? undefined : areteNacional,
          nodoId,
          latitud:       0,
          longitud:      0,
          temperatura:   pkt.temperatura,
          rssi,
          bateria:       pkt.bateria,
          ritmoCardiaco: pkt.ritmoCardiaco,
          estres:        pkt.estres,
          saturacionO2:  pkt.saturacionO2,
          actividad:     pkt.actividad,
        });
        results.push({ cowId: pkt.cowId, ok: true, lecturaId: lectura.id });
      } catch (e: any) {
        this.logger.error(`Error guardando ${cowLabel} (${devEui}): ${e.message}`);
        results.push({ cowId: pkt.cowId, ok: false, motivo: e.message });
      }
    }

    const allOk = results.every(r => r.ok);
    return { ok: allOk, format: parsed.format, results };
  }
}
