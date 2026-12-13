import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/decorators/current-user.decorator';
import { formatFecha, generarFolio } from './template.helper';
import { PdfRendererService } from './pdf-renderer.service';
import { renderActaNacimiento } from './templates/acta-nacimiento.template';
import { renderCompraventa } from './templates/compraventa.template';
import { renderProgramacionPruebas } from './templates/programacion-pruebas.template';
import { renderSolicitudPrueba } from './templates/solicitud-prueba.template';
import { renderSolicitudExportacion } from './templates/solicitud-exportacion.template';
import type { Datos } from './templates/datos.type';

@Injectable()
export class GenerarDocumentosService {
  constructor(private readonly prisma: PrismaService, private readonly pdfRenderer: PdfRendererService) {}

  mvzLista() {
    return this.prisma.usuario.findMany({
      where: { rol: 'MVZ', estatus: 'ACTIVO' },
      select: { id: true, nombre: true, apellidos: true, cedulaProfesional: true, ddr: true },
      orderBy: { nombre: 'asc' },
    });
  }

  private async buildDatosActa(animalId: string, extras: { testigo?: string; observaciones?: string }): Promise<{ datos: Datos; nombreArchivo: string }> {
    const animal = await this.prisma.animal.findUnique({
      where: { id: animalId },
      include: { propietario: true, upp: true, madre: { select: { areteNacional: true, raza: true } } },
    });
    if (!animal) throw new NotFoundException('Animal no encontrado');

    const eventoConMVZ = await this.prisma.eventoSanitario.findFirst({ where: { animalId, mvzResponsable: { not: null } }, orderBy: { fecha: 'desc' } });

    const p = animal.propietario;
    const upp = animal.upp;

    const datos: Datos = {
      LOGO_Union: undefined,
      NUM_FOLIO: generarFolio('ACT'),
      FECHA_EMISION: formatFecha(new Date()),
      NOMBRE_PROPIETARIO: `${p.nombre} ${p.apellidos}`,
      CURP_PROPIETARIO: p.curp || undefined,
      RFC_PROPIETARIO: p.rfc || undefined,
      DOMICILIO_PROPIETARIO: p.direccion || undefined,
      TELEFONO_PROPIETARIO: p.telefono || undefined,
      EMAIL_PROPIETARIO: p.email || undefined,
      NOMBRE_RANCHO: upp.nombre,
      DOMICILIO_RANCHO: upp.direccion || undefined,
      TELEFONO_RANCHO: upp.telefono || undefined,
      EMAIL_RANCHO: upp.email || undefined,
      CLAVE_UPP: upp.claveUPP,
      MUNICIPIO: upp.municipio,
      ESTADO: upp.estado,
      NUM_ARETE: animal.areteNacional,
      NUM_SINIIGA: animal.rfidTag || undefined,
      RAZA: animal.raza,
      SEXO: animal.sexo === 'MACHO' ? 'Macho' : 'Hembra',
      COLOR_PELAJE: animal.color || undefined,
      FECHA_NACIMIENTO: formatFecha(animal.fechaNacimiento),
      HORA_NACIMIENTO: animal.horaNacimiento || undefined,
      PESO_NACIMIENTO_KG: animal.pesoNacimiento != null ? String(animal.pesoNacimiento) : undefined,
      CONDICION_CORPORAL: animal.condicionCorporal != null ? String(animal.condicionCorporal) : undefined,
      ESPECIE: 'Bovina',
      FUNCION_ZOOTECNICA: animal.proposito || undefined,
      NUM_ARETE_PADRE: animal.areteNacionalPadre || undefined,
      RAZA_PADRE: animal.razaPadre || undefined,
      NUM_ARETE_MADRE: animal.madre?.areteNacional || undefined,
      RAZA_MADRE: animal.madre?.raza || undefined,
      TIPO_PARTO: animal.tipoParto || undefined,
      ES_GEMELAR: animal.esGemelar != null ? (animal.esGemelar ? 'Sí' : 'No') : undefined,
      NUM_CRIA_CAMADA: animal.numCriaCamada != null ? String(animal.numCriaCamada) : undefined,
      NOMBRE_MVZ: eventoConMVZ?.mvzResponsable || undefined,
      CEDULA_MVZ: eventoConMVZ?.cedulaMvz || undefined,
      RNMVZ: eventoConMVZ?.rnmvz || undefined,
      VIGENCIA_MVZ: eventoConMVZ?.vigenciaMvz || undefined,
      NOMBRE_TESTIGO: extras.testigo || undefined,
      OBSERVACIONES: extras.observaciones || eventoConMVZ?.observaciones || undefined,
    };

    return { datos, nombreArchivo: `acta_nacimiento_${animal.areteNacional}` };
  }

