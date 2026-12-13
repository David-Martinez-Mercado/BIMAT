import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TipoFormulario } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthUser } from '../../auth/decorators/current-user.decorator';
import { CrearGuiaReemoInput } from './dto/crear-guia-reemo.input';
import { CrearConstanciaInput } from './dto/crear-constancia.input';
import { CrearSolicitudTbBrInput } from './dto/crear-solicitud-tb-br.input';
import { CrearCompraventaInput } from './dto/crear-compraventa.input';
import { MvzDatosInput } from './dto/mvz-datos.input';

type Datos = Record<string, unknown>;

function generarFolio(tipo: string): string {
  const prefijos: Record<string, string> = { GUIA_REEMO: 'GR', CERTIFICADO_ZOOSANITARIO: 'CZ', SOLICITUD_TB_BR: 'TB' };
  const num = Math.floor(Math.random() * 9000000) + 1000000;
  return `${prefijos[tipo] || 'FO'}-DGO-${new Date().getFullYear()}-${num}`;
}

@Injectable()
export class FormulariosService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(user: AuthUser, tipo?: TipoFormulario, estatus?: string) {
    const where: Prisma.FormularioWhereInput = {};
    if (tipo) where.tipo = tipo;
    if (estatus) where.estatus = estatus;

    if (user.rol === 'PRODUCTOR') {
      where.OR = [{ usuarioId: user.id }, { datos: { path: ['vendedorUsuarioId'], equals: user.id } }];
    } else if (user.rol === 'MVZ') {
      where.OR = [{ usuarioId: user.id }, { datos: { path: ['mvzUsuarioId'], equals: user.id } }];
    }

