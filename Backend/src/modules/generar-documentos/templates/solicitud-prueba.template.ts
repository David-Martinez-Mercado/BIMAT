import { campo, checkboxes, documentoGobierno, seccion } from './layout.helper';
import type { Datos } from './datos.type';

// Motivos reales extraídos del .docx original (Formato2_Solicitud_Prueba) — el número de
// cada uno corresponde a la clave {{1}}..{{14}} que el handler marca con ✓ según
// motivo_numero.
const MOTIVOS = [
  { num: 1, label: 'Constatación progresiva de hato' },
  { num: 2, label: 'Diagnóstica' },
  { num: 3, label: 'Muestreo BR' },
  { num: 4, label: 'Zona de amortiguamiento' },
  { num: 5, label: 'Hato libre' },
  { num: 6, label: 'Exportación' },
  { num: 7, label: 'Muestreo IDG' },
  { num: 8, label: 'Seguimiento internación' },
  { num: 9, label: 'Rearetación' },
  { num: 10, label: 'Vacunación' },
  { num: 11, label: 'Cuarentena preventiva' },
  { num: 12, label: 'Movilización' },
  { num: 13, label: 'Vigilancia epidemiológica' },
  { num: 14, label: 'Cuarentena definitiva' },
];

export function renderSolicitudPrueba(d: Datos): string {
  const motivoActivo = MOTIVOS.find((m) => d[String(m.num)] === '✓')?.num ?? 0;

  const body = `
    ${seccion('Motivo de la prueba', checkboxes(MOTIVOS, motivoActivo))}
    ${seccion('Productor / Ejido', `<div class="grid">
      ${campo('Nombre del ejido productor', d.NOMBRE_EJIDO)}
      ${campo('Cantidad de productores', d.CANTIDAD_PRODUCTORES)}
      ${campo('UPP o PSG', d.UPP_PSG)}
      ${campo('Teléfonos', d.TELEFONOS)}
      ${campo('Nombre del predio', d.NOMBRE_PREDIO)}
      ${campo('Municipio', d.MUNICIPIO)}
      ${campo('Localidad', d.LOCALIDAD)}
      ${campo('Colindante', d.COLINDANTE)}
    </div>`)}
    ${seccion('Cabezas y aretes', `<div class="grid">
      ${campo('No. de cabezas a probar TB', d.CABEZAS_TB)}
      ${campo('No. de cabezas a probar BR', d.CABEZAS_BR)}
      ${campo('No. de expediente', d.NUM_EXPEDIENTE)}
      ${campo('Total de aretes de exportación', d.TOTAL_ARETES)}
      ${campo('Folio de los aretes', d.FOLIO_ARETES)}
    </div>`)}
    ${seccion('Prueba', `<div class="grid">
      ${campo('Médico que realizará la prueba', d.NOMBRE_MEDICO)}
      ${campo('Fecha y hora de la prueba', d.FECHA_HORA_PRUEBA)}
    </div>`)}
  `;

  return documentoGobierno({
    lineasHeader: [
      'SECRETARÍA DE AGRICULTURA, GANADERÍA Y DESARROLLO RURAL, PESCA Y ALIMENTACIÓN',
      'SERVICIO NACIONAL DE SANIDAD, INOCUIDAD Y CALIDAD AGROALIMENTARIA',
      'CAMPAÑA NACIONAL PARA LA ERRADICACIÓN DE LA TUBERCULOSIS BOVINA Y BRUCELOSIS',
    ],
    titulo: 'SOLICITUD DE PRUEBA',
    folio: d.NUM_FOLIO ? `Folio: ${d.NUM_FOLIO}` : undefined,
    fecha: d.FECHA_SOLICITUD,
    bodyHtml: body,
    firmas: [d.NOMBRE_SOLICITANTE ? `${d.NOMBRE_SOLICITANTE}<br/>Firma del Solicitante` : 'Firma del Solicitante', d.NOMBRE_QUIEN_RECIBE ? `${d.NOMBRE_QUIEN_RECIBE}<br/>Nombre y Firma de Quien Recibe` : 'Nombre y Firma de Quien Recibe'],
  });
}