  async actaNacimiento(user: AuthUser, animalId: string, testigo?: string, observaciones?: string, mvzUsuarioId?: string) {
    const animalExiste = await this.prisma.animal.findUnique({ where: { id: animalId }, select: { id: true, areteNacional: true } });
    if (!animalExiste) throw new NotFoundException('Animal no encontrado');

    if (mvzUsuarioId) {
      const mvz = await this.prisma.usuario.findUnique({ where: { id: mvzUsuarioId }, select: { id: true, nombre: true, apellidos: true } });
      if (!mvz) throw new NotFoundException('MVZ no encontrado');

      const folio = generarFolio('ACT');
      const formulario = await this.prisma.formulario.create({
        data: {
          tipo: 'ACTA_NACIMIENTO', folio, estatus: 'PENDIENTE_FIRMA', usuarioId: user.id,
          datos: { animalId, testigo: testigo || null, observaciones: observaciones || null, mvzUsuarioId, mvzNombre: `${mvz.nombre} ${mvz.apellidos}`, solicitanteId: user.id },
        },
      });
      return { modo: 'pendiente' as const, mensaje: `Acta enviada al MVZ ${mvz.nombre} ${mvz.apellidos} para firma. Folio: ${folio}`, formularioId: formulario.id, folio };
    }

    const { datos, nombreArchivo } = await this.buildDatosActa(animalId, { testigo, observaciones });
    const pdfBuffer = await this.pdfRenderer.renderHtmlToPdf(renderActaNacimiento(datos));
    return { modo: 'pdf' as const, pdfBuffer, nombreArchivo };
  }

  async actaNacimientoAprobar(user: AuthUser, formularioId: string) {
    const formulario = await this.prisma.formulario.findUnique({ where: { id: formularioId } });
    if (!formulario) throw new NotFoundException('Formulario no encontrado');
    if (formulario.estatus !== 'PENDIENTE_FIRMA') throw new BadRequestException(`Este acta ya fue procesada (estado: ${formulario.estatus})`);

    const datosF = formulario.datos as Record<string, unknown>;
    if (user.rol !== 'ADMIN' && user.id !== datosF.mvzUsuarioId) throw new ForbiddenException('Solo el MVZ asignado puede aprobar este acta');

    const { datos, nombreArchivo } = await this.buildDatosActa(datosF.animalId as string, {
      testigo: (datosF.testigo as string) || undefined,
      observaciones: (datosF.observaciones as string) || undefined,
    });

    const pdfBuffer = await this.pdfRenderer.renderHtmlToPdf(renderActaNacimiento(datos));

    await this.prisma.formulario.update({ where: { id: formulario.id }, data: { estatus: 'APROBADO', updatedAt: new Date() } });

    return { pdfBuffer, nombreArchivo };
  }

