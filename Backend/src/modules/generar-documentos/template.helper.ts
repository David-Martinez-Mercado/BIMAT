/**
 * Helpers compartidos por los templates HTML (templates/*.template.ts). El pipeline
 * DOCX+LibreOffice fue reemplazado por HTML+Puppeteer (ver pdf-renderer.service.ts) —
 * a petición del usuario, para no depender de un binario instalado aparte en el
 * servidor. FORMATOS_DIR se conserva porque el logo (UnionGanadera.png) sigue viviendo
 * ahí; los .docx originales quedan sin usar pero no se borran (quedan como referencia).
 */
import path from 'path';
import type { Response } from 'express';

export const FORMATOS_DIR = path.join(process.cwd(), 'Formatos');

export function formatFecha(date: Date | string | null | undefined): string {
  if (!date) return '';
  const d = new Date(date as string | Date);
  if (isNaN(d.getTime())) return '';
  return [String(d.getDate()).padStart(2, '0'), String(d.getMonth() + 1).padStart(2, '0'), d.getFullYear()].join('/');
}

export function generarFolio(prefijo: string): string {
  const año = new Date().getFullYear();
  const num = String(Math.floor(Math.random() * 9000) + 1000);
  return `${prefijo}-${año}-${num}`;
}

export function enviarPDF(res: Response, pdfBuffer: Buffer, nombreArchivo: string): void {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${nombreArchivo}.pdf"`);
  res.setHeader('Content-Length', pdfBuffer.length);
  res.end(pdfBuffer);
}
