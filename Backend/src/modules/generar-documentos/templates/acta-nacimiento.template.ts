import { campo, documentoRancho, seccion } from './layout.helper';
import type { Datos } from './datos.type';

export function renderActaNacimiento(d: Datos): string {
  const body = `
    ${seccion('Propietario', `<div class="grid">
      ${campo('Nombre', d.NOMBRE_PROPIETARIO)}
      ${campo('CURP', d.CURP_PROPIETARIO)}
      ${campo('RFC', d.RFC_PROPIETARIO)}
      ${campo('Domicilio', d.DOMICILIO_PROPIETARIO)}
      ${campo('Teléfono', d.TELEFONO_PROPIETARIO)}
      ${campo('Email', d.EMAIL_PROPIETARIO)}
    </div>`)}
    ${seccion('Rancho / UPP', `<div class="grid">
      ${campo('Clave UPP', d.CLAVE_UPP)}
      ${campo('Municipio', d.MUNICIPIO)}
    </div>`)}
    ${seccion('Animal', `<div class="grid">
      ${campo('Arete nacional', d.NUM_ARETE)}
      ${campo('SINIIGA / RFID', d.NUM_SINIIGA)}
      ${campo('Especie', d.ESPECIE)}
      ${campo('Raza', d.RAZA)}
      ${campo('Sexo', d.SEXO)}
      ${campo('Color', d.COLOR_PELAJE)}
      ${campo('Fecha de nacimiento', d.FECHA_NACIMIENTO)}
      ${campo('Hora de nacimiento', d.HORA_NACIMIENTO)}
      ${campo('Peso al nacer (kg)', d.PESO_NACIMIENTO_KG)}
      ${campo('Condición corporal', d.CONDICION_CORPORAL)}
      ${campo('Función zootécnica', d.FUNCION_ZOOTECNICA)}
    </div>`)}
    ${seccion('Genealogía', `<div class="grid">
      ${campo('Arete del padre', d.NUM_ARETE_PADRE)}
      ${campo('Raza del padre', d.RAZA_PADRE)}
      ${campo('Arete de la madre', d.NUM_ARETE_MADRE)}
      ${campo('Raza de la madre', d.RAZA_MADRE)}
      ${campo('Tipo de parto', d.TIPO_PARTO)}
      ${campo('¿Es gemelar?', d.ES_GEMELAR)}
      ${campo('Número de cría en camada', d.NUM_CRIA_CAMADA)}
    </div>`)}
    ${seccion('Médico Veterinario Responsable', `<div class="grid">
      ${campo('Nombre', d.NOMBRE_MVZ)}
      ${campo('Cédula profesional', d.CEDULA_MVZ)}
      ${campo('RNMVZ', d.RNMVZ)}
      ${campo('Vigencia', d.VIGENCIA_MVZ)}
    </div>`)}
    ${seccion('Testigo y observaciones', `<div class="grid">
      ${campo('Testigo', d.NOMBRE_TESTIGO)}
      ${campo('Observaciones', d.OBSERVACIONES)}
    </div>`)}
  `;

  return documentoRancho({
    nombreRancho: d.NOMBRE_RANCHO, municipio: d.MUNICIPIO, estado: d.ESTADO,
    telefonoRancho: d.TELEFONO_RANCHO, emailRancho: d.EMAIL_RANCHO,
    folio: d.NUM_FOLIO || '', fecha: d.FECHA_EMISION,
    titulo: 'ACTA DE NACIMIENTO BOVINA',
    bodyHtml: body,
    firmas: ['Propietario / Solicitante', 'Médico Veterinario Responsable'],
  });
}
