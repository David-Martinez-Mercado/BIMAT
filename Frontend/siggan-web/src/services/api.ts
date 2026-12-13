import axios from 'axios';
import { gql } from './graphqlClient';
import { REST_URL } from './config';

// Endpoints REST que sobreviven la migración a GraphQL: multipart (documentos) y
// binarios/PDF (generar-documentos, formularios/pdf) — GraphQL maneja mal ambos casos.
export const REST_BASE = REST_URL;
const restApi = axios.create({ baseURL: REST_BASE, withCredentials: true });

const USUARIO_FIELDS = `
  id email nombre apellidos rol estatus esSuperAdmin esPrimario telefono rfc curp direccion
  municipio estado cedulaProfesional credencialSenasica vigenciaCredencial ddr
  motivoSuspension tipoSuspension suspendidoAt createdAt
  documentos { id tipo nombreArchivo createdAt }
`;

// ───────────────────────── Auth ─────────────────────────
export const login = async (email: string, password: string) => {
  const data = await gql<{ login: any }>(`mutation($input: LoginInput!) { login(input: $input) { ${USUARIO_FIELDS} } }`, { input: { email, password } });
  return { data: { usuario: data.login } };
};

export const logout = async () => {
  await gql(`mutation { logout }`);
  return { data: {} };
};

export const me = async () => {
  const data = await gql<{ me: any }>(`query { me { ${USUARIO_FIELDS} } }`);
  return { data: { usuario: data.me } };
};

export const registroAgricultor = async (input: any) => {
  const data = await gql<{ registroAgricultor: any }>(`mutation($input: RegistroAgricultorInput!) { registroAgricultor(input: $input) { ${USUARIO_FIELDS} } }`, { input });
  return { data: { usuario: data.registroAgricultor } };
};

export const registroMedico = async (input: any) => {
  const data = await gql<{ registroMedico: any }>(`mutation($input: RegistroMedicoInput!) { registroMedico(input: $input) { ${USUARIO_FIELDS} } }`, { input });
  return { data: { usuario: data.registroMedico } };
};

// ───────────────────────── Animales ─────────────────────────
const ANIMAL_FIELDS = `
  id areteNacional areteExportacion rfidTag loraNodeId nombre raza razaPadre sexo color peso pesoNacimiento
  condicionCorporal fechaNacimiento horaNacimiento proposito estatusSanitario activo esGemelar
  numCriaCamada areteNacionalPadre irisHash propietarioId uppId createdAt
  propietario { id nombre apellidos municipio telefono }
  upp { id nombre claveUPP municipio }
  madre { id nombre areteNacional sexo }
  crias { id nombre areteNacional sexo }
`;

export const getAnimales = async (params: any = {}) => {
  const { page, limit, ...rest } = params;
  const data = await gql<{ animales: any }>(
    `query($pagina: Int, $limite: Int, $buscar: String, $raza: String, $sexo: String, $estatus: String, $propietarioId: ID, $uppId: ID) {
      animales(pagina: $pagina, limite: $limite, buscar: $buscar, raza: $raza, sexo: $sexo, estatus: $estatus, propietarioId: $propietarioId, uppId: $uppId) {
        total pagina totalPaginas
        data { ${ANIMAL_FIELDS} }
      }
    }`,
    { pagina: page, limite: limit, ...rest },
  );
  return { data: data.animales };
};

export const getAnimal = async (id: string) => {
  const data = await gql<{ animal: any }>(
    `query($id: ID!) { animal(id: $id) {
      ${ANIMAL_FIELDS}
      eventos { id tipo descripcion fecha resultado mvzResponsable cedulaMvz observaciones lote proximaFecha createdAt }
      aretes { id tipoArete numeroArete accion motivo fecha }
      lecturas { id temperatura latitud longitud timestamp }
    } }`,
    { id },
  );
  return { data: data.animal };
};

export const getAnimalPorArete = async (arete: string) => {
  const data = await gql<{ animalPorArete: any }>(`query($arete: String!) { animalPorArete(arete: $arete) { ${ANIMAL_FIELDS} } }`, { arete });
  return { data: data.animalPorArete };
};

export const createAnimal = async (input: any) => {
  const data = await gql<{ crearAnimal: any }>(`mutation($input: CreateAnimalInput!) { crearAnimal(input: $input) { solicitudExportacionPendiente animal { ${ANIMAL_FIELDS} } } }`, { input });
  // El REST viejo devolvía el animal aplanado junto con la bandera de exportación
  // (`{ ...animal, solicitudExportacionPendiente }`) — se preserva esa forma plana en vez de
  // la envoltura {animal, solicitudExportacionPendiente} de la mutation para no tocar los
  // call sites existentes (AnimalNuevoPage lee res.data.areteNacional directo).
  return { data: { ...data.crearAnimal.animal, solicitudExportacionPendiente: data.crearAnimal.solicitudExportacionPendiente } };
};

export const updateAnimal = async (id: string, input: any) => {
  const data = await gql<{ actualizarAnimal: any }>(`mutation($id: ID!, $input: UpdateAnimalInput!) { actualizarAnimal(id: $id, input: $input) { ${ANIMAL_FIELDS} } }`, { id, input });
  return { data: data.actualizarAnimal };
};

export const cambiarProposito = async (id: string, proposito: string) => {
  const data = await gql<{ cambiarProposito: any }>(`mutation($id: ID!, $input: CambiarPropositoInput!) { cambiarProposito(id: $id, input: $input) { mensaje animal { ${ANIMAL_FIELDS} } } }`, { id, input: { proposito } });
  // El REST viejo respondía con la clave en inglés `message` (no `mensaje`, a diferencia del
  // resto de la API) — se preserva tal cual para no tocar los call sites existentes.
  return { data: { message: data.cambiarProposito.mensaje, animal: data.cambiarProposito.animal } };
};