  async actaNacimientoReimprimir(user: AuthUser, formularioId: string) {
    const formulario = await this.prisma.formulario.findUnique({ where: { id: formularioId } });
    if (!formulario) throw new NotFoundException('Formulario no encontrado');
    if (formulario.estatus !== 'APROBADO') throw new BadRequestException(`Solo se pueden reimprimir actas aprobadas (estado actual: ${formulario.estatus})`);

    const datosF = formulario.datos as Record<string, unknown>;
    if (user.rol !== 'ADMIN' && user.id !== datosF.mvzUsuarioId && user.id !== datosF.solicitanteId) {
      throw new ForbiddenException('No tienes permiso para reimprimir este acta');
    }

    const { datos, nombreArchivo } = await this.buildDatosActa(datosF.animalId as string, {
      testigo: (datosF.testigo as string) || undefined,
      observaciones: (datosF.observaciones as string) || undefined,
    });

    const pdfBuffer = await this.pdfRenderer.renderHtmlToPdf(renderActaNacimiento(datos));
    return { pdfBuffer, nombreArchivo };
  }

  async compraventaFirmada(user: AuthUser, formularioId: string) {
    const formulario = await this.prisma.formulario.findUnique({ where: { id: formularioId } });
    if (!formulario) throw new NotFoundException('Formulario no encontrado');
    if (formulario.estatus !== 'APROBADO') throw new BadRequestException(`El contrato debe estar APROBADO (estado: ${formulario.estatus})`);

    const d = formulario.datos as Record<string, any>;
    const partes = [d.compradorUsuarioId, d.vendedorUsuarioId, d.mvzUsuarioId];
    if (user.rol !== 'ADMIN' && user.rol !== 'SUPER_ADMIN' && !partes.includes(user.id)) throw new ForbiddenException('Sin permiso para generar este PDF');

    const animal = await this.prisma.animal.findUnique({ where: { id: d.animalId }, select: { fechaNacimiento: true } });
    const meses = animal ? Math.floor((Date.now() - new Date(animal.fechaNacimiento).getTime()) / (1000 * 60 * 60 * 24 * 30)) : 0;
    const edad = meses >= 12 ? `${Math.floor(meses / 12)} año(s) ${meses % 12} mes(es)` : `${meses} mes(es)`;

    const datos: Datos = {
      LOGO_Union: undefined,
      NUM_FOLIO: formulario.folio,
      NUM_CONTRATO: d.numContrato || undefined,
      FECHA_EMISION: formatFecha(new Date()),
      FECHA_CONTRATO: d.fechaCelebracion ? formatFecha(d.fechaCelebracion) : undefined,
      LUGAR_CONTRATO: d.lugarCelebracion || undefined,
      FECHA_ENTREGA: d.fechaEntrega ? formatFecha(d.fechaEntrega) : undefined,
      NOMBRE_VENDEDOR: d.vendedorNombre || undefined,
      RFC_VENDEDOR: d.vendedorRFC || undefined,
      CURP_VENDEDOR: d.vendedorCURP || undefined,
      DOMICILIO_VENDEDOR: d.vendedorDomicilio || undefined,
      TELEFONO_VENDEDOR: d.vendedorTelefono || undefined,
      EMAIL_VENDEDOR: d.vendedorEmail || undefined,
      RANCHO_VENDEDOR: d.vendedorRancho || undefined,
      CLAVE_UPP_VENDEDOR: d.vendedorClaveUPP || undefined,
      NOMBRE_COMPRADOR: d.compradorNombre || undefined,
      RFC_COMPRADOR: d.compradorRFC || undefined,
      CURP_COMPRADOR: d.compradorCURP || undefined,
      DOMICILIO_COMPRADOR: d.compradorDomicilio || undefined,
      TELEFONO_COMPRADOR: d.compradorTelefono || undefined,
      EMAIL_COMPRADOR: d.compradorEmail || undefined,
      NOMBRE_RANCHO: d.compradorRancho || undefined,
      CLAVE_UPP: d.compradorClaveUPP || undefined,
      NUM_ARETE: d.areteAnimal || undefined,
      NUM_SINIIGA: d.rfidAnimal || undefined,
      RAZA: d.razaAnimal || undefined,
      SEXO: d.sexoAnimal === 'MACHO' ? 'Macho' : 'Hembra',
      COLOR_PELAJE: d.colorAnimal || undefined,
      PESO_KG: d.pesoAnimal != null ? String(d.pesoAnimal) : undefined,
      EDAD_ANIMAL: edad,
      ESPECIE: 'Bovina',
      FUNCION_ZOOTECNICA: d.propositoAnimal || undefined,
      NUM_ARETE_PADRE: d.aretePadre || undefined,
      NUM_ARETE_MADRE: d.areteMadre || undefined,
      ESTADO_SALUD: d.estatusSanitario === 'SANO' ? 'Sano' : d.estatusSanitario,
      NUM_CERTIFICADO: d.numCertificado || undefined,
      FECHA_CERTIFICADO: d.fechaCertificado ? formatFecha(d.fechaCertificado) : undefined,
      RESULTADO_TB: d.resultadoTB || undefined,
      FECHA_PRUEBA_TB: d.fechaTB ? formatFecha(d.fechaTB) : undefined,
      RESULTADO_BR: d.resultadoBR || undefined,
      FECHA_PRUEBA_BR: d.fechaBR ? formatFecha(d.fechaBR) : undefined,
      NOMBRE_MVZ: d.mvzNombre || undefined,
      CEDULA_MVZ: d.cedulaMVZ || undefined,
      VIGENCIA_MVZ: d.vigenciaMVZ ? formatFecha(d.vigenciaMVZ) : undefined,
      PRECIO_UNITARIO_MXN: d.precioUnitario || undefined,
      FORMA_PAGO: d.formaPago || undefined,
      MONEDA: 'MXN',
      OBSERVACIONES: d.clausulasAdicionales || undefined,
    };

    const pdfBuffer = await this.pdfRenderer.renderHtmlToPdf(renderCompraventa(datos));
    return { pdfBuffer, nombreArchivo: `compraventa_${d.areteAnimal}_${formulario.folio}` };
  }

