import { campo, documentoRancho, seccion, tabla } from './layout.helper';
import type { Datos } from './datos.type';

export function renderSolicitudExportacion(d: Datos): string {
  const filas: string[][] = [];
  for (let i = 1; i <= 10; i++) {
    const arete = d[`ARETE_${i}`];
    if (!arete) continue;
    filas.push([String(i), arete, d[`SINIIGA_${i}`] || '', d[`RAZA_${i}`] || '', d[`SEXO_${i}`] || '', d[`PRUEBA_${i}`] || '']);
  }

  const body = `
    ${seccion('I. Datos de la solicitud', `<div class="grid">
      ${campo('Núm. de solicitud', d.NUM_SOLICITUD)}
      ${campo('Fecha de programación', d.FECHA_PROGRAMACION)}
      ${campo('Motivo de la prueba', d.MOTIVO_PRUEBA)}
      ${campo('Función zootécnica', d.FUNCION_ZOOTECNICA)}
      ${campo('Fecha de prueba', d.FECHA_PRUEBA)}
      ${campo('Hora de inicio', d.HORA_INICIO)}
    </div>`)}
    ${seccion('II. Animales sujetos a prueba', `<div class="grid">
      ${campo('Núm. animales para TB', d.NUM_ANIMALES_TB)}
      ${campo('Núm. animales para Brucelosis', d.NUM_ANIMALES_BR)}
    </div>
    ${tabla(['#', 'Núm. Arete', 'SINIIGA / RFID', 'Raza', 'Sexo', 'Prueba (TB/BR)'], filas)}
    <div class="nota">* Total de animales: ${d.NUM_ANIMALES_TB || 0} TB + ${d.NUM_ANIMALES_BR || 0} Brucelosis.</div>`)}
    ${seccion('III. Propietario / UPP', `<div class="grid">
      ${campo('Nombre del propietario', d.PROPIETARIO)}
      ${campo('Domicilio', d.DOMICILIO)}
      ${campo('Nombre del rancho / UPP', d.RANCHO)}
      ${campo('Municipio', d.MUNICIPIO)}
    </div>`)}
    ${seccion('IV. Médico Veterinario aprobado', `<div class="grid">
      ${campo('Nombre del MVZ aprobado', d.NOMBRE_MVZ_APROBADO)}
      ${campo('Núm. credencial', d.CREDENCIAL_MVZ_APROBADO)}
      ${campo('Vigencia', d.VIGENCIA_MVZ_APROBADO)}
    </div>`)}
    ${seccion('V. Supervisión', `<div class="grid">
      ${campo('Nombre del MVZ supervisor', d.NOMBRE_MVZ_SUPERVISOR)}
      ${campo('DDR Núm.', d.DDR_NO)}
    </div>`)}
    ${d.OBSERVACIONES ? seccion('VI. Observaciones', `<div class="field"><div class="value">${d.OBSERVACIONES}</div></div>`) : ''}
  `;

  return documentoRancho({
    nombreRancho: d.NOMBRE_RANCHO, municipio: d.MUNICIPIO, estado: d.ESTADO,
    folio: d.NUM_FOLIO || '', fecha: d.FECHA_EMISION,
    titulo: 'SOLICITUD DE EXPORTACIÓN DE GANADO BOVINO',
    subtitulo: 'Prueba de Tuberculosis y Brucelosis — Conforme a Normatividad SENASICA / SAGARPA',
    bodyHtml: body,
    firmas: ['Propietario / Representante', 'MVZ Aprobado', 'MVZ Supervisor'],
  });
}