export const cambiarEstatus = async (id: string, estatusSanitario: string, observaciones?: string) => {
  const data = await gql<{ cambiarEstatus: any }>(`mutation($id: ID!, $input: CambiarEstatusInput!) { cambiarEstatus(id: $id, input: $input) { mensaje animal { ${ANIMAL_FIELDS} } } }`, { id, input: { estatusSanitario, observaciones } });
  return { data: { message: data.cambiarEstatus.mensaje, animal: data.cambiarEstatus.animal } };
};

export const deleteAnimal = async (id: string) => {
  const data = await gql<{ eliminarAnimal: any }>(`mutation($id: ID!) { eliminarAnimal(id: $id) { mensaje } }`, { id });
  return { data: data.eliminarAnimal };
};

// ───────────────────────── Propietarios ─────────────────────────
const PROPIETARIO_FIELDS = `id nombre apellidos email telefono rfc curp direccion municipio estado totalAnimales totalUpps createdAt`;

export const getPropietarios = async (params: any = {}) => {
  const data = await gql<{ propietarios: any }>(`query($buscar: String, $municipio: String) { propietarios(buscar: $buscar, municipio: $municipio) { ${PROPIETARIO_FIELDS} } }`, params);
  return { data: data.propietarios };
};

export const getMiPropietario = async () => {
  const data = await gql<{ miPropietario: any }>(`query { miPropietario { ${PROPIETARIO_FIELDS} } }`);
  return { data: data.miPropietario };
};

export const getPropietario = async (id: string) => {
  const data = await gql<{ propietario: any }>(`query($id: ID!) { propietario(id: $id) { ${PROPIETARIO_FIELDS} } }`, { id });
  return { data: data.propietario };
};

export const createPropietario = async (input: any) => {
  const data = await gql<{ crearPropietario: any }>(`mutation($input: CreatePropietarioInput!) { crearPropietario(input: $input) { ${PROPIETARIO_FIELDS} } }`, { input });
  return { data: data.crearPropietario };
};

export const updatePropietario = async (id: string, input: any) => {
  const data = await gql<{ actualizarPropietario: any }>(`mutation($id: ID!, $input: UpdatePropietarioInput!) { actualizarPropietario(id: $id, input: $input) { ${PROPIETARIO_FIELDS} } }`, { id, input });
  return { data: data.actualizarPropietario };
};

// ───────────────────────── UPPs ─────────────────────────
const UPP_FIELDS = `
  id claveUPP nombre municipio estado direccion telefono email latitud longitud
  superficieHa capacidadAnimales tipoExplotacion estatusSanitario activa totalAnimales propietarioId createdAt
  estatusAprobacion motivoRechazo loraNetworkKey
  propietario { id nombre apellidos }
`;

export const getUPPs = async (params: any = {}) => {
  const data = await gql<{ upps: any }>(`query($buscar: String, $municipio: String, $estatus: String, $propietarioId: ID) { upps(buscar: $buscar, municipio: $municipio, estatus: $estatus, propietarioId: $propietarioId) { ${UPP_FIELDS} } }`, params);
  return { data: data.upps };
};

export const getUPP = async (id: string) => {
  const data = await gql<{ upp: any }>(`query($id: ID!) { upp(id: $id) { ${UPP_FIELDS} } }`, { id });
  return { data: data.upp };
};

export const createUPP = async (input: any) => {
  const data = await gql<{ crearUpp: any }>(`mutation($input: CreateUppInput!) { crearUpp(input: $input) { ${UPP_FIELDS} } }`, { input });
  return { data: data.crearUpp };
};

export const updateUPP = async (id: string, input: any) => {
  const data = await gql<{ actualizarUpp: any }>(`mutation($id: ID!, $input: UpdateUppInput!) { actualizarUpp(id: $id, input: $input) { ${UPP_FIELDS} } }`, { id, input });
  return { data: data.actualizarUpp };
};

export const getUppsPendientes = async () => {
  const data = await gql<{ uppsPendientes: any }>(`query { uppsPendientes { ${UPP_FIELDS} } }`);
  return { data: data.uppsPendientes };
};

export const aprobarUpp = async (id: string) => {
  const data = await gql<{ aprobarUpp: any }>(`mutation($id: ID!) { aprobarUpp(id: $id) { mensaje } }`, { id });
  return { data: { mensaje: data.aprobarUpp.mensaje } };
};

export const rechazarUpp = async (id: string, motivo?: string) => {
  const data = await gql<{ rechazarUpp: any }>(`mutation($id: ID!, $motivo: String) { rechazarUpp(id: $id, motivo: $motivo) { mensaje } }`, { id, motivo });
  return { data: { mensaje: data.rechazarUpp.mensaje } };
};

// ───────────────────────── Eventos ─────────────────────────
const EVENTO_FIELDS = `
  id tipo fecha descripcion resultado observaciones proximaFecha lote mvzResponsable cedulaMvz animalId createdAt
  animal { id nombre areteNacional }
`;