  async compraventa(animalId: string, compradorId: string, datosContrato: Record<string, string> = {}) {
    const [animal, comprador] = await Promise.all([
      this.prisma.animal.findUnique({ where: { id: animalId }, include: { propietario: true, upp: true } }),
      this.prisma.propietario.findUnique({ where: { id: compradorId } }),
    ]);
    if (!animal) throw new NotFoundException('Animal no encontrado');
    if (!comprador) throw new NotFoundException('Comprador no encontrado');

    const [pruebaTB, pruebaBR] = await Promise.all([
      this.prisma.eventoSanitario.findFirst({ where: { animalId, tipo: 'PRUEBA_TB' }, orderBy: { fecha: 'desc' } }),
      this.prisma.eventoSanitario.findFirst({ where: { animalId, tipo: 'PRUEBA_BR' }, orderBy: { fecha: 'desc' } }),
    ]);

    const meses = Math.floor((Date.now() - new Date(animal.fechaNacimiento).getTime()) / (1000 * 60 * 60 * 24 * 30));
    const edad = meses >= 12 ? `${Math.floor(meses / 12)} año(s) ${meses % 12} mes(es)` : `${meses} mes(es)`;

    const vendedor = animal.propietario;
    const upp = animal.upp;
    const dc = datosContrato;

    const datos: Datos = {
      NUM_FOLIO: generarFolio('CV'),
      FECHA_EMISION: formatFecha(new Date()),
      ...(dc.num_contrato && { NUM_CONTRATO: dc.num_contrato }),
      ...(dc.fecha_contrato && { FECHA_CONTRATO: dc.fecha_contrato }),
      ...(dc.lugar_contrato && { LUGAR_CONTRATO: dc.lugar_contrato }),
      NOMBRE_VENDEDOR: `${vendedor.nombre} ${vendedor.apellidos}`,
      ...(vendedor.curp && { CURP_VENDEDOR: vendedor.curp }),
      ...(vendedor.rfc && { RFC_VENDEDOR: vendedor.rfc }),
      ...(vendedor.direccion && { DOMICILIO_VENDEDOR: vendedor.direccion }),
      ...(vendedor.telefono && { TELEFONO_VENDEDOR: vendedor.telefono }),
      ...(vendedor.email && { EMAIL_VENDEDOR: vendedor.email }),
      RANCHO_VENDEDOR: upp.nombre,
      CLAVE_UPP_VENDEDOR: upp.claveUPP,
      NOMBRE_COMPRADOR: `${comprador.nombre} ${comprador.apellidos}`,
      ...(comprador.curp && { CURP_COMPRADOR: comprador.curp }),
      ...(comprador.rfc && { RFC_COMPRADOR: comprador.rfc }),
      ...(comprador.direccion && { DOMICILIO_COMPRADOR: comprador.direccion }),
      ...(comprador.telefono && { TELEFONO_COMPRADOR: comprador.telefono }),
      ...(comprador.email && { EMAIL_COMPRADOR: comprador.email }),
      NOMBRE_RANCHO: upp.nombre,
      MUNICIPIO: upp.municipio,
      ESTADO: upp.estado,
      NUM_ARETE: animal.areteNacional,
      ...(animal.rfidTag && { NUM_SINIIGA: animal.rfidTag }),
      RAZA: animal.raza,
      SEXO: animal.sexo === 'MACHO' ? 'Macho' : 'Hembra',
      ...(animal.color && { COLOR_PELAJE: animal.color }),
      EDAD_ANIMAL: edad,
      ...(animal.peso != null && { PESO_KG: String(animal.peso) }),
      ESPECIE: 'Bovina',
      ...(animal.proposito && { FUNCION_ZOOTECNICA: animal.proposito }),
      ESTADO_SALUD: animal.estatusSanitario === 'SANO' ? 'Sano' : animal.estatusSanitario,
      ...(pruebaTB?.resultado && { RESULTADO_TB: pruebaTB.resultado }),
      ...(pruebaTB?.fecha && { FECHA_PRUEBA_TB: formatFecha(pruebaTB.fecha) }),
      ...(pruebaBR?.resultado && { RESULTADO_BR: pruebaBR.resultado }),
      ...(pruebaBR?.fecha && { FECHA_PRUEBA_BR: formatFecha(pruebaBR.fecha) }),
      ...(dc.precio_unitario && { PRECIO_UNITARIO_MXN: dc.precio_unitario }),
      ...(dc.precio_letra && { PRECIO_LETRA: dc.precio_letra }),
      MONEDA: dc.moneda || 'MXN',
      ...(dc.forma_pago && { FORMA_PAGO: dc.forma_pago }),
      ...(dc.cuenta_bancaria && { CUENTA_BANCARIA: dc.cuenta_bancaria }),
      ...(dc.fecha_entrega && { FECHA_ENTREGA: dc.fecha_entrega }),
      ...(dc.nombre_mvz && { NOMBRE_MVZ: dc.nombre_mvz }),
      ...(dc.cedula_mvz && { CEDULA_MVZ: dc.cedula_mvz }),
      ...(dc.vigencia_mvz && { VIGENCIA_MVZ: dc.vigencia_mvz }),
      ...(dc.observaciones && { OBSERVACIONES: dc.observaciones }),
    };

    const pdfBuffer = await this.pdfRenderer.renderHtmlToPdf(renderCompraventa(datos));
    return { pdfBuffer, nombreArchivo: `compraventa_${animal.areteNacional}` };
  }