    return this.prisma.formulario.findMany({
      where, orderBy: { createdAt: 'desc' },
      include: { usuario: { select: { nombre: true, apellidos: true, rol: true } } },
    });
  }

  findOne(id: string) {
    return this.prisma.formulario.findUnique({
      where: { id },
      include: { usuario: { select: { nombre: true, apellidos: true } } },
    }).then((f) => {
      if (!f) throw new NotFoundException('No encontrado');
      return f;
    });
  }

  async crearGuiaReemo(userId: string, input: CrearGuiaReemoInput) {
    const miId = await this.prisma.propietario.findFirst({ where: { usuarioId: userId }, select: { id: true } });
    const [animales, origen, destino] = await Promise.all([
      this.prisma.animal.findMany({ where: { id: { in: input.animalIds } }, include: { propietario: true, upp: true } }),
      this.prisma.uPP.findUnique({ where: { id: input.uppOrigenId }, include: { propietario: true } }),
      input.uppDestinoId ? this.prisma.uPP.findUnique({ where: { id: input.uppDestinoId }, include: { propietario: true } }) : Promise.resolve(null),
    ]);

    const propOrigen = origen?.propietario;
    const propDestino = destino?.propietario;
    const folio = generarFolio('GUIA_REEMO');

    return this.prisma.formulario.create({
      data: {
        tipo: 'GUIA_REEMO', folio, usuarioId: userId, estatus: 'BORRADOR',
        datos: {
          tipo: 'GUIA_REEMO', folio,
          propietarioOrigen: propOrigen ? `${propOrigen.nombre} ${propOrigen.apellidos}` : '',
          curpOrigen: propOrigen?.curp, telefonoOrigen: propOrigen?.telefono,
          uppOrigen: origen?.nombre, claveUppOrigen: origen?.claveUPP, municipioOrigen: origen?.municipio,
          propietarioDestino: propDestino ? `${propDestino.nombre} ${propDestino.apellidos}` : 'N/A',
          uppDestino: destino?.nombre || 'N/A', claveUppDestino: destino?.claveUPP || '', municipioDestino: destino?.municipio || '',
          animales: animales.map((a) => ({ arete: a.areteNacional, raza: a.raza, sexo: a.sexo, color: a.color, peso: a.peso, estatusSanitario: a.estatusSanitario })),
          totalAnimales: animales.length,
          motivoMovimiento: input.motivoMovimiento || 'Movilización',
          transportista: input.transportista || '', placas: input.placas || '',
          fechaEmision: new Date().toISOString(),
          vigenciaHasta: new Date(Date.now() + (input.vigenciaDias || 5) * 86400000).toISOString(),
          estatusSanitarioOrigen: origen?.estatusSanitario,
          requiereAprobacionDestino: !!(destino && propDestino && miId?.id !== propDestino.id),
        },
      },
    });
  }

  async crearConstancia(user: AuthUser, input: CrearConstanciaInput) {
    if (user.rol !== 'MVZ' && user.rol !== 'ADMIN') throw new ForbiddenException('Solo MVZ puede emitir constancias');

    const upp = await this.prisma.uPP.findUnique({ where: { id: input.uppId }, include: { propietario: true } });
    const animales = await this.prisma.animal.findMany({
      where: { id: { in: input.animalIds } },
      select: { areteNacional: true, nombre: true, raza: true, sexo: true, estatusSanitario: true, peso: true },
    });

    const folio = generarFolio('CERTIFICADO_ZOOSANITARIO');
    return this.prisma.formulario.create({
      data: {
        tipo: 'CERTIFICADO_ZOOSANITARIO', folio, usuarioId: user.id, estatus: 'BORRADOR',
        datos: {
          tipo: 'CERTIFICADO_ZOOSANITARIO', folio,
          propietario: upp?.propietario ? `${upp.propietario.nombre} ${upp.propietario.apellidos}` : '',
          curp: upp?.propietario?.curp,
          upp: upp?.nombre, claveUpp: upp?.claveUPP, municipio: upp?.municipio,
          animales: animales.map((a) => ({ arete: a.areteNacional, nombre: a.nombre, raza: a.raza, sexo: a.sexo, estatus: a.estatusSanitario, peso: a.peso })),
          totalAnimales: animales.length,
          mvzNombre: input.mvzNombre || '', mvzCedula: input.mvzCedula || '',
          dictamen: input.dictamen || 'FAVORABLE', observaciones: input.observaciones || '',
          fechaEmision: new Date().toISOString(),
          vigenciaHasta: new Date(Date.now() + 30 * 86400000).toISOString(),
        },
      },
    });
  }

  async crearSolicitudTbBr(userId: string, input: CrearSolicitudTbBrInput) {
    const [upp, animalesUPP, mvzUsuario] = await Promise.all([
      this.prisma.uPP.findUnique({ where: { id: input.uppId }, include: { propietario: true } }),
      this.prisma.animal.findMany({ where: { uppId: input.uppId, activo: true }, select: { id: true, areteNacional: true, rfidTag: true, raza: true, sexo: true, estatusSanitario: true } }),
      input.mvzUsuarioId ? this.prisma.usuario.findUnique({ where: { id: input.mvzUsuarioId }, select: { id: true, nombre: true, apellidos: true } }) : Promise.resolve(null),
    ]);
    const prop = upp?.propietario;
    const folio = generarFolio('SOLICITUD_TB_BR');
    const aretesList = animalesUPP.map((a) => a.areteNacional).join(', ');

    const formulario = await this.prisma.formulario.create({
      data: {
        tipo: 'SOLICITUD_TB_BR', folio, usuarioId: userId, estatus: 'ENVIADO',
        datos: {
          tipo: 'SOLICITUD_TB_BR', folio, uppId: input.uppId,
          propietario: prop ? `${prop.nombre} ${prop.apellidos}` : '',
          curp: prop?.curp, telefono: prop?.telefono,
          upp: upp?.nombre, claveUpp: upp?.claveUPP, municipio: upp?.municipio,
          totalAnimalesPrueba: animalesUPP.length,
          cabezas_tb: String(animalesUPP.length), cabezas_br: String(animalesUPP.length),
          folio_aretes: aretesList, total_aretes: String(animalesUPP.length),
          animalesIds: animalesUPP.map((a) => a.id),
          animales: animalesUPP,
          motivo_numero: input.motivoNumero || null,
          mvzUsuarioId: input.mvzUsuarioId || null,
          mvzNombre: mvzUsuario ? `${mvzUsuario.nombre} ${mvzUsuario.apellidos}` : null,
          fechaSolicitada: input.fechaSolicitada || '', observaciones: input.observaciones || '',
          fechaSolicitud: new Date().toISOString(),
        },
      },
    });

    if (animalesUPP.length > 0) {
      await this.prisma.alertaIoT.createMany({
        data: animalesUPP.map((a) => ({
          tipo: 'SOLICITUD_PRUEBA',
          mensaje: `Se ha solicitado prueba TB/BR para tu rancho "${upp?.nombre}". Folio: ${folio}${mvzUsuario ? `. MVZ asignado: ${mvzUsuario.nombre} ${mvzUsuario.apellidos}` : ''}`,
          severidad: 'MEDIA', animalId: a.id, leida: false,
        })),
        skipDuplicates: true,
      });
    }
    await this.prisma.alertaIoT.create({
      data: { tipo: 'SOLICITUD_PRUEBA_ADMIN', mensaje: `Nueva solicitud TB/BR para rancho "${upp?.nombre}" (${animalesUPP.length} animales). Folio: ${folio}`, severidad: 'MEDIA', leida: false },
    });

    return formulario;
  }

  async editar(user: AuthUser, id: string, datos: unknown) {
    const form = await this.prisma.formulario.findUnique({ where: { id } });
    if (!form) throw new NotFoundException('No encontrado');
    if (form.estatus !== 'BORRADOR') throw new BadRequestException('Solo se pueden editar formularios en borrador');
    if (form.usuarioId !== user.id && user.rol !== 'ADMIN') throw new ForbiddenException('Solo el creador puede editar');
    return this.prisma.formulario.update({ where: { id }, data: { datos: datos as Prisma.InputJsonValue } });
  }

  async cambiarEstatus(user: AuthUser, id: string, estatus: string) {
    const form = await this.prisma.formulario.findUnique({ where: { id } });
    if (!form) throw new NotFoundException('No encontrado');

    if (estatus === 'ENVIADO' && form.estatus !== 'BORRADOR') throw new BadRequestException('Solo borradores se pueden enviar');
    if (estatus === 'APROBADO' || estatus === 'RECHAZADO') {
      if (user.rol !== 'ADMIN') throw new ForbiddenException('Solo el administrador puede aprobar o rechazar');
      if (form.estatus !== 'ENVIADO') throw new BadRequestException('Solo formularios enviados se pueden aprobar/rechazar');
    }

    return this.prisma.formulario.update({ where: { id }, data: { estatus } });
  }

  // ─── Compraventa ─────────────────────────────────────────────────────────

  async crearCompraventa(user: AuthUser, input: CrearCompraventaInput) {
    const animal = await this.prisma.animal.findUnique({
      where: { id: input.animalId },
      include: { propietario: true, upp: true, madre: { select: { areteNacional: true, raza: true } } },
    });
    if (!animal) throw new NotFoundException('Animal no encontrado');

    const [compradorProp, compradorUsuario, vendedorUsuario, compradorUPP, mvz] = await Promise.all([
      this.prisma.propietario.findFirst({ where: { usuarioId: user.id } }),
      this.prisma.usuario.findUnique({ where: { id: user.id }, select: { email: true, nombre: true, apellidos: true } }),
      this.prisma.usuario.findFirst({ where: { propiedades: { some: { id: animal.propietarioId } } }, select: { id: true, email: true } }),
      input.compradorUPPId ? this.prisma.uPP.findUnique({ where: { id: input.compradorUPPId } }) : Promise.resolve(null),
      input.mvzUsuarioId ? this.prisma.usuario.findUnique({ where: { id: input.mvzUsuarioId }, select: { id: true, nombre: true, apellidos: true, cedulaProfesional: true } }) : Promise.resolve(null),
    ]);

    const folio = `CV-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 9000) + 1000)}`;
    const numCont = `CONT-DGO-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 90000) + 10000)}`;

    const formulario = await this.prisma.formulario.create({
      data: {
        tipo: 'CONTRATO_COMPRAVENTA', folio, estatus: 'BORRADOR', usuarioId: user.id,
        datos: {
          etapa: 'borrador_comprador', numContrato: numCont,
          animalId: input.animalId,
          areteAnimal: animal.areteNacional, rfidAnimal: animal.rfidTag || null,
          razaAnimal: animal.raza, sexoAnimal: animal.sexo, colorAnimal: animal.color || null,
          pesoAnimal: animal.peso || null, propositoAnimal: animal.proposito || null,
          areteMadre: animal.madre?.areteNacional || null, razaMadre: animal.madre?.raza || null,
          aretePadre: animal.areteNacionalPadre || null, razaPadre: animal.razaPadre || null,
          estatusSanitario: animal.estatusSanitario,
          vendedorPropietarioId: animal.propietarioId,
          vendedorUsuarioId: vendedorUsuario?.id || null,
          vendedorEmail: vendedorUsuario?.email || null,
          vendedorNombre: `${animal.propietario.nombre} ${animal.propietario.apellidos}`,
          vendedorRFC: animal.propietario.rfc || null, vendedorCURP: animal.propietario.curp || null,
          vendedorDomicilio: animal.propietario.direccion || null, vendedorTelefono: animal.propietario.telefono || null,
          vendedorRancho: animal.upp.nombre, vendedorClaveUPP: animal.upp.claveUPP,
          compradorUsuarioId: user.id,
          compradorEmail: compradorUsuario?.email || null,
          compradorNombre: compradorProp ? `${compradorProp.nombre} ${compradorProp.apellidos}` : `${compradorUsuario?.nombre} ${compradorUsuario?.apellidos}`,
          compradorRFC: compradorProp?.rfc || null, compradorCURP: compradorProp?.curp || null,
          compradorDomicilio: compradorProp?.direccion || null, compradorTelefono: compradorProp?.telefono || null,
          compradorUPPId: input.compradorUPPId || null,
          compradorRancho: compradorUPP?.nombre || null, compradorClaveUPP: compradorUPP?.claveUPP || null,
          fechaCelebracion: input.fechaCelebracion || null, lugarCelebracion: input.lugarCelebracion || null,
          fechaEntrega: input.fechaEntrega || null, precioUnitario: input.precioUnitario || null,
          formaPago: input.formaPago || null, clausulasAdicionales: input.clausulasAdicionales || null,
          mvzUsuarioId: input.mvzUsuarioId || null,
          mvzNombre: mvz ? `${mvz.nombre} ${mvz.apellidos}` : null,
          mvzCedula: mvz?.cedulaProfesional || null,
        },
      },
    });

    return { mensaje: `Contrato borrador creado. Folio: ${folio}`, formularioId: formulario.id, folio };
  }

  private async cargarCompraventa(id: string) {
    const form = await this.prisma.formulario.findUnique({ where: { id } });
    if (!form || form.tipo !== 'CONTRATO_COMPRAVENTA') throw new NotFoundException('No encontrado');
    return { form, d: form.datos as Datos };
  }

  async compraventaEnviar(user: AuthUser, id: string) {
    const { form, d } = await this.cargarCompraventa(id);
    if (form.usuarioId !== user.id && user.rol !== 'ADMIN') throw new ForbiddenException('Solo el comprador puede enviar');
    if (form.estatus !== 'BORRADOR') throw new BadRequestException('Solo borradores pueden enviarse');
    await this.prisma.formulario.update({ where: { id }, data: { estatus: 'ENVIADO', datos: { ...d, etapa: 'pendiente_vendedor' } } });
    return { mensaje: 'Contrato enviado al vendedor para revisión' };
  }

  async compraventaAceptar(user: AuthUser, id: string) {
    const { form, d } = await this.cargarCompraventa(id);
    if (user.id !== d.vendedorUsuarioId && user.rol !== 'ADMIN') throw new ForbiddenException('Solo el vendedor puede aceptar');
    if (form.estatus !== 'ENVIADO') throw new BadRequestException('Debe estar en estado ENVIADO');
    await this.prisma.formulario.update({
      where: { id }, data: { estatus: 'PENDIENTE_FIRMA', datos: { ...d, etapa: 'pendiente_mvz', vendedorAceptoEn: new Date().toISOString() } },
    });
    return { mensaje: 'Contrato aceptado. Enviado al MVZ para inspección.' };
  }

  async compraventaRechazar(user: AuthUser, id: string, motivo?: string) {
    const { form, d } = await this.cargarCompraventa(id);
    if (user.id !== d.vendedorUsuarioId && user.rol !== 'ADMIN') throw new ForbiddenException('Solo el vendedor puede rechazar');
    if (form.estatus !== 'ENVIADO') throw new BadRequestException('Debe estar en estado ENVIADO');
    await this.prisma.formulario.update({
      where: { id }, data: { estatus: 'RECHAZADO', datos: { ...d, etapa: 'rechazado', motivoRechazo: motivo || '', rechazadoEn: new Date().toISOString() } },
    });
    return { mensaje: 'Contrato rechazado.' };
  }

  async compraventaMvzDatos(user: AuthUser, id: string, input: MvzDatosInput) {
    const { form, d } = await this.cargarCompraventa(id);
    if (user.id !== d.mvzUsuarioId && user.rol !== 'ADMIN') throw new ForbiddenException('Solo el MVZ asignado puede completar');
    if (form.estatus !== 'PENDIENTE_FIRMA') throw new BadRequestException('Debe estar PENDIENTE_FIRMA');
    await this.prisma.formulario.update({
      where: { id },
      data: {
        estatus: 'APROBADO',
        datos: {
          ...d, etapa: 'completado',
          numCertificado: input.numCertificado || null, fechaCertificado: input.fechaCertificado || null,
          resultadoTB: input.resultadoTB || null, fechaTB: input.fechaTB || null,
          resultadoBR: input.resultadoBR || null, fechaBR: input.fechaBR || null,
          cedulaMVZ: input.cedulaMVZ || d.mvzCedula || null,
          vigenciaMVZ: input.vigenciaMVZ || null, mvzCompletadoEn: new Date().toISOString(),
        },
      },
    });
    return { mensaje: 'Datos veterinarios guardados. Contrato listo para generar PDF.' };
  }
}
