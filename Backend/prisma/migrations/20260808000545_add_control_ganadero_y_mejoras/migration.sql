-- CreateEnum
CREATE TYPE "EstatusAprobacionUpp" AS ENUM ('PENDIENTE', 'APROBADA', 'RECHAZADA');

-- CreateEnum
CREATE TYPE "TurnoOrdeno" AS ENUM ('MANANA', 'TARDE', 'TOTAL_DIA');

-- CreateEnum
CREATE TYPE "TipoEventoReproductivo" AS ENUM ('CELO_DETECTADO', 'MONTA_NATURAL', 'INSEMINACION_ARTIFICIAL', 'DIAGNOSTICO_GESTACION_POSITIVO', 'DIAGNOSTICO_GESTACION_NEGATIVO', 'ABORTO', 'PARTO', 'SECADO');

-- AlterEnum
ALTER TYPE "TipoFormulario" ADD VALUE 'ACTA_NACIMIENTO';

-- AlterTable
ALTER TABLE "animales" ADD COLUMN     "areteNacionalPadre" TEXT,
ADD COLUMN     "condicionCorporal" DOUBLE PRECISION,
ADD COLUMN     "esGemelar" BOOLEAN DEFAULT false,
ADD COLUMN     "horaNacimiento" TEXT,
ADD COLUMN     "loraNodeId" INTEGER,
ADD COLUMN     "numCriaCamada" INTEGER,
ADD COLUMN     "pesoNacimiento" DOUBLE PRECISION,
ADD COLUMN     "razaPadre" TEXT,
ADD COLUMN     "tipoParto" TEXT;

-- AlterTable
ALTER TABLE "eventos_sanitarios" ADD COLUMN     "rnmvz" TEXT,
ADD COLUMN     "vigenciaMvz" TEXT;

-- AlterTable
ALTER TABLE "lecturas_iot" ADD COLUMN     "actividad" TEXT,
ADD COLUMN     "estres" INTEGER,
ADD COLUMN     "ritmoCardiaco" INTEGER,
ADD COLUMN     "saturacionO2" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "nodos_iot" ADD COLUMN     "nodoId" TEXT;

-- AlterTable
ALTER TABLE "propietarios" ADD COLUMN     "email" TEXT;

-- AlterTable
ALTER TABLE "upps" ADD COLUMN     "email" TEXT,
ADD COLUMN     "estatusAprobacion" "EstatusAprobacionUpp" NOT NULL DEFAULT 'APROBADA',
ADD COLUMN     "loraNetworkKey" TEXT,
ADD COLUMN     "motivoRechazo" TEXT,
ADD COLUMN     "telefono" TEXT;

-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN     "emailVerified" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "image" TEXT,
ALTER COLUMN "password" DROP NOT NULL;

-- CreateTable
CREATE TABLE "registros_peso" (
    "id" TEXT NOT NULL,
    "peso" DOUBLE PRECISION NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "observaciones" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "animalId" TEXT NOT NULL,
    "registradoPorId" TEXT NOT NULL,

    CONSTRAINT "registros_peso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "registros_leche" (
    "id" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "turno" "TurnoOrdeno" NOT NULL DEFAULT 'TOTAL_DIA',
    "litros" DOUBLE PRECISION NOT NULL,
    "observaciones" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "animalId" TEXT NOT NULL,
    "registradoPorId" TEXT NOT NULL,

    CONSTRAINT "registros_leche_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "registros_reproductivos" (
    "id" TEXT NOT NULL,
    "tipo" "TipoEventoReproductivo" NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "resultado" TEXT,
    "toroSemental" TEXT,
    "idSemen" TEXT,
    "observaciones" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "animalId" TEXT NOT NULL,
    "registradoPorId" TEXT NOT NULL,

    CONSTRAINT "registros_reproductivos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "blockchain_simulada" (
    "id" TEXT NOT NULL,
    "hashActual" TEXT NOT NULL,
    "hashAnterior" TEXT NOT NULL,
    "tipoRegistro" TEXT NOT NULL,
    "referenciaId" TEXT NOT NULL,
    "hashDatos" TEXT NOT NULL,
    "funcionMatem" TEXT NOT NULL,
    "hashFinal" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "blockchain_simulada_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "logs_integridad" (
    "id" TEXT NOT NULL,
    "tipoAlerta" TEXT NOT NULL,
    "tipoRegistro" TEXT NOT NULL,
    "referenciaId" TEXT NOT NULL,
    "detalles" TEXT,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "logs_integridad_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "id" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "userId" TEXT NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "registros_peso_animalId_fecha_idx" ON "registros_peso"("animalId", "fecha");

-- CreateIndex
CREATE INDEX "registros_leche_animalId_fecha_idx" ON "registros_leche"("animalId", "fecha");

-- CreateIndex
CREATE UNIQUE INDEX "registros_leche_animalId_fecha_turno_key" ON "registros_leche"("animalId", "fecha", "turno");

-- CreateIndex
CREATE INDEX "registros_reproductivos_animalId_fecha_idx" ON "registros_reproductivos"("animalId", "fecha");

-- CreateIndex
CREATE UNIQUE INDEX "blockchain_simulada_hashActual_key" ON "blockchain_simulada"("hashActual");

-- CreateIndex
CREATE INDEX "blockchain_simulada_tipoRegistro_referenciaId_idx" ON "blockchain_simulada"("tipoRegistro", "referenciaId");

-- CreateIndex
CREATE INDEX "session_userId_idx" ON "session"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "session_token_key" ON "session"("token");

-- CreateIndex
CREATE INDEX "account_userId_idx" ON "account"("userId");

-- CreateIndex
CREATE INDEX "verification_identifier_idx" ON "verification"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "animales_loraNodeId_key" ON "animales"("loraNodeId");

-- CreateIndex
CREATE UNIQUE INDEX "nodos_iot_nodoId_key" ON "nodos_iot"("nodoId");

-- CreateIndex
CREATE UNIQUE INDEX "upps_loraNetworkKey_key" ON "upps"("loraNetworkKey");

-- AddForeignKey
ALTER TABLE "registros_peso" ADD CONSTRAINT "registros_peso_animalId_fkey" FOREIGN KEY ("animalId") REFERENCES "animales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registros_peso" ADD CONSTRAINT "registros_peso_registradoPorId_fkey" FOREIGN KEY ("registradoPorId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registros_leche" ADD CONSTRAINT "registros_leche_animalId_fkey" FOREIGN KEY ("animalId") REFERENCES "animales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registros_leche" ADD CONSTRAINT "registros_leche_registradoPorId_fkey" FOREIGN KEY ("registradoPorId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registros_reproductivos" ADD CONSTRAINT "registros_reproductivos_animalId_fkey" FOREIGN KEY ("animalId") REFERENCES "animales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registros_reproductivos" ADD CONSTRAINT "registros_reproductivos_registradoPorId_fkey" FOREIGN KEY ("registradoPorId") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
