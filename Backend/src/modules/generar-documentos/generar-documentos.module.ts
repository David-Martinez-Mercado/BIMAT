import { Module } from '@nestjs/common';
import { GenerarDocumentosController } from './generar-documentos.controller';
import { GenerarDocumentosService } from './generar-documentos.service';
import { PdfRendererService } from './pdf-renderer.service';

@Module({
  controllers: [GenerarDocumentosController],
  providers: [GenerarDocumentosService, PdfRendererService],
})
export class GenerarDocumentosModule {}
