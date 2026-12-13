# BIMAT — Identidad biométrica y trazabilidad ganadera

Plataforma de identificación y trazabilidad de ganado bovino: biometría de iris, collares y balizas IoT
por LoRa, registro verificable en blockchain, formularios SENASICA y generación de documentos oficiales.

> BIMAT es el nombre visible del proyecto antes llamado **SIGGAN**. Los identificadores internos conservan
> el prefijo `siggan` (nombre del paquete, claves de `localStorage`, `window.__SIGGAN_CONFIG__`, correos
> `@siggan.mx`) para no romper datos ni sesiones existentes.

---

## Estado del proyecto

Actualizado: 2026-12-12

| Área | Estado |
|------|--------|
| Rediseño BIMAT (marca, escenario oscuro, login en dos columnas, colores con contraste AA) | Hecho |
| Pantalla **Red LoRa** (simulación de la malla de balizas) | Hecho, con datos de ejemplo |
| Control Ganadero (peso, leche, eventos reproductivos) | Hecho |
| Roles de ventanilla (SINIIGA, Unión Ganadera, Juez) con acceso a la web | Hecho |
| Pipeline LoRa (ChirpStack + webhook multi-vaca) | Hecho en backend; falta firmware de baliza real |
| Biometría de iris verificable + registro en blockchain | En curso |
| Despliegue en Ubuntu Server con Docker | Operativo |

Pendientes conocidos:

- La pantalla Red LoRa dibuja datos de ejemplo, no telemetría real: aún no existe firmware de baliza que
  consulte a los collares.
- El `@theme` de `index.css` usa sintaxis de Tailwind v4, pero el frontend usa `react-scripts` con Tailwind v3
  por CDN; lo que deba funcionar va en `:root` y en `tailwind.config` de `public/index.html`.
- Hay errores de TypeScript preexistentes por `string | string[]` en queries de Prisma en algunos módulos.

---

## Stack tecnológico

| Capa | Tecnología | Puerto |
|------|-----------|--------|
| Backend | Node.js + NestJS + GraphQL (Apollo) + Prisma, autenticación con Better Auth | 3001 (dev) / 4000 (Docker) |
| Frontend | React 19 + React Router v7 + Tailwind CSS v3 | 3000 |
| Biometría | Python 3 + Flask + PyTorch (CNN ArcFace) | 5000 |
| Base de datos | PostgreSQL 15+ | 5432 |
| IoT | ChirpStack + Mosquitto + Redis (LoRa, 915 MHz) | 8080 / 1700 UDP |

---

## Requisitos previos

- Node.js 18+
- PostgreSQL 15+ (o Docker)
- Python 3.10+ con pip
- LibreOffice (conversión de documentos DOCX a PDF)

---

## Instalación

### Con Docker (recomendado)

```bash
docker compose up -d --build
```

Levanta PostgreSQL, backend, servicio de iris, frontend (nginx), Redis, Mosquitto y ChirpStack.

### Manual

```bash
# 1. Base de datos
createdb siggan

# 2. Backend
cd Backend
npm install
cp .env.example .env        # editar DATABASE_URL y secretos
npx prisma migrate deploy
npx prisma db seed
npm run dev                 # tsx watch, puerto 3001

# 3. Frontend
cd Frontend/siggan-web
npm install
npm start                   # puerto 3000

# 4. Servicio de biometría (opcional)
cd Backend
pip install -r requirements.txt
python iris_service.py      # puerto 5000
```

En Windows, `start-all.bat` inicia los servicios juntos.

---

## Credenciales de prueba (solo datos de seed)

| Rol | Email | Password |
|-----|-------|----------|
| Super Admin | admin@siggan.mx | siggan2026 |
| MVZ | mvz@siggan.mx | siggan2026 |
| Productor | juan.martinez@siggan.mx | siggan2026 |
| Productor | maria.garcia@siggan.mx | siggan2026 |

Cámbialas antes de exponer el sistema fuera de una red de pruebas.

---

## Estructura del proyecto

