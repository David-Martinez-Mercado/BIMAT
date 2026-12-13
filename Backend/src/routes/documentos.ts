import { Router, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import prisma from '../config/database';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();
router.use(authMiddleware);

const uploadDir = path.resolve(process.cwd(), 'uploads', 'documentos');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname).toLowerCase()}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.pdf', '.jpg', '.jpeg', '.png', '.cer', '.key'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error(`Tipo de archivo no permitido. Permitidos: ${allowed.join(', ')}`));
  },
});

const TIPOS_VALIDOS = ['INE', 'EFIRMA_CER', 'EFIRMA_KEY', 'REGISTRO_SAT', 'DOCUMENTO_PROPIEDAD', 'RECIBO_COMPROBANTE', 'CREDENCIAL_SENASICA', 'CEDULA_PROFESIONAL'];

function puedeAcceder(req: AuthRequest, usuarioId: string): boolean {
  return req.userId === usuarioId || ['ADMIN', 'SUPER_ADMIN'].includes(req.userRol ?? '');
}

function rutaSegura(rutaArchivo: string): boolean {
  const normalizado = path.resolve(rutaArchivo);
  return normalizado.startsWith(uploadDir);
}

function nombreSeguro(nombre: string): string {
  return path.basename(nombre).replace(/[^a-zA-Z0-9._\-]/g, '_');
}

// POST /api/documentos/upload/:usuarioId
router.post('/upload/:usuarioId', upload.single('archivo'), async (req: AuthRequest, res: Response) => {
  try {
    const usuarioId = req.params.usuarioId as string;

    if (!puedeAcceder(req, usuarioId)) {
      if (req.file) fs.unlinkSync(req.file.path);
      res.status(403).json({ error: 'No autorizado para subir documentos de este usuario' });
      return;
    }

    const { tipo } = req.body;
    if (!req.file) { res.status(400).json({ error: 'Se requiere un archivo' }); return; }
    if (!tipo) { res.status(400).json({ error: 'Se requiere el tipo de documento' }); return; }
    if (!TIPOS_VALIDOS.includes(tipo)) {
      fs.unlinkSync(req.file.path);
      res.status(400).json({ error: `Tipo inválido. Válidos: ${TIPOS_VALIDOS.join(', ')}` }); return;
    }

    const usuario = await prisma.usuario.findUnique({ where: { id: usuarioId } });
    if (!usuario) {
      fs.unlinkSync(req.file.path);
      res.status(404).json({ error: 'Usuario no encontrado' }); return;
    }

    const existente = await prisma.documentoUsuario.findFirst({ where: { usuarioId, tipo: tipo as any } });

    let doc;
    if (existente) {
      if (fs.existsSync(existente.rutaArchivo)) fs.unlinkSync(existente.rutaArchivo);
      doc = await prisma.documentoUsuario.update({
        where: { id: existente.id },
        data: {
          nombreArchivo: req.file.originalname,
          rutaArchivo: req.file.path,
          mimeType: req.file.mimetype,
          size: req.file.size,
        },
      });
    } else {
      doc = await prisma.documentoUsuario.create({
        data: {
          tipo: tipo as any,
          nombreArchivo: req.file.originalname,
          rutaArchivo: req.file.path,
          mimeType: req.file.mimetype,
          size: req.file.size,
          usuarioId,
        },
      });
    }

    res.json({ success: true, documento: { id: doc.id, tipo: doc.tipo, nombre: doc.nombreArchivo, size: doc.size } });
  } catch (error: any) {
    console.error('Upload error:', error.message);
    res.status(500).json({ error: 'Error al subir documento' });
  }
});

