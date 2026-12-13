#!/usr/bin/env bash
#
# Aplica las migraciones de Prisma en el servidor (Ubuntu + Docker Compose).
#
#   ./migrar-servidor.sh              respalda, muestra lo pendiente, pregunta y aplica
#   ./migrar-servidor.sh --seed       además corre el seed (es idempotente: upserts)
#   ./migrar-servidor.sh -y           sin preguntar (para correrlo desde otro script)
#   ./migrar-servidor.sh --sin-respaldo
#
# Por qué existe en vez de escribir el comando a mano:
#
#  1. DEPLOY_UBUNTU.md nunca migraba. Iba de `docker compose up -d --build`
#     directo al seed, así que sobre un volumen de Postgres virgen no hay
#     tablas que sembrar. Este script es el paso que faltaba.
#
#  2. Las migraciones viven DENTRO de la imagen (`COPY prisma ./prisma` en el
#     Dockerfile). Si haces `git pull` y migras sin reconstruir, el contenedor
#     sigue teniendo las migraciones viejas y `migrate deploy` responde "No
#     pending migrations" — todo parece haber salido bien y no se aplicó nada.
#     Aquí se compara la carpeta local contra la del contenedor antes de tocar
#     la base.
#
#  3. `migrate deploy` es el ÚNICO comando de migración seguro aquí. `migrate
#     dev` y `migrate reset` comparan el esquema con la base, y si algún día
#     esta base también hospeda las tablas del bot de trámites (contactos,
#     tramites_bot, otp_bot… las crea el otro repo con SQL suelto, fuera de
#     Prisma), las leen como drift y ofrecen RESETEAR. Nunca los uses aquí.
#
set -euo pipefail

cd "$(dirname "$0")"

SEED=0
RESPALDO=1
PREGUNTAR=1

for arg in "$@"; do
  case "$arg" in
    --seed)          SEED=1 ;;
    --sin-respaldo)  RESPALDO=0 ;;
    -y|--si)         PREGUNTAR=0 ;;
    -h|--help)       sed -n '2,30p' "$0"; exit 0 ;;
    *) echo "Opción desconocida: $arg (usa --help)"; exit 2 ;;
  esac
done

# `docker compose` (v2, plugin) o `docker-compose` (v1). El DEPLOY_UBUNTU usa v2.
if docker compose version >/dev/null 2>&1; then
  DC="docker compose"
elif command -v docker-compose >/dev/null 2>&1; then
  DC="docker-compose"
else
  echo "ERROR: no encontré ni 'docker compose' ni 'docker-compose'."
  exit 1
fi

echo
echo "=== SIGGAN · migración en el servidor ==="
echo

# ── 1. Los servicios tienen que estar arriba ─────────────────────────────────
if ! $DC ps --status running --services 2>/dev/null | grep -qx postgres; then
  echo "ERROR: el servicio 'postgres' no está corriendo."
  echo "       Levanta todo primero:  $DC up -d --build"
  exit 1
fi

if ! $DC ps --status running --services 2>/dev/null | grep -qx backend; then
  echo "ERROR: el servicio 'backend' no está corriendo."
  echo "       Levanta todo primero:  $DC up -d --build"
  exit 1
fi

# Postgres puede estar 'running' y todavía no aceptar conexiones.
if ! $DC exec -T postgres pg_isready -U postgres >/dev/null 2>&1; then
  echo "ERROR: Postgres está arriba pero no acepta conexiones todavía."
  echo "       Espera unos segundos y vuelve a intentar."
  exit 1
fi

# ── 2. ¿La imagen trae las migraciones de este checkout? ─────────────────────
# Ver el punto 2 de la cabecera: sin esto, migrar tras un `git pull` sin
# reconstruir dice "todo al día" y no aplica nada.
locales=$(ls -1 Backend/prisma/migrations | grep -v migration_lock.toml | sort)
enimagen=$($DC exec -T backend ls -1 prisma/migrations 2>/dev/null | grep -v migration_lock.toml | tr -d '\r' | sort)

faltan=$(comm -23 <(echo "$locales") <(echo "$enimagen") || true)

if [ -n "$faltan" ]; then
  echo "ERROR: la imagen del backend no tiene estas migraciones del repo:"
  echo "$faltan" | sed 's/^/         /'
  echo
  echo "       La carpeta prisma/ se copia DENTRO de la imagen, así que hay que"
  echo "       reconstruir antes de migrar:"
  echo
  echo "           $DC up -d --build backend"
  echo
  echo "       (sin esto, 'migrate deploy' diría 'No pending migrations' y no"
  echo "        aplicaría nada, pareciendo que salió bien)"
  exit 1
