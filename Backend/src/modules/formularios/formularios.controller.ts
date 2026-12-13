import { Controller, Get, NotFoundException, Param, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { SessionGuard } from '../../auth/guards/session.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { generarHtmlFormulario } from './formularios-pdf.helper';

@Controller('api/formularios')
@UseGuards(SessionGuard)
export class FormulariosController {
  constructor(private readonly prisma: PrismaService) {}

  @Get(':id/pdf')
  async pdf(@Param('id') id: string, @Res() res: Response) {
    const form = await this.prisma.formulario.findUnique({ where: { id } });
    if (!form) throw new NotFoundException('No encontrado');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(generarHtmlFormulario(form));
  }
}
