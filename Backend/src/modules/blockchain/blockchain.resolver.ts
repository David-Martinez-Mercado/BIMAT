import { Args, ID, Int, Mutation, Query, Resolver } from '@nestjs/graphql';
import { BadRequestException, NotFoundException, UseGuards } from '@nestjs/common';
import GraphQLJSON from 'graphql-type-json';
import { SessionGuard } from '../../auth/guards/session.guard';
import { RolesGuard } from '../../auth/guards/roles.guard';
import { Roles } from '../../auth/decorators/roles.decorator';
import { CurrentUser, AuthUser } from '../../auth/decorators/current-user.decorator';
import {
  AlertasResultado, AuditoriaResultado, BloqueSimulado, CadenaPaginada, CertificadoResultado,
  HashDemoResultado, MensajeBlockchain, RegistrarResultado, ResultadoCadena,
  ResultadoVerificacion, ResultadoVerificacionCertificado, TipoRegistroGQL,
} from './types/blockchain.object-type';
import { BlockchainService, generarHash, funcionMatematica, generarHashFinal } from './blockchain.service';
import { BlockchainQueriesService } from './blockchain-queries.service';
import { CertificadoService } from './certificado.service';

// requireRol('ADMIN','SUPER_ADMIN','MVZ') no existe como tal en RolesGuard (que solo
// expande ADMIN→+SUPER_ADMIN) — se replica explícitamente con @Roles('ADMIN','MVZ').
@Resolver(() => BloqueSimulado)
@UseGuards(SessionGuard)
export class BlockchainResolver {
  constructor(
    private readonly blockchain: BlockchainService,
    private readonly queries: BlockchainQueriesService,
    private readonly certificados: CertificadoService,
  ) {}

  @Mutation(() => RegistrarResultado)
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MVZ')
  async registrarBloque(
    @Args('tipo', { type: () => TipoRegistroGQL }) tipo: TipoRegistroGQL,
    @Args('id', { type: () => ID }) id: string,
  ) {
    const resultado = await this.blockchain.registrarPorId(tipo, id);
    if (!resultado) throw new NotFoundException(`Registro ${tipo}:${id} no encontrado en la BD`);
    return { mensaje: `Registro ${tipo}:${id} añadido a la cadena`, ...resultado };
  }

  @Query(() => ResultadoVerificacion)
  verificarBloque(@Args('tipo', { type: () => TipoRegistroGQL }) tipo: TipoRegistroGQL, @Args('id', { type: () => ID }) id: string) {
    return this.blockchain.verificarPorId(tipo, id);
  }

  @Query(() => CadenaPaginada)
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MVZ')
  cadena(
    @Args('pagina', { type: () => Int, nullable: true, defaultValue: 1 }) pagina: number,
    @Args('limite', { type: () => Int, nullable: true, defaultValue: 50 }) limite: number,
    @Args('tipo', { type: () => TipoRegistroGQL, nullable: true }) tipo?: TipoRegistroGQL,
  ) {
    return this.queries.cadena(pagina, Math.min(100, limite), tipo);
  }

  @Query(() => ResultadoCadena)
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MVZ')
  async verificarCadenaCompleta(): Promise<ResultadoCadena> {
    const resultado = await this.blockchain.verificarCadena();
    return {
      ...resultado,
      mensaje: resultado.integra
        ? `Cadena íntegra — ${resultado.totalBloques} bloques verificados`
        : `⚠️ CADENA COMPROMETIDA — ${resultado.bloquesCorruptos.length} bloque(s) alterados`,
    };
  }

  @Mutation(() => CertificadoResultado)
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MVZ')
  async generarCertificado(@Args('animalId', { type: () => ID }) animalId: string, @Args('eventoId', { type: () => ID, nullable: true }) eventoId?: string) {
    const { certificado, rutaArchivo } = await this.certificados.generarCertificadoSanitario(animalId, eventoId);
    return { mensaje: `Certificado ${certificado.folio} generado y registrado en cadena`, folio: certificado.folio, rutaArchivo, certificado };
  }

  @Query(() => ResultadoVerificacionCertificado)
  verificarCertificado(
    @Args('certificado', { type: () => GraphQLJSON, nullable: true }) certificado?: unknown,
    @Args('archivo', { type: () => String, nullable: true }) archivo?: string,
  ) {
    if (archivo) return this.certificados.verificarCertificadoDesdeArchivo(archivo);
    if (certificado) return this.certificados.verificarCertificado(certificado as Parameters<CertificadoService['verificarCertificado']>[0]);
    throw new BadRequestException('Envía `certificado` (JSON) o `archivo` (nombre de archivo)');
  }

  @Query(() => AlertasResultado)
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MVZ')
  alertasIntegridad(
    @Args('pagina', { type: () => Int, nullable: true, defaultValue: 1 }) pagina: number,
    @Args('limite', { type: () => Int, nullable: true, defaultValue: 50 }) limite: number,
    @Args('tipo', { type: () => String, nullable: true }) tipo?: string,
  ) {
    return this.queries.alertas(pagina, Math.min(100, limite), tipo);
  }

  @Mutation(() => MensajeBlockchain)
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'MVZ')
  limpiarAlertas() {
    return this.queries.limpiarAlertas();
  }

  @Query(() => AuditoriaResultado)
  auditoria(
    @CurrentUser() user: AuthUser,
    @Args('tipo', { type: () => TipoRegistroGQL }) tipo: TipoRegistroGQL,
    @Args('id', { type: () => ID }) id: string,
  ) {
    return this.queries.auditoria(user, tipo, id);
  }

  @Query(() => HashDemoResultado)
  hashDemo(@Args('data') data: string) {
    const ts = new Date().toISOString();
    return {
      input: data, timestamp: ts, sha256: generarHash(data), funcionMatematica: funcionMatematica(data), hashFinal: generarHashFinal(data, ts),
      descripcion: {
        sha256: 'SHA-256 estándar del dato',
        funcionMatematica: 'Σ ASCII(cᵢ)·Pᵢ^i  mod 1_000_000_007',
        hashFinal: 'SHA-256( sha256 + F(data) + SALT + timestamp )',
      },
    };
  }
}