export const getEventos = async (params: any = {}) => {
  const { page, limit, ...rest } = params;
  const data = await gql<{ eventos: any }>(
    `query($pagina: Int, $limite: Int, $animalId: ID, $tipo: String, $resultado: String, $fechaDesde: DateTime, $fechaHasta: DateTime) {
      eventos(pagina: $pagina, limite: $limite, animalId: $animalId, tipo: $tipo, resultado: $resultado, fechaDesde: $fechaDesde, fechaHasta: $fechaHasta) {
        total pagina totalPaginas
        data { ${EVENTO_FIELDS} }
      }
    }`,
    { pagina: page, limite: limit, ...rest },
  );
  return { data: data.eventos };
};

export const getEventosAnimal = async (animalId: string) => {
  const data = await gql<{ eventos: any }>(`query($animalId: ID) { eventos(animalId: $animalId, limite: 200) { data { ${EVENTO_FIELDS} } } }`, { animalId });
  return { data: data.eventos.data };
};

export const getReactores = async () => {
  const data = await gql<{ reactores: any }>(`query { reactores { ${EVENTO_FIELDS} } }`);
  return { data: data.reactores };
};

export const createEvento = async (input: any) => {
  const data = await gql<{ crearEvento: any }>(`mutation($input: CreateEventoInput!) { crearEvento(input: $input) { ${EVENTO_FIELDS} } }`, { input });
  return { data: data.crearEvento };
};

export const createEventoLote = async (input: any) => {
  const data = await gql<{ crearEventoLote: any }>(`mutation($input: CreateEventoLoteInput!) { crearEventoLote(input: $input) { mensaje total } }`, { input });
  return { data: data.crearEventoLote };
};

// ───────────────────────── Control Ganadero ─────────────────────────
const REGISTRO_PESO_FIELDS = `id peso fecha observaciones createdAt activo animalId registradoPor { id nombre apellidos }`;
const REGISTRO_LECHE_FIELDS = `id fecha turno litros observaciones createdAt activo animalId registradoPor { id nombre apellidos }`;
const REGISTRO_REPRO_FIELDS = `id tipo fecha resultado toroSemental idSemen observaciones createdAt activo animalId registradoPor { id nombre apellidos }`;
const ESTADO_REPRO_FIELDS = `animalId estadoReproductivo diasAbiertos fechaProbableParto proximoCeloEsperado`;
const HOJA_DE_VIDA_FIELDS = `id categoria tipo fecha resumen detalle registradoPor`;

export const getRegistrosPeso = async (animalId: string, pagina = 1, limite = 50) => {
  const data = await gql<{ registrosPeso: any }>(
    `query($animalId: ID!, $pagina: Int, $limite: Int) {
      registrosPeso(animalId: $animalId, pagina: $pagina, limite: $limite) {
        total pagina totalPaginas
        data { ${REGISTRO_PESO_FIELDS} }
      }
    }`,
    { animalId, pagina, limite },
  );
  return { data: data.registrosPeso };
};

export const registrarPeso = async (input: { animalId: string; peso: number; fecha: string; observaciones?: string }) => {
  const data = await gql<{ registrarPeso: any }>(`mutation($input: CreateRegistroPesoInput!) { registrarPeso(input: $input) { ${REGISTRO_PESO_FIELDS} } }`, { input });
  return { data: data.registrarPeso };
};

export const anularRegistroPeso = async (id: string) => {
  const data = await gql<{ anularRegistroPeso: any }>(`mutation($id: ID!) { anularRegistroPeso(id: $id) { mensaje } }`, { id });
  return { data: data.anularRegistroPeso };
};

export const getRegistrosLeche = async (animalId: string, params: any = {}) => {
  const data = await gql<{ registrosLeche: any }>(
    `query($animalId: ID!, $fechaDesde: DateTime, $fechaHasta: DateTime, $pagina: Int, $limite: Int) {
      registrosLeche(animalId: $animalId, fechaDesde: $fechaDesde, fechaHasta: $fechaHasta, pagina: $pagina, limite: $limite) {
        total pagina totalPaginas
        data { ${REGISTRO_LECHE_FIELDS} }
      }
    }`,
    { animalId, ...params },
  );
  return { data: data.registrosLeche };
};

export const registrarLeche = async (input: { animalId: string; fecha: string; turno?: string; litros: number; observaciones?: string }) => {
  const data = await gql<{ registrarLeche: any }>(`mutation($input: CreateRegistroLecheInput!) { registrarLeche(input: $input) { ${REGISTRO_LECHE_FIELDS} } }`, { input });
  return { data: data.registrarLeche };
};

export const anularRegistroLeche = async (id: string) => {
  const data = await gql<{ anularRegistroLeche: any }>(`mutation($id: ID!) { anularRegistroLeche(id: $id) { mensaje } }`, { id });
  return { data: data.anularRegistroLeche };
};

export const getRegistrosReproductivos = async (animalId: string) => {
  const data = await gql<{ registrosReproductivos: any }>(`query($animalId: ID!) { registrosReproductivos(animalId: $animalId) { ${REGISTRO_REPRO_FIELDS} } }`, { animalId });
  return { data: data.registrosReproductivos };
};

export const getEstadoReproductivo = async (animalId: string) => {
  const data = await gql<{ estadoReproductivo: any }>(`query($animalId: ID!) { estadoReproductivo(animalId: $animalId) { ${ESTADO_REPRO_FIELDS} } }`, { animalId });
  return { data: data.estadoReproductivo };
};

export const registrarEventoReproductivo = async (input: { animalId: string; tipo: string; fecha: string; resultado?: string; toroSemental?: string; idSemen?: string; observaciones?: string }) => {
  const data = await gql<{ registrarEventoReproductivo: any }>(`mutation($input: CreateRegistroReproductivoInput!) { registrarEventoReproductivo(input: $input) { ${REGISTRO_REPRO_FIELDS} } }`, { input });
  return { data: data.registrarEventoReproductivo };
};

