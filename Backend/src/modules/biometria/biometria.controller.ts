import { Controller, Get, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { BiometriaService } from './biometria.service';

// Binarios (PNG) — GraphQL no los modela bien, igual patrón híbrido que Documentos/PDF.
// Ambos endpoints son públicos en el Express viejo (sin authMiddleware).
@Controller('api/biometria')
export class BiometriaController {
  constructor(private readonly service: BiometriaService) {}

  @Get('iris/demo/:animalId')
  async demo(@Param('animalId') animalId: string, @Res() res: Response) {
    const buffer = await this.service.demoImagenBuffer(animalId);
    res.setHeader('Content-Type', 'image/png');
    res.send(buffer);
  }

  @Get('qr/image/:animalId')
  async qrImage(@Param('animalId') animalId: string, @Res() res: Response) {
    const buffer = await this.service.qrImageBuffer(animalId);
    res.setHeader('Content-Type', 'image/png');
    res.send(buffer);
  }
}