  async programacionPruebas(uppId: string, datosProgramacion: Record<string, string> = {}) {
    const upp = await this.prisma.uPP.findUnique({ where: { id: uppId }, include: { propietario: true, animales: { where: { activo: true }, select: { id: true } } } });
    if (!upp) throw new NotFoundException('UPP no encontrada');

    const dp = datosProgramacion;
    const totalAnimales = upp.animales.length;

    const datos: Datos = {
      FECHA_PROGRAMACION: formatFecha(new Date()),
      PROPIETARIO: `${upp.propietario.nombre} ${upp.propietario.apellidos}`,
      RANCHO: upp.nombre,
      MUNICIPIO: upp.municipio,
      ...(upp.direccion && { DOMICILIO: upp.direccion }),
      ...(upp.tipoExplotacion && { FUNCION_ZOOTECNICA: upp.tipoExplotacion }),
      NUM_ANIMALES_TB: dp.num_animales_tb || String(totalAnimales),
      NUM_ANIMALES_BR: dp.num_animales_br || String(totalAnimales),
      ...(dp.num_solicitud && { NUM_SOLICITUD: dp.num_solicitud }),
      ...(dp.ddr_no && { DDR_NO: dp.ddr_no }),
      ...(dp.motivo_prueba && { MOTIVO_PRUEBA: dp.motivo_prueba }),
      ...(dp.fecha_prueba && { FECHA_PRUEBA: dp.fecha_prueba }),
      ...(dp.hora_inicio && { HORA_INICIO: dp.hora_inicio }),
      ...(dp.nombre_mvz_aprobado && { NOMBRE_MVZ_APROBADO: dp.nombre_mvz_aprobado }),
      ...(dp.credencial_mvz_aprobado && { CREDENCIAL_MVZ_APROBADO: dp.credencial_mvz_aprobado }),
      ...(dp.vigencia_mvz_aprobado && { VIGENCIA_MVZ_APROBADO: dp.vigencia_mvz_aprobado }),
      ...(dp.nombre_mvz_supervisor && { NOMBRE_MVZ_SUPERVISOR: dp.nombre_mvz_supervisor }),
    };

    const pdfBuffer = await this.pdfRenderer.renderHtmlToPdf(renderProgramacionPruebas(datos));
    return { pdfBuffer, nombreArchivo: `programacion_pruebas_${upp.claveUPP}` };
  }

