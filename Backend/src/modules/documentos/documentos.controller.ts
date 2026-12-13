import * as fs from 'fs';
import * as path from 'path';
import {
  BadRequestException, Body, Controller, ForbiddenException, Get, NotFoundException, Param,
  Post, Req, Res, UploadedFile, UploadedFiles, UseGuards, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import type { Request, Response } from 'express';
import { fromNodeHeaders } from 'better-auth/node';
import { auth } from '../../auth/better-auth.config';
import { SessionGuard } from '../../auth/guards/session.guard';
import { CurrentUser, AuthUser } from '../../auth/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';

const uploadDir = path.resolve(process.cwd(), 'uploads', 'documentos');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const TIPOS_VALIDOS = ['INE', 'EFIRMA_CER', 'EFIRMA_KEY', 'REGISTRO_SAT', 'DOCUMENTO_PROPIEDAD', 'RECIBO_COMPROBANTE', 'CREDENCIAL_SENASICA', 'CEDULA_PROFESIONAL'];

const multerOptions = {
  storage: diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
      const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname).toLowerCase()}`;
      cb(null, uniqueName);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req: unknown, file: Express.Multer.File, cb: (error: Error | null, accept: boolean) => void) => {
    const allowed = ['.pdf', '.jpg', '.jpeg', '.png', '.cer', '.key'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error(`Tipo de archivo no permitido. Permitidos: ${allowed.join(', ')}`), false);
  },
};

function puedeAcceder(user: AuthUser, usuarioId: string): boolean {
  return user.id === usuarioId || ['ADMIN', 'SUPER_ADMIN'].includes(user.rol);
}

function rutaSegura(rutaArchivo: string): boolean {
  return path.resolve(rutaArchivo).startsWith(uploadDir);
}

function nombreSeguro(nombre: string): string {
  return path.basename(nombre).replace(/[^a-zA-Z0-9._-]/g, '_');
}

// Port directo de routes/documentos.ts — REST puro (multipart + streams binarios no
// se modelan bien en GraphQL), mismo patrón híbrido que Formularios/PDF.
//
// upload/uploadMultiple NO llevan @UseGuards(SessionGuard) a nivel de clase: el wizard de
// registro (RegistroPage) sube los documentos de identidad justo después de crear la cuenta,
// momento en el que el usuario es PENDIENTE y por diseño no tiene sesión (ver
// better-auth.config.ts → databaseHooks.session.create.before, que bloquea cualquier sesión
// para cuentas no ACTIVAS). Se resuelve la sesión a mano y, si no hay una, solo se permite la
// subida cuando el usuario objetivo sigue PENDIENTE — esa cuenta no tiene ningún otro privilegio
// en el sistema hasta que un admin la apruebe, así que el riesgo de abuso queda acotado.
@Controller('api/documentos')
export class DocumentosController {
  constructor(private readonly prisma: PrismaService) {}

  private async resolverAcceso(req: Request, usuarioId: string): Promise<void> {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    if (session?.user) {
      const u = session.user as unknown as { id: string; rol: string };
      if (u.id !== usuarioId && !['ADMIN', 'SUPER_ADMIN'].includes(u.rol)) {
        throw new ForbiddenException('No autorizado para subir documentos de este usuario');
      }
      return;
    }
    const usuario = await this.prisma.usuario.findUnique({ where: { id: usuarioId } });
    if (!usuario || usuario.estatus !== 'PENDIENTE') {
      throw new ForbiddenException('No autorizado para subir documentos de este usuario');
    }
  }

  @Post('upload/:usuarioId')
  @UseInterceptors(FileInterceptor('archivo', multerOptions))
  async upload(
    @Param('usuarioId') usuarioId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('tipo') tipo: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      await this.resolverAcceso(req, usuarioId);
    } catch (e) {
      if (file) fs.unlinkSync(file.path);
      throw e;
    }

    if (!file) throw new BadRequestException('Se requiere un archivo');
    if (!tipo) {
      fs.unlinkSync(file.path);
      throw new BadRequestException('Se requiere el tipo de documento');
    }
    if (!TIPOS_VALIDOS.includes(tipo)) {
      fs.unlinkSync(file.path);
      throw new BadRequestException(`Tipo inválido. Válidos: ${TIPOS_VALIDOS.join(', ')}`);
    }

    const usuario = await this.prisma.usuario.findUnique({ where: { id: usuarioId } });
    if (!usuario) {
      fs.unlinkSync(file.path);
      throw new NotFoundException('Usuario no encontrado');
    }

    const existente = await this.prisma.documentoUsuario.findFirst({ where: { usuarioId, tipo: tipo as never } });

    let doc;
    if (existente) {
      if (fs.existsSync(existente.rutaArchivo)) fs.unlinkSync(existente.rutaArchivo);
      doc = await this.prisma.documentoUsuario.update({
        where: { id: existente.id },
        data: { nombreArchivo: file.originalname, rutaArchivo: file.path, mimeType: file.mimetype, size: file.size },
      });
    } else {
      doc = await this.prisma.documentoUsuario.create({
        data: { tipo: tipo as never, nombreArchivo: file.originalname, rutaArchivo: file.path, mimeType: file.mimetype, size: file.size, usuarioId },
      });
    }

    res.json({ success: true, documento: { id: doc.id, tipo: doc.tipo, nombre: doc.nombreArchivo, size: doc.size } });
  }

  @Post('upload-multiple/:usuarioId')
  @UseInterceptors(FilesInterceptor('archivos', 10, multerOptions))
  async uploadMultiple(
    @Param('usuarioId') usuarioId: string,
    @UploadedFiles() files: Express.Multer.File[],
    @Body('tipos') tiposRaw: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    try {
      await this.resolverAcceso(req, usuarioId);
    } catch (e) {
      files?.forEach((f) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
      throw e;
    }

    if (!files?.length) throw new BadRequestException('Se requieren archivos');

    let tipos: string[];
    try {
      tipos = JSON.parse(tiposRaw || '[]');
    } catch {
      throw new BadRequestException('Formato inválido en tipos de documentos');
    }

    if (!Array.isArray(tipos) || tipos.length !== files.length) {
      throw new BadRequestException('Cantidad de tipos no coincide con archivos');
    }

    const results = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const tipo = tipos[i];
      if (!TIPOS_VALIDOS.includes(tipo)) throw new BadRequestException(`Tipo inválido: ${tipo}`);

      const existente = await this.prisma.documentoUsuario.findFirst({ where: { usuarioId, tipo: tipo as never } });
      let doc;
      if (existente) {
        if (fs.existsSync(existente.rutaArchivo)) fs.unlinkSync(existente.rutaArchivo);
        doc = await this.prisma.documentoUsuario.update({
          where: { id: existente.id },
          data: { nombreArchivo: file.originalname, rutaArchivo: file.path, mimeType: file.mimetype, size: file.size },
        });
      } else {
        doc = await this.prisma.documentoUsuario.create({
          data: { tipo: tipo as never, nombreArchivo: file.originalname, rutaArchivo: file.path, mimeType: file.mimetype, size: file.size, usuarioId },
        });
      }
      results.push({ id: doc.id, tipo: doc.tipo, nombre: doc.nombreArchivo });
    }

    res.json({ success: true, documentos: results });
  }

  @Get(':usuarioId')
  @UseGuards(SessionGuard)
  async listar(@Param('usuarioId') usuarioId: string, @CurrentUser() user: AuthUser) {
    if (!puedeAcceder(user, usuarioId)) throw new ForbiddenException('No autorizado');

    const docs = await this.prisma.documentoUsuario.findMany({
      where: { usuarioId },
      select: { id: true, tipo: true, nombreArchivo: true, mimeType: true, size: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    return { total: docs.length, documentos: docs };
  }

  @Get('ver/:docId')
  @UseGuards(SessionGuard)
  async ver(@Param('docId') docId: string, @CurrentUser() user: AuthUser, @Res() res: Response) {
    const doc = await this.prisma.documentoUsuario.findUnique({ where: { id: docId } });
    if (!doc) throw new NotFoundException('Documento no encontrado');
    if (!puedeAcceder(user, doc.usuarioId)) throw new ForbiddenException('No autorizado');
    if (!rutaSegura(doc.rutaArchivo) || !fs.existsSync(doc.rutaArchivo)) throw new NotFoundException('Archivo no encontrado en el servidor');

    res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${nombreSeguro(doc.nombreArchivo)}"`);
    fs.createReadStream(doc.rutaArchivo).pipe(res);
  }

  @Get('descargar/:docId')
  @UseGuards(SessionGuard)
  async descargar(@Param('docId') docId: string, @CurrentUser() user: AuthUser, @Res() res: Response) {
    const doc = await this.prisma.documentoUsuario.findUnique({ where: { id: docId } });
    if (!doc) throw new NotFoundException('No encontrado');
    if (!puedeAcceder(user, doc.usuarioId)) throw new ForbiddenException('No autorizado');
    if (!rutaSegura(doc.rutaArchivo) || !fs.existsSync(doc.rutaArchivo)) throw new NotFoundException('Archivo no existe');

    res.setHeader('Content-Disposition', `attachment; filename="${nombreSeguro(doc.nombreArchivo)}"`);
    fs.createReadStream(doc.rutaArchivo).pipe(res);
  }
}