export const anularRegistroReproductivo = async (id: string) => {
  const data = await gql<{ anularRegistroReproductivo: any }>(`mutation($id: ID!) { anularRegistroReproductivo(id: $id) { mensaje } }`, { id });
  return { data: data.anularRegistroReproductivo };
};

export const getHojaDeVida = async (animalId: string, fechaDesde?: string, fechaHasta?: string) => {
  const data = await gql<{ hojaDeVida: any }>(
    `query($animalId: ID!, $fechaDesde: DateTime, $fechaHasta: DateTime) {
      hojaDeVida(animalId: $animalId, fechaDesde: $fechaDesde, fechaHasta: $fechaHasta) { ${HOJA_DE_VIDA_FIELDS} }
    }`,
    { animalId, fechaDesde, fechaHasta },
  );
  return { data: data.hojaDeVida };
};

// ───────────────────────── Aretes ─────────────────────────
const HISTORIAL_ARETE_FIELDS = `id tipoArete numeroArete accion motivo fecha animalId animal { id nombre areteNacional }`;

export const getHistorialAretes = async (animalId: string) => {
  const data = await gql<{ historialAretes: any }>(`query($animalId: ID!) { historialAretes(animalId: $animalId) { ${HISTORIAL_ARETE_FIELDS} } }`, { animalId });
  return { data: data.historialAretes };
};

export const buscarPorArete = async (numero: string) => {
  const data = await gql<{ buscarArete: any }>(`query($numero: String!) { buscarArete(numero: $numero) { ${HISTORIAL_ARETE_FIELDS} } }`, { numero });
  return { data: data.buscarArete };
};

export const transferirAnimal = async (input: any) => {
  const data = await gql<{ transferirAnimal: any }>(`mutation($input: TransferirInput!) { transferirAnimal(input: $input) { ${ANIMAL_FIELDS} } }`, { input });
  // El REST viejo respondía { message, animal } — la mutation solo devuelve el animal,
  // se reconstruye el mensaje fijo para no tocar el call site (res.data.message).
  return { data: { message: 'Transferencia realizada exitosamente', animal: data.transferirAnimal } };
};

export const getPoolAretes = async (params: any = {}) => {
  const data = await gql<{ poolAretes: any }>(`query($tipo: String, $soloDisponibles: Boolean) { poolAretes(tipo: $tipo, soloDisponibles: $soloDisponibles) { id tipo numero asignado animalId createdAt } }`, params);
  return { data: data.poolAretes };
};

export const addPoolAretes = async (input: any) => {
  const data = await gql<{ agregarAlPool: any }>(`mutation($input: AgregarPoolInput!) { agregarAlPool(input: $input) { mensaje tipo total } }`, { input });
  return { data: { message: data.agregarAlPool.mensaje, tipo: data.agregarAlPool.tipo, total: data.agregarAlPool.total } };
};

export const deletePoolArete = async (id: string) => {
  const data = await gql<{ eliminarDelPool: boolean }>(`mutation($id: ID!) { eliminarDelPool(id: $id) }`, { id });
  return { data: { success: data.eliminarDelPool } };
};

export const getExportacionPendientes = async () => {
  const data = await gql<{ exportacionesPendientes: any }>(`query { exportacionesPendientes { id folio estatus datos createdAt usuario { nombre apellidos } } }`);
  return { data: data.exportacionesPendientes };
};

export const aprobarExportacion = async (formularioId: string, body?: { areteNumero?: string }) => {
  const data = await gql<{ aprobarExportacion: any }>(`mutation($formularioId: ID!, $areteNumero: String) { aprobarExportacion(formularioId: $formularioId, areteNumero: $areteNumero) { mensaje areteAsignado } }`, { formularioId, areteNumero: body?.areteNumero });
  return { data: { message: data.aprobarExportacion.mensaje, areteAsignado: data.aprobarExportacion.areteAsignado } };
};

export const rechazarExportacion = async (formularioId: string, motivo: string) => {
  const data = await gql<{ rechazarExportacion: boolean }>(`mutation($formularioId: ID!, $motivo: String) { rechazarExportacion(formularioId: $formularioId, motivo: $motivo) }`, { formularioId, motivo });
  return { data: { success: data.rechazarExportacion } };
};

// ───────────────────────── Búsqueda ─────────────────────────
export const busquedaGlobal = async (q: string) => {
  const data = await gql<{ busquedaGlobal: any }>(`query($q: String!) { busquedaGlobal(q: $q) { termino totalResultados resultados { animales { total data } propietarios { total data } upps { total data } } } }`, { q });
  return { data: data.busquedaGlobal };
};

export const busquedaHistorial = async (arete: string) => {
  const data = await gql<{ historialPorArete: any }>(
    `query($arete: String!) { historialPorArete(arete: $arete) {
      animal
      resumenSalud { estatusActual totalEventos totalPruebasBR totalPruebasTB totalVacunas ultimaPruebaBR ultimaPruebaTB ultimaVacuna }
    } }`,
    { arete },
  );
  return { data: data.historialPorArete };
};

export const estadisticasMunicipio = async () => {
  const data = await gql<{ estadisticasMunicipio: any }>(`query { estadisticasMunicipio { municipio animales } }`);
  return { data: data.estadisticasMunicipio };
};

export const estadisticasRazas = async () => {
  const data = await gql<{ estadisticasRazas: any }>(`query { estadisticasRazas { raza total } }`);
  return { data: data.estadisticasRazas };
};