  async solicitudPrueba(uppId: string, motivoNumero: number, datosSolicitud: Record<string, string> = {}) {
    if (!motivoNumero || motivoNumero < 1 || motivoNumero > 14) throw new BadRequestException('motivo_numero debe ser un número entre 1 y 14');

    const upp = await this.prisma.uPP.findUnique({ where: { id: uppId }, include: { propietario: true, animales: { where: { activo: true }, select: { id: true } } } });
    if (!upp) throw new NotFoundException('UPP no encontrada');

    const ds = datosSolicitud;
    const totalAnimales = upp.animales.length;

    const checkboxes: Record<string, string> = {};
    for (let i = 1; i <= 14; i++) checkboxes[String(i)] = i === motivoNumero ? '✓' : '';

    const datos: Datos = {
      NUM_FOLIO: generarFolio('SOL'),
      FECHA_SOLICITUD: formatFecha(new Date()),
      NOMBRE_SOLICITANTE: ds.nombre_solicitante || `${upp.propietario.nombre} ${upp.propietario.apellidos}`,
      NOMBRE_PREDIO: ds.nombre_predio || upp.nombre,
      MUNICIPIO: upp.municipio,
      UPP_PSG: upp.claveUPP,
      ...(upp.propietario.telefono && { TELEFONOS: upp.propietario.telefono }),
      CABEZAS_TB: ds.cabezas_tb || String(totalAnimales),
      CABEZAS_BR: ds.cabezas_br || String(totalAnimales),
      ...(ds.num_expediente && { NUM_EXPEDIENTE: ds.num_expediente }),
      ...(ds.nombre_ejido && { NOMBRE_EJIDO: ds.nombre_ejido }),
      ...(ds.localidad && { LOCALIDAD: ds.localidad }),
      ...(ds.colindante && { COLINDANTE: ds.colindante }),
      ...(ds.cantidad_productores && { CANTIDAD_PRODUCTORES: ds.cantidad_productores }),
      ...(ds.folio_aretes && { FOLIO_ARETES: ds.folio_aretes }),
      ...(ds.total_aretes && { TOTAL_ARETES: ds.total_aretes }),
      ...(ds.nombre_medico && { NOMBRE_MEDICO: ds.nombre_medico }),
      ...(ds.fecha_hora_prueba && { FECHA_HORA_PRUEBA: ds.fecha_hora_prueba }),
      ...(ds.nombre_quien_recibe && { NOMBRE_QUIEN_RECIBE: ds.nombre_quien_recibe }),
      ...checkboxes,
    };

    const pdfBuffer = await this.pdfRenderer.renderHtmlToPdf(renderSolicitudPrueba(datos));
    return { pdfBuffer, nombreArchivo: `solicitud_prueba_${upp.claveUPP}` };
  }

