import 'reflect-metadata';
import dotenv from 'dotenv';

dotenv.config();

import express from 'express';
import helmet from 'helmet';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { toNodeHandler } from 'better-auth/node';
import { AppModule } from './app.module';
import { auth, origenesConfiables } from './auth/better-auth.config';
import { validarEnvSeguridad } from './config/env.validation';

async function bootstrap() {
  validarEnvSeguridad();

  // bodyParser: false — Better Auth necesita leer el body crudo de /api/auth/* sin que
  // el body-parser global de Nest lo consuma primero. Se monta su handler antes de aplicar
  // express.json()/urlencoded() manualmente para todo lo demás (Fase 1.4 del plan).
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.use(helmet());
  // Misma lista que trustedOrigins de Better Auth: si CORS y Better Auth no
  // coinciden, el navegador deja pasar la peticion pero el login responde 403
  // (o al reves), y el sintoma no apunta a ninguno de los dos.
  app.enableCors({ origin: origenesConfiables, credentials: true });

  // Aplica los decoradores class-validator de cada @InputType() — sin esto, son inertes.
  // whitelist+forbidNonWhitelisted: espejo de zod's .parse() estricto en las rutas viejas.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));

  // @nestjs/platform-express trae su propio Express 5 anidado (node_modules/@nestjs/platform-express/node_modules/express),
  // distinto del Express 4 que usa el index.ts standalone — Express 5 exige nombrar el wildcard.
  const httpAdapter = app.getHttpAdapter().getInstance();
  httpAdapter.all('/api/auth/*splat', toNodeHandler(auth));
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ limit: '10mb', extended: true }));

  const port = process.env.NEST_PORT || 4000;
  await app.listen(port);
  console.log(`\n  🐄 SIGGAN GraphQL API (Nest, en construcción) | Puerto: ${port}\n  Sandbox: http://localhost:${port}/graphql\n`);
}

bootstrap();