// POST /api/documentos/upload-multiple/:usuarioId
router.post('/upload-multiple/:usuarioId', upload.array('archivos', 10), async (req: AuthRequest, res: Response) => {
  try {
    const usuarioId = req.params.usuarioId as string;

    if (!puedeAcceder(req, usuarioId)) {
      if (Array.isArray(req.files)) req.files.forEach((f: any) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
      res.status(403).json({ error: 'No autorizado para subir documentos de este usuario' });
      return;
    }

    if (!req.files?.length) { res.status(400).json({ error: 'Se requieren archivos' }); return; }

    let tipos: string[];
    try {
      tipos = JSON.parse(req.body.tipos || '[]');
    } catch {
      res.status(400).json({ error: 'Formato inválido en tipos de documentos' }); return;
    }

    if (!Array.isArray(tipos) || tipos.length !== (req.files as any[]).length) {
      res.status(400).json({ error: 'Cantidad de tipos no coincide con archivos' }); return;
    }

    const results = [];
    for (let i = 0; i < (req.files as any[]).length; i++) {
      const file = (req.files as any[])[i];
      const tipo = tipos[i];

      if (!TIPOS_VALIDOS.includes(tipo)) {
        res.status(400).json({ error: `Tipo inválido: ${tipo}` }); return;
      }

      const existente = await prisma.documentoUsuario.findFirst({ where: { usuarioId, tipo: tipo as any } });

      let doc;
      if (existente) {
        if (fs.existsSync(existente.rutaArchivo)) fs.unlinkSync(existente.rutaArchivo);
        doc = await prisma.documentoUsuario.update({
          where: { id: existente.id },
          data: { nombreArchivo: file.originalname, rutaArchivo: file.path, mimeType: file.mimetype, size: file.size },
        });
      } else {
        doc = await prisma.documentoUsuario.create({
          data: { tipo: tipo as any, nombreArchivo: file.originalname, rutaArchivo: file.path, mimeType: file.mimetype, size: file.size, usuarioId },
        });
      }
      results.push({ id: doc.id, tipo: doc.tipo, nombre: doc.nombreArchivo });
    }

    res.json({ success: true, documentos: results });
  } catch (error: any) {
    console.error(error);
    res.status(500).json({ error: 'Error al subir documentos' });
  }
});

// GET /api/documentos/:usuarioId - Listar documentos de un usuario
router.get('/:usuarioId', async (req: AuthRequest, res: Response) => {
  try {
    const usuarioId = req.params.usuarioId as string;
    if (!puedeAcceder(req, usuarioId)) {
      res.status(403).json({ error: 'No autorizado' }); return;
    }

    const docs = await prisma.documentoUsuario.findMany({
      where: { usuarioId },
      select: { id: true, tipo: true, nombreArchivo: true, mimeType: true, size: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ total: docs.length, documentos: docs });
  } catch (error) { res.status(500).json({ error: 'Error al obtener documentos' }); }
});

// GET /api/documentos/ver/:docId - Ver/descargar un documento
router.get('/ver/:docId', async (req: AuthRequest, res: Response) => {
  try {
    const doc = await prisma.documentoUsuario.findUnique({ where: { id: req.params.docId as string } });
    if (!doc) { res.status(404).json({ error: 'Documento no encontrado' }); return; }

    if (!puedeAcceder(req, doc.usuarioId)) {
      res.status(403).json({ error: 'No autorizado' }); return;
    }

    if (!rutaSegura(doc.rutaArchivo) || !fs.existsSync(doc.rutaArchivo)) {
      res.status(404).json({ error: 'Archivo no encontrado en el servidor' }); return;
    }

    res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${nombreSeguro(doc.nombreArchivo)}"`);
    fs.createReadStream(doc.rutaArchivo).pipe(res);
  } catch (error) { res.status(500).json({ error: 'Error al obtener documento' }); }
});

// GET /api/documentos/descargar/:docId - Forzar descarga
router.get('/descargar/:docId', async (req: AuthRequest, res: Response) => {
  try {
    const doc = await prisma.documentoUsuario.findUnique({ where: { id: req.params.docId as string } });
    if (!doc) { res.status(404).json({ error: 'No encontrado' }); return; }

    if (!puedeAcceder(req, doc.usuarioId)) {
      res.status(403).json({ error: 'No autorizado' }); return;
    }

    if (!rutaSegura(doc.rutaArchivo) || !fs.existsSync(doc.rutaArchivo)) {
      res.status(404).json({ error: 'Archivo no existe' }); return;
    }

    res.setHeader('Content-Disposition', `attachment; filename="${nombreSeguro(doc.nombreArchivo)}"`);
    fs.createReadStream(doc.rutaArchivo).pipe(res);
  } catch (error) { res.status(500).json({ error: 'Error al descargar documento' }); }
});

export default router;
