# ── Etapa 1: build ────────────────────────────────────────────────────────────
# Node 24: trae OpenSSL 3.5, que incluye ML-DSA/ML-KEM (FIPS 204/203). Node 20 no los tiene.
FROM node:24-slim AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install --legacy-peer-deps

COPY prisma ./prisma
ENV DATABASE_URL=postgresql://dummy:dummy@localhost:5432/dummy
RUN ./node_modules/.bin/prisma generate

COPY . .
RUN npm run build:nest

# ── Etapa 2: runtime ──────────────────────────────────────────────────────────
FROM node:24-slim

RUN apt-get update && apt-get install -y \
    chromium \
    fonts-liberation \
    --no-install-recommends \
    && rm -rf /var/lib/apt/lists/*
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

WORKDIR /app

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist-nest ./dist-nest
COPY prisma ./prisma
COPY Formatos ./Formatos
# El seed (prisma/seed.ts) importa la cadena y el firmante desde src/ y se corre con tsx
# dentro del contenedor: sin esto, `docker compose exec backend npx tsx prisma/seed.ts` falla.
COPY src ./src
COPY tsconfig.json tsconfig.nest.json ./
# Llaves PUBLICAS de verificacion y politica de firmas: viajan con la imagen, no con la base.
COPY config ./config

# Genera el engine binary de Prisma para el entorno runtime actual
RUN DATABASE_URL=postgresql://dummy:dummy@localhost:5432/dummy ./node_modules/.bin/prisma generate

EXPOSE 4000

CMD ["node", "dist-nest/main.js"]