// ───────────────────────── Dashboard ─────────────────────────
export const getDashboardStats = async () => {
  const data = await gql<{ dashboardStats: any }>(
    `query { dashboardStats {
      totales { animales propietarios upps eventos ofertasActivas }
      animalesPorEstatus animalesPorProposito animalesPorSexo eventosPorTipo eventosRecientes ultimosRegistros tendenciaRegistros
      peso { promedio min max }
    } }`,
  );
  return { data: data.dashboardStats };
};

export const getNotificaciones = async () => {
  const data = await gql<{ notificaciones: any }>(`query { notificaciones { total noLeidas notificaciones { id tipo titulo mensaje severidad icono accion leida fecha } } }`);
  return { data: data.notificaciones };
};

// ───────────────────────── Marketplace ─────────────────────────
const OFERTA_FIELDS = `
  id animalId compradorId vendedorId estatus precioSolicitado precioOfertado descripcion motivoVenta fechaPublicacion fechaCierre
  animal { id nombre areteNacional raza sexo color peso proposito estatusSanitario fechaNacimiento upp { municipio } }
  vendedor { nombre apellidos municipio }
  comprador { nombre apellidos municipio }
`;

export const getMarketplace = async (estatus?: string) => {
  const data = await gql<{ marketplace: any }>(`query($estatus: String) { marketplace(estatus: $estatus) { ${OFERTA_FIELDS} } }`, { estatus });
  return { data: data.marketplace };
};

export const getMisOfertas = async () => {
  const data = await gql<{ misOfertas: any }>(`query { misOfertas { ${OFERTA_FIELDS} } }`);
  return { data: data.misOfertas };
};

export const publicarAnimal = async (input: any) => {
  const data = await gql<{ publicarOferta: any }>(`mutation($input: PublicarOfertaInput!) { publicarOferta(input: $input) { ${OFERTA_FIELDS} } }`, { input });
  return { data: data.publicarOferta };
};

export const ofertarAnimal = async (id: string, precioOfertado: number) => {
  // El flujo viejo (PUT /marketplace/:id/ofertar) tomaba un precio propuesto por el comprador;
  // el resolver actual (ofertarPorAnimal) solo marca interés sin precio — se preserva la firma
  // de la función para no tocar los call sites, el parámetro queda sin uso en el backend.
  const data = await gql<{ ofertarPorAnimal: any }>(`mutation($id: ID!) { ofertarPorAnimal(id: $id) { ${OFERTA_FIELDS} } }`, { id });
  return { data: { message: 'Oferta enviada al vendedor', oferta: data.ofertarPorAnimal } };
};

export const aceptarOferta = async (id: string) => {
  const data = await gql<{ aceptarOferta: any }>(`mutation($id: ID!) { aceptarOferta(id: $id) { mensaje advertencia } }`, { id });
  return { data: { message: data.aceptarOferta.mensaje, advertencia: data.aceptarOferta.advertencia } };
};

export const cancelarOferta = async (id: string) => {
  const data = await gql<{ cancelarOferta: any }>(`mutation($id: ID!) { cancelarOferta(id: $id) { mensaje } }`, { id });
  return { data: { message: data.cancelarOferta.mensaje } };
};

// ───────────────────────── Admin ─────────────────────────
export const getUsuariosPendientes = async () => {
  const data = await gql<{ usuariosPendientes: any }>(`query { usuariosPendientes { total pendientes { ${USUARIO_FIELDS} } } }`);
  return { data: data.usuariosPendientes };
};

export const getUsuarios = async (params: any = {}) => {
  const data = await gql<{ usuarios: any }>(`query($rol: String, $estatus: String, $buscar: String) { usuarios(rol: $rol, estatus: $estatus, buscar: $buscar) { total usuarios { ${USUARIO_FIELDS} } } }`, params);
  return { data: data.usuarios };
};

export const aprobarUsuario = async (id: string) => {
  const data = await gql<{ aprobarUsuario: any }>(`mutation($id: ID!) { aprobarUsuario(id: $id) { mensaje } }`, { id });
  return { data: data.aprobarUsuario };
};

export const suspenderUsuario = async (id: string, motivo: string, tipo: string) => {
  const data = await gql<{ suspenderUsuario: any }>(`mutation($id: ID!, $input: SuspenderInput!) { suspenderUsuario(id: $id, input: $input) { mensaje } }`, { id, input: { motivo, tipo } });
  return { data: data.suspenderUsuario };
};

export const reactivarUsuario = async (id: string) => {
  const data = await gql<{ reactivarUsuario: any }>(`mutation($id: ID!) { reactivarUsuario(id: $id) { mensaje } }`, { id });
  return { data: data.reactivarUsuario };
};

export const crearAdmin = async (input: any) => {
  const data = await gql<{ crearAdmin: any }>(`mutation($input: CrearAdminInput!) { crearAdmin(input: $input) { mensaje } }`, { input });
  return { data: data.crearAdmin };
};

export const eliminarAdmin = async (id: string) => {
  const data = await gql<{ eliminarAdmin: any }>(`mutation($id: ID!) { eliminarAdmin(id: $id) { mensaje } }`, { id });
  return { data: data.eliminarAdmin };
};

// ───────────────────────── Biometría ─────────────────────────
export const irisStatus = async () => {
  const data = await gql<{ irisStatus: any }>(`query { irisStatus { resultado } }`);
  return { data: data.irisStatus.resultado };
};

