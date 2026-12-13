import { campo, documentoGobierno, seccion } from './layout.helper';
import type { Datos } from './datos.type';

export function renderProgramacionPruebas(d: Datos): string {
  const body = `
    ${seccion('Programación', `<div class="grid">
      ${campo('Fecha de programación de la prueba', d.FECHA_PROGRAMACION)}
      ${campo('Fecha de la prueba', d.FECHA_PRUEBA)}
      ${campo('Hora de inicio', d.HORA_INICIO)}
      ${campo('Motivo de la prueba', d.MOTIVO_PRUEBA)}
    </div>`)}
    ${seccion('Número de animales programados', `<div class="grid">
      ${campo('Tuberculosis', d.NUM_ANIMALES_TB)}
      ${campo('Brucelosis', d.NUM_ANIMALES_BR)}
      ${campo('DDR No.', d.DDR_NO)}
    </div>`)}
    ${seccion('Propietario y rancho', `<div class="grid">
      ${campo('Propietario', d.PROPIETARIO)}
      ${campo('Rancho', d.RANCHO)}
      ${campo('Domicilio', d.DOMICILIO)}
      ${campo('Municipio', d.MUNICIPIO)}
      ${campo('Función zootécnica', d.FUNCION_ZOOTECNICA)}
    </div>`)}
    ${seccion('Médico Veterinario', `<div class="grid">
      ${campo('MVZ aprobado', d.NOMBRE_MVZ_APROBADO)}
      ${campo('Credencial', d.CREDENCIAL_MVZ_APROBADO)}
      ${campo('Vigencia', d.VIGENCIA_MVZ_APROBADO)}
      ${campo('MVZ supervisor', d.NOMBRE_MVZ_SUPERVISOR)}
    </div>`)}
  `;

  return documentoGobierno({
    lineasHeader: [
      'SERVICIO NACIONAL DE SANIDAD, INOCUIDAD Y CALIDAD AGROALIMENTARIA',
      'DIRECCIÓN GENERAL DE SALUD ANIMAL — DIRECCIÓN DE CAMPAÑAS ZOOSANITARIAS',
      'COORDINACIÓN DE TUBERCULOSIS BOVINA Y BRUCELOSIS EN EL ESTADO DE DURANGO',
    ],
    titulo: 'PROGRAMACIÓN DE PRUEBAS DE CAMPO DE TUBERCULOSIS Y BRUCELOSIS',
    folio: d.NUM_SOLICITUD ? `No. de solicitud: ${d.NUM_SOLICITUD}` : undefined,
    bodyHtml: body,
    firmas: ['Propietario', 'MVZ Aprobado'],
  });
}
