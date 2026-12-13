import { BadRequestException, Body, Controller, Param, Post, Res, UseGuards, Get } from '@nestjs/common';
import type { Response } from 'express';
import { SessionGuard } from '../../auth/guards/session.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser, AuthUser } from '../../auth/decorators/current-user.decorator';
import { GenerarDocumentosService } from './generar-documentos.service';
import { enviarPDF } from './template.helper';

// Port REST puro de routes/generarDocumentos.ts — todos los endpoints generan binarios
// (PDF) o, en el flujo de firma MVZ, JSON simple. Igual que Documentos/Formularios-PDF.
@Controller('api/generar-documentos')
@UseGuards(SessionGuard)
export class GenerarDocumentosController {
  constructor(private readonly service: GenerarDocumentosService) {}

  @Get('mvz-lista')
  mvzLista() {
    return this.service.mvzLista();
  }

  @Post('acta-nacimiento')
  async actaNacimiento(
    @CurrentUser() user: AuthUser,
    @Body('animalId') animalId: string,
    @Body('testigo') testigo: string | undefined,
    @Body('observaciones') observaciones: string | undefined,
    @Body('mvzUsuarioId') mvzUsuarioId: string | undefined,
    @Res() res: Response,
  ) {
    if (!animalId) throw new BadRequestException('Se requiere animalId');
    const resultado = await this.service.actaNacimiento(user, animalId, testigo, observaciones, mvzUsuarioId);
    if (resultado.modo === 'pendiente') {
      res.json({ message: resultado.mensaje, formularioId: resultado.formularioId, folio: resultado.folio });
    } else {
      enviarPDF(res, resultado.pdfBuffer, resultado.nombreArchivo);
    }
  }

  @Post('acta-nacimiento/:formularioId/aprobar')
  async actaNacimientoAprobar(@CurrentUser() user: AuthUser, @Param('formularioId') formularioId: string, @Res() res: Response) {
    const { pdfBuffer, nombreArchivo } = await this.service.actaNacimientoAprobar(user, formularioId);
    enviarPDF(res, pdfBuffer, nombreArchivo);
  }

  @Post('acta-nacimiento/:formularioId/reimprimir')
  async actaNacimientoReimprimir(@CurrentUser() user: AuthUser, @Param('formularioId') formularioId: string, @Res() res: Response) {
    const { pdfBuffer, nombreArchivo } = await this.service.actaNacimientoReimprimir(user, formularioId);
    enviarPDF(res, pdfBuffer, nombreArchivo);
  }

  @Post('compraventa-firmada/:formularioId')
  async compraventaFirmada(@CurrentUser() user: AuthUser, @Param('formularioId') formularioId: string, @Res() res: Response) {
    const { pdfBuffer, nombreArchivo } = await this.service.compraventaFirmada(user, formularioId);
    enviarPDF(res, pdfBuffer, nombreArchivo);
  }

  @Post('compraventa')
  async compraventa(
    @Body('animalId') animalId: string,
    @Body('compradorId') compradorId: string,
    @Body('datos_contrato') datosContrato: Record<string, string> | undefined,
    @Res() res: Response,
  ) {
    if (!animalId || !compradorId) throw new BadRequestException('Se requieren animalId y compradorId');
    const { pdfBuffer, nombreArchivo } = await this.service.compraventa(animalId, compradorId, datosContrato);
    enviarPDF(res, pdfBuffer, nombreArchivo);
  }

  @Post('programacion-pruebas')
  @UseGuards(RolesGuard)
  @Roles('MVZ', 'ADMIN')
  async programacionPruebas(@Body('uppId') uppId: string, @Body('datos_programacion') datosProgramacion: Record<string, string> | undefined, @Res() res: Response) {
    if (!uppId) throw new BadRequestException('Se requiere uppId');
    const { pdfBuffer, nombreArchivo } = await this.service.programacionPruebas(uppId, datosProgramacion);
    enviarPDF(res, pdfBuffer, nombreArchivo);
  }

  @Post('solicitud-prueba')
  @UseGuards(RolesGuard)
  @Roles('MVZ', 'ADMIN')
  async solicitudPrueba(
    @Body('uppId') uppId: string,
    @Body('motivo_numero') motivoNumero: string,
    @Body('datos_solicitud') datosSolicitud: Record<string, string> | undefined,
    @Res() res: Response,
  ) {
    if (!uppId) throw new BadRequestException('Se requiere uppId');
    const { pdfBuffer, nombreArchivo } = await this.service.solicitudPrueba(uppId, Number(motivoNumero), datosSolicitud);
    enviarPDF(res, pdfBuffer, nombreArchivo);
  }

  @Post('solicitud-exportacion')
  @UseGuards(RolesGuard)
  @Roles('MVZ', 'ADMIN', 'PRODUCTOR')
  async solicitudExportacion(
    @Body('animalIds') animalIds: string[],
    @Body('datos_exportacion') datosExportacion: Record<string, string> | undefined,
    @Res() res: Response,
  ) {
    if (!Array.isArray(animalIds) || !animalIds.length) throw new BadRequestException('Se requiere al menos un animalId en animalIds[]');
    const { pdfBuffer, nombreArchivo } = await this.service.solicitudExportacion(animalIds, datosExportacion);
    enviarPDF(res, pdfBuffer, nombreArchivo);
  }
}