export const irisRegistros = async () => {
  const data = await gql<{ irisRegistros: any }>(`query { irisRegistros { resultado } }`);
  return { data: data.irisRegistros.resultado };
};

export const registrarIris = async (animalId: string, modo: string, imagenBase64?: string) => {
  const data = await gql<{ registrarIris: any }>(`mutation($animalId: ID!, $modo: String, $imagenBase64: String) { registrarIris(animalId: $animalId, modo: $modo, imagenBase64: $imagenBase64) { resultado } }`, { animalId, modo, imagenBase64 });
  return { data: data.registrarIris.resultado };
};

export const verificarIris = async (animalId: string, modo: string, imagenBase64?: string) => {
  const data = await gql<{ verificarIris: any }>(`mutation($animalId: ID!, $modo: String, $imagenBase64: String) { verificarIris(animalId: $animalId, modo: $modo, imagenBase64: $imagenBase64) { resultado } }`, { animalId, modo, imagenBase64 });
  return { data: data.verificarIris.resultado };
};

export const buscarIris = async (imagenBase64: string) => {
  const data = await gql<{ buscarIris: any }>(`mutation($imagenBase64: String) { buscarIris(imagenBase64: $imagenBase64) { resultado } }`, { imagenBase64 });
  return { data: data.buscarIris.resultado };
};

export const resetIris = async () => {
  const data = await gql<{ resetIris: any }>(`mutation { resetIris { resultado } }`);
  return { data: data.resetIris.resultado };
};

export const resetIrisAnimal = async (animalId: string) => {
  const data = await gql<{ resetIrisAnimal: any }>(`mutation($animalId: ID!) { resetIrisAnimal(animalId: $animalId) { resultado } }`, { animalId });
  return { data: data.resetIrisAnimal.resultado };
};

export const qrData = async (animalId: string) => {
  const data = await gql<{ qrData: any }>(`query($animalId: ID!) { qrData(animalId: $animalId) { animal nombre url qrDataUrl } }`, { animalId });
  return { data: data.qrData };
};

// Binario REST — imagen PNG generada por el microservicio de iris (demo simulada).
export const irisDemoUrl = (animalId: string) => `${REST_BASE}/biometria/iris/demo/${animalId}`;

export const verificarPublica = async (imagenBase64?: string, arete?: string) => {
  const data = await gql<{ verificarPublica: any }>(`mutation($imagenBase64: String, $arete: String) { verificarPublica(imagenBase64: $imagenBase64, arete: $arete) { resultado } }`, { imagenBase64, arete });
  return { data: data.verificarPublica.resultado };
};

export const trazabilidadPublica = async (arete: string) => {
  const data = await gql<{ trazabilidadPublica: any }>(`query($arete: String!) { trazabilidadPublica(arete: $arete) { resultado } }`, { arete });
  return { data: data.trazabilidadPublica.resultado };
};

// ───────────────────────── Blockchain ─────────────────────────
export const getAlertasIntegridad = async (params: any = {}) => {
  const { page, limit, ...rest } = params;
  const data = await gql<{ alertasIntegridad: any }>(
    `query($pagina: Int, $limite: Int, $tipo: String) { alertasIntegridad(pagina: $pagina, limite: $limite, tipo: $tipo) {
      total pagina resumen
      logs { id referenciaId timestamp tipoAlerta tipoRegistro detalles }
    } }`,
    { pagina: page, limite: limit, ...rest },
  );
  return { data: data.alertasIntegridad };
};

export const getCadena = async (params: any = {}) => {
  const { page, limit, ...rest } = params;
  const data = await gql<{ cadena: any }>(
    `query($pagina: Int, $limite: Int, $tipo: TipoRegistro) { cadena(pagina: $pagina, limite: $limite, tipo: $tipo) {
      total pagina porPagina totalPaginas
      bloques { id referenciaId tipoRegistro timestamp hashAnterior hashDatos funcionMatem hashActual hashFinal firmado algoritmoFirma llaveId }
    } }`,
    { pagina: page, limite: limit, ...rest },
  );
  return { data: data.cadena };
};

export const verificarCadenaCompleta = async () => {
  const data = await gql<{ verificarCadenaCompleta: any }>(`query { verificarCadenaCompleta { integra mensaje totalBloques segmentos bloquesFirmados bloquesSinFirmaLegado bloquesCorruptos { id indice indiceCadena referenciaId tipo motivos } } }`);
  return { data: data.verificarCadenaCompleta };
};

// Archiva, no borra: el historial de manipulaciones es la evidencia de auditoría del
// sistema. Se marca como revisado, con quién y cuándo, y deja de listarse por defecto.
export const archivarAlertas = async () => {
  const data = await gql<{ archivarAlertas: any }>(`mutation { archivarAlertas { mensaje } }`);
  return { data: data.archivarAlertas };
};

export const getAuditoria = async (tipo: string, id: string) => {
  const data = await gql<{ auditoria: any }>(
    `query($tipo: TipoRegistro!, $id: ID!) { auditoria(tipo: $tipo, id: $id) {
      tipo referenciaId totalRegistros primerRegistro ultimoRegistro
      historialBloques { id referenciaId tipoRegistro timestamp hashAnterior hashDatos funcionMatem hashActual hashFinal }
      logsIntegridad { id referenciaId timestamp tipoAlerta tipoRegistro detalles }
    } }`,
    { tipo, id },
  );
  return { data: data.auditoria };
};

// ───────────────────────── Cuarentena ─────────────────────────
export const getAllUpps = async () => {
  const data = await gql<{ todasLasUpps: any }>(`query { todasLasUpps { ${UPP_FIELDS} } }`);
  return { data: data.todasLasUpps };
};