  async solicitudExportacion(animalIds: string[], datosExportacion: Record<string, string> = {}) {
    if (!animalIds.length) throw new BadRequestException('Se requiere al menos un animalId en animalIds[]');
    if (animalIds.length > 10) throw new BadRequestException('Máximo 10 animales por solicitud de exportación');

    const animales = await this.prisma.animal.findMany({ where: { id: { in: animalIds }, activo: true }, include: { propietario: true, upp: true } });
    if (!animales.length) throw new NotFoundException('No se encontraron animales activos');

    const ref = animales[0];
    const upp = ref.upp;
    const propietario = ref.propietario;
    const de = datosExportacion;

    const filasAnimales: Record<string, string> = {};
    for (let i = 1; i <= 10; i++) {
      const a = animales[i - 1];
      filasAnimales[`ARETE_${i}`] = a?.areteNacional ?? '';
      filasAnimales[`SINIIGA_${i}`] = a?.rfidTag ?? '';
      filasAnimales[`RAZA_${i}`] = a?.raza ?? '';
      filasAnimales[`SEXO_${i}`] = a ? (a.sexo === 'MACHO' ? 'M' : 'H') : '';
      filasAnimales[`PRUEBA_${i}`] = a ? (a.estatusSanitario === 'SANO' ? 'Negativo' : a.estatusSanitario) : '';
    }

    const datos: Datos = {
      NUM_FOLIO: generarFolio('EXP'),
      FECHA_EMISION: formatFecha(new Date()),
      PROPIETARIO: `${propietario.nombre} ${propietario.apellidos}`,
      NOMBRE_RANCHO: upp.nombre,
      RANCHO: upp.nombre,
      MUNICIPIO: upp.municipio,
      ESTADO: upp.estado,
      ...(upp.direccion && { DOMICILIO: upp.direccion }),
      ...(upp.tipoExplotacion && { FUNCION_ZOOTECNICA: upp.tipoExplotacion }),
      NUM_ANIMALES_TB: de.num_animales_tb || String(animales.length),
      NUM_ANIMALES_BR: de.num_animales_br || String(animales.length),
      ...(de.num_solicitud && { NUM_SOLICITUD: de.num_solicitud }),
      ...(de.ddr_no && { DDR_NO: de.ddr_no }),
      ...(de.fecha_programacion && { FECHA_PROGRAMACION: de.fecha_programacion }),
      ...(de.motivo_prueba && { MOTIVO_PRUEBA: de.motivo_prueba }),
      ...(de.fecha_prueba && { FECHA_PRUEBA: de.fecha_prueba }),
      ...(de.hora_inicio && { HORA_INICIO: de.hora_inicio }),
      ...(de.nombre_mvz_aprobado && { NOMBRE_MVZ_APROBADO: de.nombre_mvz_aprobado }),
      ...(de.credencial_mvz_aprobado && { CREDENCIAL_MVZ_APROBADO: de.credencial_mvz_aprobado }),
      ...(de.vigencia_mvz_aprobado && { VIGENCIA_MVZ_APROBADO: de.vigencia_mvz_aprobado }),
      ...(de.nombre_mvz_supervisor && { NOMBRE_MVZ_SUPERVISOR: de.nombre_mvz_supervisor }),
      ...(de.observaciones && { OBSERVACIONES: de.observaciones }),
      ...filasAnimales,
    };

    const pdfBuffer = await this.pdfRenderer.renderHtmlToPdf(renderSolicitudExportacion(datos));
    return { pdfBuffer, nombreArchivo: `solicitud_exportacion_${upp.claveUPP}` };
  }
}
