import { join } from 'path';
import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';
import { PrismaModule } from './prisma/prisma.module';
import { HealthResolver } from './health.resolver';
import { AuthModule } from './auth/auth.module';
import { PropietariosModule } from './modules/propietarios/propietarios.module';
import { UppsModule } from './modules/upps/upps.module';
import { AnimalesModule } from './modules/animales/animales.module';
import { EventosModule } from './modules/eventos/eventos.module';
import { ControlModule } from './modules/control/control.module';
import { AretesModule } from './modules/aretes/aretes.module';
import { CuarentenaModule } from './modules/cuarentena/cuarentena.module';
import { FormulariosModule } from './modules/formularios/formularios.module';
import { MarketplaceModule } from './modules/marketplace/marketplace.module';
import { BusquedaModule } from './modules/busqueda/busqueda.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { AdminModule } from './modules/admin/admin.module';
import { BlockchainModule } from './modules/blockchain/blockchain.module';
import { IotModule } from './modules/iot/iot.module';
import { DocumentosModule } from './modules/documentos/documentos.module';
import { GenerarDocumentosModule } from './modules/generar-documentos/generar-documentos.module';
import { BiometriaModule } from './modules/biometria/biometria.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    PropietariosModule,
    UppsModule,
    AnimalesModule,
    EventosModule,
    ControlModule,
    AretesModule,
    CuarentenaModule,
    FormulariosModule,
    MarketplaceModule,
    BusquedaModule,
    DashboardModule,
    AdminModule,
    BlockchainModule,
    IotModule,
    DocumentosModule,
    GenerarDocumentosModule,
    BiometriaModule,
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: join(process.cwd(), 'src/schema.gql'),
      sortSchema: true,
      playground: false,
      context: ({ req, res }: { req: unknown; res: unknown }) => ({ req, res }),
    }),
  ],
  providers: [HealthResolver, { provide: APP_FILTER, useClass: PrismaExceptionFilter }],
})
export class AppModule {}
