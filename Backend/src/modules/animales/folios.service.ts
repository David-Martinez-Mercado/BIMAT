import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';

// Port de Backend/src/services/folios.ts (solo las funciones realmente usadas por
// animales.ts — generarAreteExportacion estaba importada en el original pero nunca
// se llamaba, así que no se porta).
@Injectable()
export class FoliosService {
  constructor(private readonly prisma: PrismaService) {}

  async generarAreteNacional(): Promise<string> {
    const ultimo = await this.prisma.animal.findFirst({ orderBy: { areteNacional: 'desc' }, select: { areteNacional: true } });
    let siguiente = 1;
    if (ultimo?.areteNacional) {
      const num = parseInt(ultimo.areteNacional.replace(/\D/g, ''));
      if (!isNaN(num)) siguiente = num + 1;
    }
    return `MX10${String(siguiente).padStart(7, '0')}`;
  }

  async generarRFIDTag(): Promise<string> {
    return `RFID-${randomUUID()}`;
  }
}