```
BIMAT/
├── Backend/
│   ├── src/
│   │   ├── main.ts, app.module.ts    # Arranque NestJS (GraphQL)
│   │   ├── index.ts                  # Servidor Express heredado (rutas REST)
│   │   ├── modules/                  # animales, biometria, blockchain, control, cuarentena,
│   │   │                             # dashboard, documentos, eventos, formularios,
│   │   │                             # generar-documentos, iot, marketplace, upps, ...
│   │   └── routes/ · middleware/ · auth/ · config/
│   ├── prisma/                       # schema.prisma, seed.ts, migrations/
│   ├── Formatos/                     # Plantillas DOCX (SENASICA)
│   ├── models/ · iris_service.py     # Modelo PyTorch y microservicio de iris
│   └── scripts/                      # Utilidades (p. ej. reregistrar-blockchain.ts)
├── Frontend/siggan-web/              # App React (pages/, components/, services/, context/)
├── chirpstack/                       # Configuración de ChirpStack y Mosquitto
├── para sensores fisicos/            # Simulador y firmware de sensores
├── iris-training/                    # Pipeline de entrenamiento del modelo de iris
├── docs/                             # Diagramas y colección Postman
└── docker-compose.yml · start-all.bat · migrar-servidor.sh
```

---

## Pantallas del frontend

Públicas: `/login`, `/registro`, `/verificar` (verificación por iris), `/trazabilidad/:arete`.

Con sesión: animales, propietarios, UPPs, eventos, aretes, marketplace, formularios, IoT, **Red LoRa**
(`/red-lora`), notificaciones, biometría, búsqueda, cuarentena y control ganadero. Para administración:
`/admin/usuarios` y `/admin/blockchain`.

---

## API

La API principal es GraphQL (NestJS). Siguen disponibles estos endpoints REST:

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/api/auth/login` | Iniciar sesión |
| GET/POST | `/api/animales` | Listar / registrar animales |
| GET/PUT | `/api/animales/:id` | Detalle / actualización |
| GET | `/api/upps`, `/api/propietarios` | UPPs y propietarios |
| POST | `/api/biometria/registrar` · `/verificar` | Registro y verificación de iris |
| POST | `/api/iot/chirpstack-uplink` | Uplink del gateway LoRa |
| GET | `/api/dashboard/stats` | Estadísticas generales |

### Documentos SENASICA (`/api/generar-documentos/…`)

`acta-nacimiento` · `compraventa` · `programacion-pruebas` · `solicitud-prueba` · `solicitud-exportacion`
(máx. 10 animales). docxtemplater rellena la plantilla DOCX y LibreOffice la convierte a PDF.

---

## Roles y permisos

```
SUPER_ADMIN (Primario) > SUPER_ADMIN > ADMIN > MVZ > PRODUCTOR
```

- **SUPER_ADMIN / ADMIN**: usuarios, UPPs, animales y administración de blockchain.
- **MVZ**: eventos sanitarios, formularios SENASICA, cuarentenas.
- **PRODUCTOR**: consulta y registro de sus propios animales.
- **Ventanillas oficiales** (SINIIGA, Unión Ganadera, Juez): acceso a la web para trámites multi-actor.

---

## Modelos de datos principales

`Usuario`, `Propietario`, `UPP`, `Animal`, `EventoSanitario`, `HistorialArete`, `Formulario`,
`NodoIoT` / `LecturaIoT` / `AlertaIoT`, `OfertaMarketplace`, `AreteDisponible` y los modelos de
Control Ganadero (peso, leche, evento reproductivo). Ver `Backend/prisma/schema.prisma`.

---

## Variables de entorno (`Backend/.env`)

```env
DATABASE_URL="postgresql://usuario:password@localhost:5432/siggan"
JWT_SECRET="tu_secreto_jwt"
PORT=3001
IRIS_SERVICE_URL="http://localhost:5000"
```

Consulta `Backend/.env.example` para la lista completa (Better Auth, blockchain, ChirpStack).
