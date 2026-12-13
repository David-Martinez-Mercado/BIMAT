# BIMAT — Identidad biométrica y trazabilidad ganadera

Plataforma de identificación y trazabilidad de ganado bovino: biometría de iris, collares y balizas IoT
por LoRa, registro verificable en blockchain, formularios SENASICA y generación de documentos oficiales.

> BIMAT es el nombre visible del proyecto antes llamado **SIGGAN**. Los identificadores internos conservan
> el prefijo `siggan` (nombre del paquete, claves de `localStorage`, `window.__SIGGAN_CONFIG__`, correos
> `@siggan.mx`) para no romper datos ni sesiones existentes.

---

## Estado del proyecto

Actualizado: 2026-12-13

| Área | Estado |
|------|--------|
| Rediseño BIMAT (marca, escenario oscuro, login en dos columnas, colores con contraste AA) | Hecho |
| Pantalla **Red LoRa** (simulación de la malla de balizas) | Hecho, con datos de ejemplo |
| Control Ganadero (peso, leche, eventos reproductivos) | Hecho |
| Roles de ventanilla (SINIIGA, Unión Ganadera, Juez) con acceso a la web | Hecho |
| Pipeline LoRa (ChirpStack + webhook multi-vaca) | Hecho en backend; falta firmware de baliza real |
| Biometría de iris verificable + registro en blockchain | En curso |
| Cadena de integridad con **firma post-cuántica** (ML-DSA-65) por bloque | Hecho (ver [Seguridad post-cuántica](#seguridad-post-cuántica)) |
| Tokens de dispositivo IoT firmados con ML-DSA-65 (llave distinta a la de la cadena) | Hecho |
| Sello firmado de la cabeza de la cadena (SLH-DSA-SHA2-128s) | Hecho (script manual) |
| TLS híbrido `X25519MLKEM768` en el borde | **Pendiente** (hoy el borde es HTTP/Firebase) |
| Secretos por defecto en el código (`dev-secret`, `siggan-secret-key-2026`) | Eliminados: en producción el backend no arranca sin secretos reales, y `JWT_SECRET` se exige al usarse |
| Datos de simulación completos (nacimientos, vacunas, compras, formularios, IoT, cuentas bloqueadas) | Hecho |
| Despliegue en Ubuntu Server con Docker | Operativo |

Pendientes conocidos:

- La pantalla Red LoRa dibuja datos de ejemplo, no telemetría real: aún no existe firmware de baliza que
  consulte a los collares.
- El `@theme` de `index.css` usa sintaxis de Tailwind v4, pero el frontend usa `react-scripts` con Tailwind v3
  por CDN; lo que deba funcionar va en `:root` y en `tailwind.config` de `public/index.html`.
- Hay errores de TypeScript preexistentes por `string | string[]` en queries de Prisma en algunos módulos.
- Las suites Jest `animales`, `auth` y `dashboard` fallan desde antes de este trabajo: importan `supertest`,
  que no está declarado como dependencia.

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

- **Node.js 24+** (trae OpenSSL 3.5, que incluye ML-DSA y SLH-DSA; con Node 20/22 el backend no puede firmar)
- PostgreSQL 15+ (o Docker)
- Python 3.10+ con pip
- LibreOffice (conversión de documentos DOCX a PDF)

---

## Instalación

### Con Docker (recomendado)

```bash
./generar-llaves.sh              # una sola vez: crea las llaves privadas post-cuánticas (no las sobrescribe)
# Crea un .env en la raíz con POSTGRES_PASSWORD, SIGGAN_HOST, JWT_SECRET, BETTER_AUTH_SECRET y
# BLOCKCHAIN_SALT (los tres últimos con `openssl rand -hex 32`; ver "Variables de entorno").
docker compose up -d --build
```

Levanta PostgreSQL, backend, servicio de iris, frontend (nginx), Redis, Mosquitto y ChirpStack. Las llaves
privadas entran al contenedor como **secretos de Docker** (`/run/secrets/…`), no como variables de entorno ni
dentro de la imagen. En el servidor, `./migrar-servidor.sh` aplica las migraciones y respalda antes.

### Manual

```bash
# 1. Base de datos
createdb siggan

# 2. Backend
cd Backend
npm install --legacy-peer-deps
cp .env.example .env        # editar DATABASE_URL y reemplazar los GENERA_* por secretos reales
npm run blockchain:generar-llave                                              # llave de la cadena
node scripts/generar-llave-pqc.js --tipo auth --salida secrets/auth_signing_key.pem   # llave de dispositivos
npx prisma migrate deploy
npx prisma db seed          # simulación completa; se niega a correr si la base ya tiene datos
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

Cuentas **simuladas**: no existen personas detrás y los correos `example.com` son un dominio reservado que no
entrega a nadie. Cámbialas o bórralas antes de exponer el sistema fuera de una red de pruebas.

| Rol | Email | Contraseña | Notas |
|-----|-------|-----------|-------|
| Super Admin (primario) | superadmin@siggan.mx | super123 | |
| Admin | admin@siggan.mx | admin123 | |
| MVZ | mvz@siggan.mx | mvz123 | Dr. Roberto Méndez, Durango |
| MVZ | mvz2@siggan.mx | mvz2123 | Dra. Laura Hernández, Canatlán |
| Productor | juan@email.com | prod123 | Rancho El Mezquite (cría y engorda) |
| Productor | maria@email.com | prod123 | Rancho Las Flores (lechería) |
| Productor | carlos@email.com | prod123 | Rancho Santa Rita (exportación; tiene un reactor TB en cuarentena) |
| SINIIGA | siniiga.durango@example.com | siniiga123 | Ventanilla |
| Unión Ganadera | union.durango@example.com · union.regional@example.com | union123 | Ventanillas |
| Juez | juez.durango@example.com · juez.canatlan@example.com | juez123 | Ventanillas |
| *Pendiente de aprobación* | pendiente@email.com · mvzpendiente@siggan.mx | pend123 | No entra: "pendiente de aprobación" |
| *Suspendida temporalmente* | suspendido@email.com | susp123 | No entra: muestra el motivo |
| *Suspendido definitivamente* | bloqueado@email.com | bloq123 | No entra: muestra el motivo |

Las tres últimas filas existen para probar el flujo de cuentas no activas.

### Datos de simulación

`npx prisma db seed` siembra el ciclo ganadero completo, de 2025 al 2026-12-13, con un azar de semilla fija
(las mismas cifras en cada corrida):

- **16 cuentas** en todos los estados, **4 propietarios** y **6 UPPs** (aprobadas, una pendiente y una rechazada).
- **45 animales** con todos los campos: genealogía (madre y padre), aretes nacionales y de exportación, RFID,
  collar LoRa, peso y hora de nacimiento, tipo de parto, gemelos, condición corporal y un `irisHash` **inventado**
  (no hay iris detrás). Tres aretes perdidos y repuestos dejan historial.
- **29 registros reproductivos** (celo → monta/IA → diagnóstico → parto, más un aborto y un diagnóstico negativo).
- **235 eventos sanitarios**: campañas de TB/BR, vacunas, desparasitaciones, tratamientos y un **reactor TB**
  que deja al animal y a su UPP en cuarentena.
- **370 pesajes y 308 ordeños** (Control Ganadero), **896 lecturas IoT** y 7 alertas.
- **12 ofertas de marketplace** en los 7 estatus, 4 de ellas transferidas (cambia el propietario y se emite el
  contrato de compraventa).
- **28 formularios** de los 7 tipos en borrador, enviado, aprobado y rechazado.
- **348 bloques firmados** (1 segmento) en orden cronológico.

El seed escribe por el mismo camino que la aplicación (`anexarBloque`), así que la cadena nace firmada. Se niega a
correr sobre una base con datos; para reiniciarla usa `Backend/scripts/reset/vaciar-datos.sql` (o
`./migrar-servidor.sh --reiniciar-datos` en el servidor).

> **No uses `prisma migrate reset` ni `TRUNCATE … CASCADE` sobre esta base.** Comparte base con las tablas del bot
> de notificaciones (`contactos`, `tramites_bot`, `otp_bot`…), que Prisma no conoce: un reset las vería como
> deriva y las borraría junto con los `chat_id`. `vaciar-datos.sql` conserva `contactos` y
> `restaurar-contactos.sql` los reengancha a las UPPs y usuarios nuevos por `claveUPP` y correo.
>
> Con el bot encendido, sembrar lecturas IoT dispara sus alertas por correo y Telegram. Apágalo antes.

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

## Seguridad post-cuántica

Una computadora cuántica suficientemente grande rompería la criptografía de llave pública de hoy (RSA, ECDSA,
Diffie-Hellman) con el algoritmo de Shor. Para un registro ganadero que debe poder auditarse **durante años**, una
firma que hoy es sólida puede ser falsificable en el futuro. BIMAT usa algoritmos estandarizados por NIST en 2024,
disponibles en Node 24 / OpenSSL 3.5 **sin dependencias nuevas**.

### Dónde se usa y por qué

| Componente | Algoritmo | Estándar | Qué protege y por qué ahí |
|---|---|---|---|
| **Cada bloque de la cadena** | **ML-DSA-65** | FIPS 204, categoría NIST 3 | Antes la cadena era SHA-256 + una sal: quien tuviera la sal y escritura en la base reescribía todo de forma consistente. Ahora cada bloque lleva una firma que sólo produce la llave privada, guardada **fuera de la base**. |
| **Tokens de dispositivo IoT** (gateways) | **ML-DSA-65**, llave **distinta** | FIPS 204 | Antes eran JWT HS256 con un secreto que, si faltaba, caía a `dev-secret`: cualquiera podía falsificar un token de 30 días. Ahora los emite el servidor con una llave privada y se verifican con la pública. |
| **Cabeza de la cadena** (sello) | **SLH-DSA-SHA2-128s**, tercera llave | FIPS 205, categoría NIST 1 | La firma por bloque no ve que alguien **borre los últimos bloques**. El sello congela el último bloque y se guarda fuera de la base. Se usa un algoritmo basado **sólo en hashes**, para no depender de los retículos de ML-DSA. |
| TLS entre navegador y servidor | `X25519MLKEM768` (híbrido) | FIPS 203 | **Pendiente.** Evita "cosechar hoy, descifrar mañana". Ver "Límites". |

Las tres llaves son independientes y cada una firma con su **contexto** (`BIMAT/chain/v1`, `BIMAT/auth/v1`,
`BIMAT/seal/v1`). Una firma de la cadena no verifica como token ni como sello, aunque el mensaje fuera idéntico
(hay pruebas para eso). Si una llave se filtra, las otras siguen siendo válidas.

### Dónde NO se usa, y por qué

| Elemento | Se queda como está | Razón |
|---|---|---|
| Huella de documentos y de bloques (**SHA-256**) | Sin cambios | Un hash no usa llave pública. Shor no lo afecta y Grover lo deja en ~128 bits de seguridad, suficiente. Cambiarlo invalidaría todas las huellas. |
| Contraseñas (**bcrypt**) | Sin cambios | Es un hash lento de contraseñas, no una firma ni un intercambio de llaves. |
| Sesión web (Better Auth) | Sin cambios | Es una cookie opaca guardada en la base: no hay firma ni intercambio de llaves que atacar. El riesgo cuántico de la sesión está en el **transporte** (fila TLS), no en la cookie. |
| JWT HS256 del servidor Express heredado | Sólo se quitó el secreto por defecto | Es un MAC simétrico; no es vulnerable a Shor. |

### Qué tan segura la vuelve (sin exagerar)

| Amenaza | Antes | Ahora |
|---|---|---|
| Alguien con **acceso de escritura a la base** (inyección SQL, credenciales robadas) reescribe la cadena y recalcula los hashes | Posible: sólo necesitaba la sal, que además tenía un valor por defecto público | Se detecta (`FIRMA_INVALIDA`): no puede firmar sin la llave privada, que no está en la base |
| Alguien **quita las firmas** de los bloques recientes | No existían | Se detecta (`FIRMA_AUSENTE`) |
| Alguien **borra los últimos bloques** | No se detectaba | Se detecta con el sello SLH-DSA, **si** guardaste el sello fuera de la base |
| Adversario **con computadora cuántica** quiere falsificar firmas de bloques o tokens | No había firma que atacar | ML-DSA-65 está diseñado para resistir ataques cuánticos y clásicos (categoría 3, comparable a buscar una llave AES-192) |
| **Falsificar un token de dispositivo** | Trivial si el secreto era `dev-secret` | Ya no hay secreto por defecto; el token exige la llave privada |
| Reutilizar una firma de un dominio en otro (bloque ↔ token ↔ sello) | — | Imposible: contextos y llaves distintos |
| "Cosechar ahora, descifrar después" del tráfico | Vulnerable | **Sigue vulnerable** hasta activar el TLS híbrido |

### Límites (lo que esto NO resuelve)

- **Quien obtenga la llave privada del servidor firma como el servidor.** Si alguien entra al host (no sólo a la
  base) y lee `/run/secrets/chain_signing_key`, puede fabricar bloques válidos. La firma protege contra el
  compromiso de la **base**, no contra el del servidor completo. Para endurecerlo: HSM/KMS o firmar en otra máquina.
- **No es descentralización.** Sigue siendo un único servidor el que firma. La cadena prueba integridad y orden,
  no consenso entre partes.
- **La firma no oculta datos.** Da integridad y no repudio, no confidencialidad. Los datos siguen en claro en la base.
- **El sello sólo sirve si lo guardas fuera de la base** (git, correo, impreso). Un sello guardado en la misma base
  que un atacante controla no prueba nada.
- **Implementación reciente y sin auditoría independiente.** ML-DSA/SLH-DSA llegaron a Node con OpenSSL 3.5; el
  módulo no está validado FIPS 140. Usa los estándares, pero no hay certificación de este despliegue.
- **El TLS híbrido no está activo.** Hoy el borde es HTTP (nginx en el puerto 80) o el TLS de Firebase/túnel. Para
  activarlo hace falta un terminador con OpenSSL ≥ 3.5 y `ssl_ecdh_curve X25519MLKEM768:X25519` (y verificar con
  `openssl s_client -groups X25519MLKEM768`). Mientras tanto la confidencialidad del tráfico no es post-cuántica.
- **Costo:** cada bloque guarda ~4.4 KB de firma (3,309 B en base64) y un token de dispositivo mide ~4.6 KB (cabe en
  los límites de cabecera por defecto de nginx y Node, pero verifícalo con tu túnel).
- **Los `irisHash` del seed son inventados.** Con iris reales, el hash biométrico debe tratarse como dato sensible.

### Operación

| Variable | Para qué | Notas |
|---|---|---|
| `BLOCKCHAIN_SIGNING_KEY_FILE` | Llave privada ML-DSA de la cadena | Archivo PEM modo `0400`. En Docker: `/run/secrets/chain_signing_key` |
| `AUTH_SIGNING_KEY_FILE` | Llave privada ML-DSA de tokens de dispositivo | **Distinta** de la anterior |
| `SEAL_SIGNING_KEY_FILE` | Llave privada SLH-DSA del sello | Sólo para `blockchain:sellar-cabeza` |
| `BLOCKCHAIN_PUBLIC_KEYS_DIR` / `AUTH_PUBLIC_KEYS_DIR` / `SEAL_PUBLIC_KEYS_DIR` | Dónde están las llaves **públicas** | Por defecto `config/{chain,auth,seal}-public-keys/`. Se versionan: **nunca** en la base, o quien escriba en ella podría añadir la suya |
| `DEVICE_TOKEN_TTL_DAYS` | Vigencia del token de dispositivo | 30 por defecto: los gateways sólo piden token al arrancar |
| `PQC_PERMISOS_ESTRICTOS` | `false` sólo en Windows/Docker Desktop | Allí los bind mounts aparecen como `0777`. **No lo uses en el servidor** |

```bash
# Generar las llaves (nunca sobrescribe una existente)
./generar-llaves.sh                                  # Docker: cadena + auth, en un contenedor node:24 desechable
npm run blockchain:generar-llave                     # cadena, en local
npm run blockchain:generar-llave-sello               # sello

# Verificar la cadena (consulta GraphQL verificarCadenaCompleta o la pantalla /admin/blockchain)
npm run blockchain:diagnosticar

# Sellar la cabeza y comprobarla más tarde
npm run blockchain:sellar-cabeza -- --salida sellos
npm run blockchain:verificar-sello -- sellos/sello-348.json
```

- **Respalda `Backend/secrets/*.pem` fuera del servidor.** Si se pierden, lo ya firmado sigue verificando, pero no
  se podrán firmar bloques nuevos con esa llave.
- **Rotar:** genera una llave nueva (otro `llaveId`) y apunta la variable a ella. **No borres las públicas
  antiguas** de `config/chain-public-keys/`: se necesitan para verificar el historial.
- **Revocar una llave filtrada:** en `config/chain-public-keys/politica.json`, añade
  `"revocadas": { "<llaveId>": "<índice desde el que deja de valer>" }` y despliega. Los bloques firmados con ella
  desde ese índice se marcan inválidos.
- La política `firmasObligatoriasDesde` fija desde qué bloque la firma es obligatoria (en esta cadena, desde el 1).

---

## Modelos de datos principales

`Usuario`, `Propietario`, `UPP`, `Animal`, `EventoSanitario`, `HistorialArete`, `Formulario`,
`NodoIoT` / `LecturaIoT` / `AlertaIoT`, `OfertaMarketplace`, `AreteDisponible` y los modelos de
Control Ganadero (peso, leche, evento reproductivo). Ver `Backend/prisma/schema.prisma`.

---

## Variables de entorno (`Backend/.env`)

```env
DATABASE_URL="postgresql://usuario:password@localhost:5432/siggan"
PORT=3001
IRIS_SERVICE_URL="http://localhost:5000"

# Secretos: se rechazan si faltan, miden menos de 32 caracteres o conservan un valor por defecto/
# placeholder (en producción el backend sale con error). Genera cada uno con:  openssl rand -hex 32
JWT_SECRET="GENERA_con_openssl_rand_hex_32"
BETTER_AUTH_SECRET="GENERA_con_openssl_rand_hex_32"
BLOCKCHAIN_SALT="GENERA_con_openssl_rand_hex_32"

# Llaves post-cuánticas (ver "Seguridad post-cuántica")
BLOCKCHAIN_SIGNING_KEY_FILE="secrets/chain_signing_key.pem"
AUTH_SIGNING_KEY_FILE="secrets/auth_signing_key.pem"
```

> `BLOCKCHAIN_SALT` forma parte del hash de cada bloque: **cambiarla invalida la cadena existente**. Define una vez
> y no la rotes sin reiniciar la cadena.

Consulta `Backend/.env.example` para la lista completa (Better Auth, blockchain, ChirpStack).
