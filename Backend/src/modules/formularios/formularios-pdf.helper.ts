import { Formulario } from '@prisma/client';

// Port casi literal de routes/formularios.ts GET /:id/pdf (líneas 388-451) — genera HTML
// imprimible (no es un PDF real, el navegador lo convierte vía "Imprimir"). No es JSON, así
// que se sirve por un controller REST en vez de un resolver GraphQL (igual que
// documentos/generar-documentos en la Fase 7).
function formatFecha(iso: string): string {
  return new Date(iso).toLocaleDateString('es-MX', { day: '2-digit', month: 'long', year: 'numeric' });
}

const CSS = `<style>
  *{margin:0;padding:0;box-sizing:border-box;font-family:'Helvetica','Arial',sans-serif}
  @media print{body{padding:20px}@page{margin:15mm}}
  body{padding:40px;color:#1a1a1a;max-width:800px;margin:0 auto}
  .header{text-align:center;border-bottom:3px solid #006847;padding-bottom:15px;margin-bottom:20px}
  .header h1{font-size:13px;color:#006847;letter-spacing:1.5px}
  .header h2{font-size:18px;margin-top:8px}
  .header .folio{font-size:12px;color:#666;margin-top:5px;font-family:monospace}
  .badge{display:inline-block;padding:3px 12px;border-radius:4px;font-size:11px;font-weight:bold}
  .badge-green{background:#d1fae5;color:#065f46}.badge-blue{background:#dbeafe;color:#1e40af}
  .badge-red{background:#fee2e2;color:#991b1b}.badge-yellow{background:#fef3c7;color:#92400e}
  .section{margin:15px 0}
  .section h3{font-size:12px;color:#006847;border-bottom:1px solid #e5e7eb;padding-bottom:4px;margin-bottom:8px;text-transform:uppercase;letter-spacing:1px}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .field{font-size:12px}.field .label{color:#6b7280;font-size:10px;text-transform:uppercase}.field .value{font-weight:600;margin-top:1px}
  table{width:100%;border-collapse:collapse;font-size:11px;margin-top:8px}
  th{background:#f3f4f6;padding:6px 8px;text-align:left;font-size:10px;text-transform:uppercase;color:#6b7280;border:1px solid #e5e7eb}
  td{padding:5px 8px;border:1px solid #e5e7eb}
  .sigs{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:60px}
  .sig{border-top:1px solid #333;padding-top:5px;text-align:center;font-size:11px}
  .footer{margin-top:30px;border-top:2px solid #006847;padding-top:10px;text-align:center;font-size:10px;color:#9ca3af}
  .no-print{margin-bottom:15px}@media print{.no-print{display:none}}
</style>`;