export const getMisAlertasCuarentena = async () => {
  const data = await gql<{ misAlertasCuarentena: any }>(`query { misAlertasCuarentena { id tipo mensaje severidad leida timestamp animalId animal { id nombre uppNombre } } }`);
  return { data: data.misAlertasCuarentena };
};

const UPP_CUARENTENA_FIELDS = `id nombre claveUPP municipio estado estatusSanitario propietario { apellidos nombre }`;

export const investigarUpp = async (uppId: string) => {
  const data = await gql<{ investigarUpp: any }>(
    `query($uppId: ID!) { investigarUpp(uppId: $uppId) {
      upp { ${UPP_CUARENTENA_FIELDS} }
      vendidos comprados
    } }`,
    { uppId },
  );
  return { data: data.investigarUpp };
};

export const activarCuarentena = async (uppId: string, motivo: string) => {
  const data = await gql<{ activarCuarentena: any }>(
    `mutation($uppId: ID!, $motivo: String) { activarCuarentena(uppId: $uppId, motivo: $motivo) {
      mensaje vendidos comprados
      upp { ${UPP_CUARENTENA_FIELDS} }
    } }`,
    { uppId, motivo },
  );
  // REST viejo: { message, upp, vendidos, comprados } (inglés) — se reconstruye igual.
  return { data: { message: data.activarCuarentena.mensaje, upp: data.activarCuarentena.upp, vendidos: data.activarCuarentena.vendidos, comprados: data.activarCuarentena.comprados } };
};

export const levantarCuarentena = async (uppId: string) => {
  const data = await gql<{ levantarCuarentena: any }>(`mutation($uppId: ID!) { levantarCuarentena(uppId: $uppId) { mensaje } }`, { uppId });
  return { data: { message: data.levantarCuarentena.mensaje } };
};

export const accionCuarentena = async (input: any) => {
  const data = await gql<{ accionCuarentena: any }>(`mutation($input: AccionCuarentenaInput!) { accionCuarentena(input: $input) { mensaje } }`, { input });
  return { data: { message: data.accionCuarentena.mensaje } };
};

// ───────────────────────── Formularios ─────────────────────────
const FORMULARIO_FIELDS = `id tipo folio estatus datos hashBlockchain pdfUrl qrCode createdAt updatedAt usuarioId usuario { nombre apellidos rol }`;

export const getFormularios = async (params: any = {}) => {
  const data = await gql<{ formularios: any }>(`query($tipo: TipoFormulario, $estatus: String) { formularios(tipo: $tipo, estatus: $estatus) { ${FORMULARIO_FIELDS} } }`, params);
  return { data: data.formularios };
};

export const crearGuiaReemo = async (input: any) => {
  const data = await gql<{ crearGuiaReemo: any }>(`mutation($input: CrearGuiaReemoInput!) { crearGuiaReemo(input: $input) { ${FORMULARIO_FIELDS} } }`, { input });
  return { data: data.crearGuiaReemo };
};

export const crearConstanciaZoosanitaria = async (input: any) => {
  const data = await gql<{ crearConstanciaZoosanitaria: any }>(`mutation($input: CrearConstanciaInput!) { crearConstanciaZoosanitaria(input: $input) { ${FORMULARIO_FIELDS} } }`, { input });
  return { data: data.crearConstanciaZoosanitaria };
};

export const crearSolicitudTbBr = async (input: any) => {
  // El form de la página usa la llave `motivo_numero` (número) — el input de GraphQL espera
  // `motivoNumero` (string).
  const { motivo_numero, ...rest } = input;
  const body = { ...rest, ...(motivo_numero != null ? { motivoNumero: String(motivo_numero) } : {}) };
  const data = await gql<{ crearSolicitudTbBr: any }>(`mutation($input: CrearSolicitudTbBrInput!) { crearSolicitudTbBr(input: $input) { ${FORMULARIO_FIELDS} } }`, { input: body });
  return { data: data.crearSolicitudTbBr };
};

export const editarFormulario = async (id: string, datos: any) => {
  const data = await gql<{ editarFormulario: any }>(`mutation($id: ID!, $datos: JSON!) { editarFormulario(id: $id, datos: $datos) { ${FORMULARIO_FIELDS} } }`, { id, datos });
  return { data: data.editarFormulario };
};

export const cambiarEstatusFormulario = async (id: string, estatus: string) => {
  const data = await gql<{ cambiarEstatusFormulario: any }>(`mutation($id: ID!, $estatus: String!) { cambiarEstatusFormulario(id: $id, estatus: $estatus) { ${FORMULARIO_FIELDS} } }`, { id, estatus });
  return { data: data.cambiarEstatusFormulario };
};

export const crearCompraventa = async (input: any) => {
  const body = { ...input, precioUnitario: String(input.precioUnitario) };
  const data = await gql<{ crearCompraventa: any }>(`mutation($input: CrearCompraventaInput!) { crearCompraventa(input: $input) { mensaje formularioId folio } }`, { input: body });
  return { data: { message: data.crearCompraventa.mensaje, formularioId: data.crearCompraventa.formularioId, folio: data.crearCompraventa.folio } };
};

export const enviarCompraventa = async (id: string) => {
  const data = await gql<{ enviarCompraventa: any }>(`mutation($id: ID!) { enviarCompraventa(id: $id) { mensaje } }`, { id });
  return { data: data.enviarCompraventa };
};

