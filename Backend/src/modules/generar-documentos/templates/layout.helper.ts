import fs from 'fs';
import path from 'path';
import { FORMATOS_DIR } from '../template.helper';

let logoDataUriCache: string | null = null;

function getLogoDataUri(): string | null {
  if (logoDataUriCache !== null) return logoDataUriCache || null;
  const logoPath = path.join(FORMATOS_DIR, 'UnionGanadera.png');
  if (!fs.existsSync(logoPath)) {
    logoDataUriCache = '';
    return null;
  }
  const buf = fs.readFileSync(logoPath);
  logoDataUriCache = `data:image/png;base64,${buf.toString('base64')}`;
  return logoDataUriCache;
}

const CSS = `<style>
  *{margin:0;padding:0;box-sizing:border-box;font-family:'Helvetica','Arial',sans-serif}
  @page{margin:0}
  body{padding:0;color:#1a1a1a}
  .header{display:flex;align-items:center;gap:14px;border-bottom:3px solid #006847;padding-bottom:12px;margin-bottom:18px}
  .header img{height:48px}
  .header .ranch-info{flex:1}
  .header .ranch-info .nombre{font-size:14px;font-weight:700;color:#006847}
  .header .ranch-info .detalle{font-size:10px;color:#555;margin-top:2px}
  .header .meta{text-align:right;font-size:10px;color:#555}
  .header .meta b{color:#1a1a1a}
  .header .titulos{flex:1;text-align:center}
  .header h1{font-size:11px;color:#006847;letter-spacing:1px;line-height:1.5}
  .header h2{font-size:15px;margin-top:6px}
  .header .folio{font-size:10px;color:#666;margin-top:4px;font-family:monospace}
  .titulo-doc{text-align:center;margin-bottom:16px}
  .titulo-doc h2{font-size:15px;color:#1a1a1a}
  .titulo-doc .sub{font-size:10px;color:#666;margin-top:3px}
  .section{margin:14px 0}
  .section h3{font-size:11px;color:#006847;border-bottom:1px solid #e5e7eb;padding-bottom:3px;margin-bottom:7px;text-transform:uppercase;letter-spacing:1px}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:7px}
  .field{font-size:11px}
  .field .label{color:#6b7280;font-size:9px;text-transform:uppercase}
  .field .value{font-weight:600;margin-top:1px}
  table{width:100%;border-collapse:collapse;font-size:10px;margin-top:7px}
  th{background:#f3f4f6;padding:5px 6px;text-align:left;font-size:9px;text-transform:uppercase;color:#6b7280;border:1px solid #e5e7eb}
  td{padding:4px 6px;border:1px solid #e5e7eb}
  .nota{font-size:9px;color:#6b7280;margin-top:4px;font-style:italic}
  .checkboxes{display:grid;grid-template-columns:repeat(2,1fr);gap:5px;font-size:10px;margin-top:6px}
  .checkboxes .item{display:flex;gap:6px;align-items:center}
  .checkboxes .item.activo{font-weight:700;color:#006847}
  .checkboxes .box{display:inline-flex;width:13px;height:13px;border:1px solid #333;align-items:center;justify-content:center;font-weight:bold;flex-shrink:0}
  .sigs{display:grid;gap:10px 36px;margin-top:50px}
  .sigs.cols-2{grid-template-columns:1fr 1fr}
  .sigs.cols-3{grid-template-columns:1fr 1fr 1fr}
  .sig{border-top:1px solid #333;padding-top:4px;text-align:center;font-size:10px}
  .footer{margin-top:24px;border-top:2px solid #006847;padding-top:8px;text-align:center;font-size:9px;color:#9ca3af}
</style>`;

export function campo(label: string, value: string | undefined): string {
  return `<div class="field"><div class="label">${label}</div><div class="value">${value || '—'}</div></div>`;
}

export function seccion(titulo: string, contenidoHtml: string): string {
  return `<div class="section"><h3>${titulo}</h3>${contenidoHtml}</div>`;
}

export function tabla(headers: string[], filas: string[][]): string {
  const thead = `<tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr>`;
  const tbody = filas.map((fila) => `<tr>${fila.map((c) => `<td>${c || '—'}</td>`).join('')}</tr>`).join('');
  return `<table>${thead}${tbody}</table>`;
}

export function checkboxes(opciones: Array<{ num: number; label: string }>, activo: number): string {
  const items = opciones
    .map((o) => `<div class="item ${o.num === activo ? 'activo' : ''}"><span class="box">${o.num === activo ? '✓' : ''}</span> ${o.label}</div>`)
    .join('');
  return `<div class="checkboxes">${items}</div>`;
}

function shellHtml(headerHtml: string, bodyHtml: string, firmas: string[]): string {
  const sigsClass = firmas.length === 3 ? 'cols-3' : 'cols-2';
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${CSS}</head><body>
    <div style="padding:28px 34px">
      ${headerHtml}
      ${bodyHtml}
      <div class="sigs ${sigsClass}">${firmas.map((f) => `<div class="sig">${f}</div>`).join('')}</div>
      <div class="footer">BIMAT — Identidad biométrica y trazabilidad del ganado • Unión Ganadera Regional de Durango</div>
    </div>
  </body></html>`;
}

/** Header tipo membretado de rancho (logo + nombre/contacto del rancho + folio/fecha) —
 * usado en acta_nacimiento, compraventa y solicitud_exportacion (los 3 templates que en
 * el .docx original llevan el membrete del propio rancho, no uno institucional). */
export function documentoRancho(opts: {
  nombreRancho?: string; municipio?: string; estado?: string; telefonoRancho?: string; emailRancho?: string;
  folio: string; fecha?: string; titulo: string; subtitulo?: string; bodyHtml: string; firmas: string[];
}): string {
  const logo = getLogoDataUri();
  const header = `<div class="header">
    ${logo ? `<img src="${logo}" alt="logo"/>` : ''}
    <div class="ranch-info">
      <div class="nombre">${opts.nombreRancho || ''}</div>
      <div class="detalle">${[opts.municipio, opts.estado].filter(Boolean).join(' — ')}</div>
      <div class="detalle">${[opts.telefonoRancho, opts.emailRancho].filter(Boolean).join(' | ')}</div>
    </div>
    <div class="meta">${opts.folio ? `Folio: <b>${opts.folio}</b><br/>` : ''}${opts.fecha ? `Fecha: <b>${opts.fecha}</b>` : ''}</div>
  </div>
  <div class="titulo-doc"><h2>${opts.titulo}</h2>${opts.subtitulo ? `<div class="sub">${opts.subtitulo}</div>` : ''}</div>`;

  return shellHtml(header, opts.bodyHtml, opts.firmas);
}

/** Header institucional SENASICA — usado en Formato1 (programación) y Formato2
 * (solicitud de prueba), que en el .docx original llevan el encabezado oficial fijo,
 * no el membrete del rancho. */
export function documentoGobierno(opts: { lineasHeader: string[]; titulo: string; folio?: string; fecha?: string; bodyHtml: string; firmas: string[] }): string {
  const logo = getLogoDataUri();
  const header = `<div class="header">
    ${logo ? `<img src="${logo}" alt="logo"/>` : ''}
    <div class="titulos">
      <h1>${opts.lineasHeader.join('<br/>')}</h1>
      <h2>${opts.titulo}</h2>
      ${opts.folio || opts.fecha ? `<div class="folio">${[opts.folio, opts.fecha].filter(Boolean).join('  •  ')}</div>` : ''}
    </div>
  </div>`;

  return shellHtml(header, opts.bodyHtml, opts.firmas);
}