export function generarHtmlFormulario(form: Formulario): string {
  const d = form.datos as Record<string, any>;
  const eb = form.estatus === 'APROBADO' ? 'badge-green' : form.estatus === 'ENVIADO' ? 'badge-blue' : form.estatus === 'RECHAZADO' ? 'badge-red' : 'badge-yellow';

  let body = '';
  if (form.tipo === 'GUIA_REEMO') {
    body = `<div class="header"><h1>SECRETARÍA DE AGRICULTURA Y DESARROLLO RURAL</h1><h1>SENASICA</h1><h2>GUÍA DE TRÁNSITO — REEMO</h2><div class="folio">${d.folio} &nbsp;<span class="badge ${eb}">${form.estatus}</span></div></div>
    <div class="section"><h3>Origen</h3><div class="grid"><div class="field"><div class="label">Propietario</div><div class="value">${d.propietarioOrigen}</div></div><div class="field"><div class="label">CURP</div><div class="value">${d.curpOrigen || '—'}</div></div><div class="field"><div class="label">UPP</div><div class="value">${d.uppOrigen} (${d.claveUppOrigen})</div></div><div class="field"><div class="label">Municipio</div><div class="value">${d.municipioOrigen}</div></div></div></div>
    <div class="section"><h3>Destino</h3><div class="grid"><div class="field"><div class="label">Propietario</div><div class="value">${d.propietarioDestino}</div></div><div class="field"><div class="label">UPP</div><div class="value">${d.uppDestino} ${d.claveUppDestino ? '(' + d.claveUppDestino + ')' : ''}</div></div><div class="field"><div class="label">Municipio</div><div class="value">${d.municipioDestino || '—'}</div></div><div class="field"><div class="label">Motivo</div><div class="value">${d.motivoMovimiento}</div></div></div></div>
    <div class="section"><h3>Transporte</h3><div class="grid"><div class="field"><div class="label">Transportista</div><div class="value">${d.transportista || '—'}</div></div><div class="field"><div class="label">Placas</div><div class="value">${d.placas || '—'}</div></div></div></div>
    <div class="section"><h3>Animales (${d.totalAnimales})</h3><table><tr><th>Arete</th><th>Raza</th><th>Sexo</th><th>Color</th><th>Peso</th><th>Estatus</th></tr>${(d.animales || []).map((a: any) => `<tr><td>${a.arete}</td><td>${a.raza}</td><td>${a.sexo}</td><td>${a.color || '—'}</td><td>${a.peso ? a.peso + ' kg' : '—'}</td><td>${a.estatusSanitario || '—'}</td></tr>`).join('')}</table></div>
    <div class="section"><h3>Vigencia</h3><div class="grid"><div class="field"><div class="label">Emisión</div><div class="value">${formatFecha(d.fechaEmision)}</div></div><div class="field"><div class="label">Vigente hasta</div><div class="value">${formatFecha(d.vigenciaHasta)}</div></div></div></div>`;
  } else if (form.tipo === 'CERTIFICADO_ZOOSANITARIO') {
    body = `<div class="header"><h1>SECRETARÍA DE AGRICULTURA Y DESARROLLO RURAL</h1><h1>SENASICA — DIRECCIÓN GENERAL DE SALUD ANIMAL</h1><h2>CONSTANCIA ZOOSANITARIA</h2><div class="folio">${d.folio} &nbsp;<span class="badge ${eb}">${form.estatus}</span></div></div>
    <div class="section"><h3>Propietario</h3><div class="grid"><div class="field"><div class="label">Nombre</div><div class="value">${d.propietario}</div></div><div class="field"><div class="label">CURP</div><div class="value">${d.curp || '—'}</div></div><div class="field"><div class="label">UPP</div><div class="value">${d.upp} (${d.claveUpp})</div></div><div class="field"><div class="label">Municipio</div><div class="value">${d.municipio}, Durango</div></div></div></div>
    <div class="section"><h3>Dictamen</h3><div class="grid"><div class="field"><div class="label">Resultado</div><div class="value"><span class="badge ${d.dictamen === 'FAVORABLE' ? 'badge-green' : 'badge-red'}">${d.dictamen}</span></div></div><div class="field"><div class="label">MVZ</div><div class="value">${d.mvzNombre || '—'} ${d.mvzCedula ? '(' + d.mvzCedula + ')' : ''}</div></div></div>${d.observaciones ? `<div class="field" style="margin-top:8px"><div class="label">Observaciones</div><div class="value">${d.observaciones}</div></div>` : ''}</div>
    <div class="section"><h3>Animales (${d.totalAnimales})</h3><table><tr><th>Arete</th><th>Raza</th><th>Sexo</th><th>Estatus</th><th>Peso</th></tr>${(d.animales || []).map((a: any) => `<tr><td>${a.arete}</td><td>${a.raza}</td><td>${a.sexo}</td><td>${a.estatus}</td><td>${a.peso ? a.peso + ' kg' : '—'}</td></tr>`).join('')}</table></div>
    <div class="section"><h3>Vigencia</h3><div class="grid"><div class="field"><div class="label">Emisión</div><div class="value">${formatFecha(d.fechaEmision)}</div></div><div class="field"><div class="label">Vigente hasta</div><div class="value">${formatFecha(d.vigenciaHasta)}</div></div></div></div>`;
  } else {
    body = `<div class="header"><h1>SECRETARÍA DE AGRICULTURA Y DESARROLLO RURAL</h1><h1>SENASICA — CAMPAÑA CONTRA TUBERCULOSIS Y BRUCELOSIS</h1><h2>SOLICITUD DE PRUEBAS TB / BR</h2><div class="folio">${d.folio} &nbsp;<span class="badge ${eb}">${form.estatus}</span></div></div>
    <div class="section"><h3>Solicitante</h3><div class="grid"><div class="field"><div class="label">Propietario</div><div class="value">${d.propietario}</div></div><div class="field"><div class="label">CURP</div><div class="value">${d.curp || '—'}</div></div><div class="field"><div class="label">Teléfono</div><div class="value">${d.telefono || '—'}</div></div></div></div>
    <div class="section"><h3>Unidad de Producción</h3><div class="grid"><div class="field"><div class="label">UPP</div><div class="value">${d.upp} (${d.claveUpp})</div></div><div class="field"><div class="label">Municipio</div><div class="value">${d.municipio}, Durango</div></div></div></div>
    <div class="section"><h3>Detalles</h3><div class="grid"><div class="field"><div class="label">Animales a muestrear</div><div class="value">${d.totalAnimalesPrueba}</div></div><div class="field"><div class="label">Fecha solicitada</div><div class="value">${d.fechaSolicitada ? formatFecha(d.fechaSolicitada) : 'Por definir'}</div></div></div>${d.observaciones ? `<div class="field" style="margin-top:8px"><div class="label">Observaciones</div><div class="value">${d.observaciones}</div></div>` : ''}</div>`;
  }

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${d.folio}</title>${CSS}</head><body>
    <div class="no-print"><button onclick="window.print()" style="padding:8px 20px;background:#006847;color:white;border:none;border-radius:6px;cursor:pointer;font-size:14px">🖨️ Imprimir / Guardar PDF</button></div>
    ${body}
    <div class="sigs"><div class="sig">Firma del Solicitante</div><div class="sig">Sello / Firma de Autoridad</div></div>
    <div class="footer"><p>BIMAT — Identidad biométrica y trazabilidad del ganado • Durango ${new Date().getFullYear()}</p></div>
  </body></html>`;
}