export const aceptarCompraventa = async (id: string) => {
  const data = await gql<{ aceptarCompraventa: any }>(`mutation($id: ID!) { aceptarCompraventa(id: $id) { mensaje } }`, { id });
  return { data: data.aceptarCompraventa };
};

export const rechazarCompraventa = async (id: string, motivo: string) => {
  const data = await gql<{ rechazarCompraventa: any }>(`mutation($id: ID!, $motivo: String) { rechazarCompraventa(id: $id, motivo: $motivo) { mensaje } }`, { id, motivo });
  return { data: data.rechazarCompraventa };
};

export const completarDatosMvzCompraventa = async (id: string, input: any) => {
  const data = await gql<{ completarDatosMvzCompraventa: any }>(`mutation($id: ID!, $input: MvzDatosInput!) { completarDatosMvzCompraventa(id: $id, input: $input) { mensaje } }`, { id, input });
  return { data: data.completarDatosMvzCompraventa };
};

// ───────────────────────── IoT ─────────────────────────
export const getLecturasIot = async (params: any = {}) => {
  const { limit, ...rest } = params;
  const data = await gql<{ lecturasIot: any }>(
    `query($limite: Int, $animalId: ID) { lecturasIot(limite: $limite, animalId: $animalId) {
      id nodoId animalId timestamp latitud longitud temperatura ritmoCardiaco actividad estres saturacionO2 bateria rssi
      animal { id nombre areteNacional raza }
    } }`,
    { limite: limit, ...rest },
  );
  return { data: data.lecturasIot };
};

export const getAlertasIot = async (params: any = {}) => {
  const { limit, ...rest } = params;
  const data = await gql<{ alertasIot: any }>(`query($limite: Int, $leida: Boolean, $severidad: String) { alertasIot(limite: $limite, leida: $leida, severidad: $severidad) { id tipo mensaje severidad leida timestamp nodoId animalId valor umbral } }`, { limite: limit, ...rest });
  return { data: data.alertasIot };
};

export const getNodosIot = async () => {
  const data = await gql<{ nodosIot: any }>(`query { nodosIot { id nodoId nombre tipo ubicacion latitud longitud activo bateria ultimaConexion createdAt } }`);
  return { data: data.nodosIot };
};

export const getDashboardIot = async () => {
  const data = await gql<{ dashboardIot: any }>(
    `query { dashboardIot {
      totalLecturas alertasNoLeidas nodosActivos
      temperatura { promedio min max }
      ultimasLecturas { id nodoId animalId timestamp temperatura ritmoCardiaco animal { id nombre areteNacional } }
    } }`,
  );
  return { data: data.dashboardIot };
};

export const getCuarentenaContactos = async (params: any = {}) => {
  const data = await gql<{ cuarentenaContactos: any }>(`query($radio: Int, $horas: Int) { cuarentenaContactos(radio: $radio, horas: $horas) }`, params);
  return { data: data.cuarentenaContactos };
};

export const getMapaDistanciasIot = async () => {
  const data = await gql<{ mapaDistanciasIot: any }>(
    `query { mapaDistanciasIot {
      nodos { animalId areteNacional nombre nodoId latitud longitud timestamp }
      pares { animalAId animalBId metros }
    } }`,
  );
  return { data: data.mapaDistanciasIot };
};

export const simularIot = async () => {
  const data = await gql<{ simularIot: any }>(`mutation { simularIot { mensaje lecturas alertas } }`);
  return { data: { message: data.simularIot.mensaje, lecturas: data.simularIot.lecturas, alertas: data.simularIot.alertas } };
};

export const marcarAlertaIotLeida = async (id: string) => {
  const data = await gql<{ marcarAlertaLeida: any }>(`mutation($id: ID!) { marcarAlertaLeida(id: $id) { mensaje } }`, { id });
  return { data: { message: data.marcarAlertaLeida.mensaje } };
};

// ───────────────────────── Documentos (REST: multipart + binario) ─────────────────────────
export const uploadDocumento = (usuarioId: string, file: File, tipo: string) => {
  const fd = new FormData();
  fd.append('archivo', file);
  fd.append('tipo', tipo);
  return restApi.post(`/documentos/upload/${usuarioId}`, fd);
};

export const uploadDocumentosMultiple = (usuarioId: string, files: File[], tipos: string[]) => {
  const fd = new FormData();
  files.forEach((f) => fd.append('archivos', f));
  fd.append('tipos', JSON.stringify(tipos));
  return restApi.post(`/documentos/upload-multiple/${usuarioId}`, fd);
};

export const getDocumentos = (usuarioId: string) => restApi.get(`/documentos/${usuarioId}`);
export const verDocumentoUrl = (docId: string) => `${REST_BASE}/documentos/ver/${docId}`;
export const descargarDocumentoUrl = (docId: string) => `${REST_BASE}/documentos/descargar/${docId}`;

// ───────────────────────── GenerarDocumentos (REST: binario PDF) ─────────────────────────
export const getMvzLista = () => restApi.get('/generar-documentos/mvz-lista');

// Igual que el `descargarPDF` que ya existía en las páginas: hace fetch crudo (la respuesta
// puede ser un PDF binario o, en el flujo de firma MVZ, JSON) — se preserva esa forma en vez
// de forzar axios, porque cada página decide cómo interpretar la respuesta (.blob() vs .json()).
export const generarDocumentoPdf = (endpoint: string, body: object) =>
  fetch(`${REST_BASE}/generar-documentos/${endpoint}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

export const formularioPdfUrl = (id: string) => `${REST_BASE}/formularios/${id}/pdf`;

export default restApi;