fi

echo "[ok] La imagen del backend trae todas las migraciones del repo."
echo

# ── 3. Respaldo ──────────────────────────────────────────────────────────────
if [ "$RESPALDO" -eq 1 ]; then
  mkdir -p backups
  DESTINO="backups/siggan_db_$(date +%Y%m%d-%H%M%S).sql.gz"
  echo "[...] Respaldando la base en $DESTINO"
  # -T: sin TTY, si no el gzip recibe basura de control.
  $DC exec -T postgres pg_dump -U postgres siggan_db | gzip > "$DESTINO"
  # `set -o pipefail` ya aborta si pg_dump truena, pero un dump que sale con 0
  # sobre una base vacía o a medio arrancar produce un .gz válido y minúsculo.
  # El tamaño es lo que distingue "respaldé" de "creí que respaldé".
  if [ ! -s "$DESTINO" ] || [ "$(stat -c%s "$DESTINO")" -lt 1024 ]; then
    echo "ERROR: el respaldo salió vacío o sospechosamente pequeño. No sigo."
    exit 1
  fi
  echo "[ok]  Respaldo de $(du -h "$DESTINO" | cut -f1)"
  echo
  echo "      Para restaurarlo si algo sale mal:"
  echo "          gunzip -c $DESTINO | $DC exec -T postgres psql -U postgres siggan_db"
  echo
else
  echo "[AVISO] --sin-respaldo: no hay a dónde volver si algo sale mal."
  echo
fi

# ── 4. Qué está pendiente ────────────────────────────────────────────────────
echo "=== Migraciones pendientes ==="
$DC exec -T backend npx prisma migrate status || true
echo

# Si la base ya tiene datos pero migrate status lista MUCHAS pendientes, casi
# seguro se creó con `prisma db push` (o restaurando un dump) y nadie registró
# el historial. Aplicarlas ahí truena a la primera: intenta crear tablas que ya
# existen. La salida se arregla marcándolas como aplicadas una por una:
#
#     $DC exec -T backend npx prisma migrate resolve --applied <nombre_carpeta>
#
# ...para todas MENOS las que de verdad falten. Por eso este script pregunta en
# vez de aplicar de corrido.
tablas=$($DC exec -T postgres psql -U postgres -d siggan_db -Atc   "SELECT count(*) FROM information_schema.tables WHERE table_schema='public'" | tr -d '')

if [ "${tablas:-0}" -gt 5 ]; then
  echo "Nota: la base ya tiene $tablas tablas. Si arriba salen migraciones"
  echo "      pendientes que evidentemente YA están aplicadas, el historial"
  echo "      (_prisma_migrations) está incompleto — no las apliques: márcalas"
  echo "      una por una con 'npx prisma migrate resolve --applied <carpeta>'."
  echo
fi

if [ "$PREGUNTAR" -eq 1 ]; then
  read -r -p "¿Aplicar las migraciones? [s/N]: " OK
  if [ "$OK" != "s" ] && [ "$OK" != "S" ]; then
    echo "Cancelado. La base quedó intacta."
    exit 0
  fi
fi

# ── 5. Aplicar ───────────────────────────────────────────────────────────────
echo
echo "=== prisma migrate deploy ==="
$DC exec -T backend npx prisma migrate deploy
echo

# ── 6. Comprobar contra la base, no contra la salida del comando ─────────────
echo "=== Verificación ==="
echo "Valores de enum \"Rol\" en la base:"
$DC exec -T postgres psql -U postgres -d siggan_db -Atc \
  'SELECT e.enumlabel FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid WHERE t.typname = '"'"'Rol'"'"' ORDER BY e.enumsortorder' \
  | sed 's/^/  - /'
echo

# ── 7. Seed ──────────────────────────────────────────────────────────────────
if [ "$SEED" -eq 1 ]; then
  echo "=== prisma db seed ==="
  echo "(es idempotente: hace upsert por correo, no duplica lo que ya existe)"
  $DC exec -T backend npx prisma db seed
  echo
  echo "Usuarios de ventanilla:"
  $DC exec -T postgres psql -U postgres -d siggan_db -Atc \
    "SELECT email || '  ' || rol FROM usuarios WHERE rol IN ('SINIIGA','UNION_GANADERA','JUEZ') ORDER BY rol, email" \
    | sed 's/^/  - /'
  echo
fi

echo "Listo."
