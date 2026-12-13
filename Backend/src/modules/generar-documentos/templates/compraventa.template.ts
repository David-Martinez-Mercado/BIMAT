import { campo, documentoRancho, seccion } from './layout.helper';
import type { Datos } from './datos.type';

export function renderCompraventa(d: Datos): string {
  const body = `
    ${seccion('Contrato', `<div class="grid">
      ${campo('Número de contrato', d.NUM_CONTRATO)}
      ${campo('Fecha de celebración', d.FECHA_CONTRATO)}
      ${campo('Lugar de celebración', d.LUGAR_CONTRATO)}
      ${campo('Fecha de entrega', d.FECHA_ENTREGA)}
    </div>`)}
    ${seccion('Vendedor', `<div class="grid">
      ${campo('Nombre', d.NOMBRE_VENDEDOR)}
      ${campo('RFC', d.RFC_VENDEDOR)}
      ${campo('CURP', d.CURP_VENDEDOR)}
      ${campo('Domicilio', d.DOMICILIO_VENDEDOR)}
      ${campo('Teléfono', d.TELEFONO_VENDEDOR)}
      ${campo('Email', d.EMAIL_VENDEDOR)}
      ${campo('Rancho', d.RANCHO_VENDEDOR)}
      ${campo('Clave UPP', d.CLAVE_UPP_VENDEDOR)}
    </div>`)}
    ${seccion('Comprador', `<div class="grid">
      ${campo('Nombre', d.NOMBRE_COMPRADOR)}
      ${campo('RFC', d.RFC_COMPRADOR)}
      ${campo('CURP', d.CURP_COMPRADOR)}
      ${campo('Domicilio', d.DOMICILIO_COMPRADOR)}
      ${campo('Teléfono', d.TELEFONO_COMPRADOR)}
      ${campo('Email', d.EMAIL_COMPRADOR)}
      ${campo('Rancho destino', d.NOMBRE_RANCHO)}
      ${campo('Clave UPP', d.CLAVE_UPP)}
    </div>`)}
    ${seccion('Animal', `<div class="grid">
      ${campo('Arete nacional', d.NUM_ARETE)}
      ${campo('SINIIGA / RFID', d.NUM_SINIIGA)}
      ${campo('Especie', d.ESPECIE)}
      ${campo('Raza', d.RAZA)}
      ${campo('Sexo', d.SEXO)}
      ${campo('Color', d.COLOR_PELAJE)}
      ${campo('Peso (kg)', d.PESO_KG)}
      ${campo('Edad', d.EDAD_ANIMAL)}
      ${campo('Función zootécnica', d.FUNCION_ZOOTECNICA)}
      ${campo('Arete del padre', d.NUM_ARETE_PADRE)}
      ${campo('Arete de la madre', d.NUM_ARETE_MADRE)}
      ${campo('Estado de salud', d.ESTADO_SALUD)}
    </div>`)}
    ${seccion('Documentación sanitaria (MVZ)', `<div class="grid">
      ${campo('Núm. de certificado', d.NUM_CERTIFICADO)}
      ${campo('Fecha del certificado', d.FECHA_CERTIFICADO)}
      ${campo('Resultado TB', d.RESULTADO_TB)}
      ${campo('Fecha prueba TB', d.FECHA_PRUEBA_TB)}
      ${campo('Resultado BR', d.RESULTADO_BR)}
      ${campo('Fecha prueba BR', d.FECHA_PRUEBA_BR)}
      ${campo('MVZ', d.NOMBRE_MVZ)}
      ${campo('Cédula MVZ', d.CEDULA_MVZ)}
      ${campo('Vigencia MVZ', d.VIGENCIA_MVZ)}
    </div>`)}
    ${seccion('Condiciones económicas', `<div class="grid">
      ${campo('Precio unitario', d.PRECIO_UNITARIO_MXN ? `$${d.PRECIO_UNITARIO_MXN} ${d.MONEDA || 'MXN'}` : undefined)}
      ${campo('Precio en letra', d.PRECIO_LETRA)}
      ${campo('Forma de pago', d.FORMA_PAGO)}
      ${campo('Cuenta bancaria', d.CUENTA_BANCARIA)}
    </div>`)}
    ${d.OBSERVACIONES ? seccion('Cláusulas adicionales / observaciones', `<div class="field"><div class="value">${d.OBSERVACIONES}</div></div>`) : ''}
  `;

  return documentoRancho({
    nombreRancho: d.NOMBRE_RANCHO, municipio: d.MUNICIPIO, estado: d.ESTADO,
    folio: d.NUM_FOLIO || '', fecha: d.FECHA_EMISION,
    titulo: 'CONTRATO DE COMPRAVENTA DE GANADO BOVINO',
    bodyHtml: body,
    firmas: ['Firma del Vendedor', 'Firma del Comprador'],
  });
}
