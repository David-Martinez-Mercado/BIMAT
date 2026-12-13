#!/usr/bin/env bash
#
# Genera las dos llaves privadas post-cuanticas (ML-DSA-65) que necesita el backend:
#   Backend/secrets/chain_signing_key.pem   firma los bloques de la cadena
#   Backend/secrets/auth_signing_key.pem    firma los tokens de dispositivo
# y deja sus llaves PUBLICAS en Backend/config/{chain,auth}-public-keys/.
#
# Es idempotente: si una llave ya existe NO la toca (perderla impediria firmar bloques
# nuevos). Se corre UNA vez, antes de `docker compose up`, en el servidor:
#
#     ./generar-llaves.sh
#
# Usa un contenedor node:24 desechable porque el Node del host puede ser viejo: ML-DSA
# necesita OpenSSL 3.5 (Ubuntu 24.04 trae 3.0).
set -euo pipefail
cd "$(dirname "$0")"

mkdir -p Backend/secrets
chmod 700 Backend/secrets

generar() {
  local tipo="$1" archivo="$2"
  if [ -f "Backend/secrets/$archivo" ]; then
    echo "[ok] Backend/secrets/$archivo ya existe; no se toca."
    return
  fi
  docker run --rm -u "$(id -u):$(id -g)" -v "$PWD/Backend:/w" -w /w node:24-slim \
    node scripts/generar-llave-pqc.js --tipo "$tipo" --salida "secrets/$archivo"
}

generar cadena chain_signing_key.pem
generar auth   auth_signing_key.pem

cat <<'AVISO'

IMPORTANTE
  1. Respalda Backend/secrets/*.pem FUERA de este servidor (gestor de contrasenas o USB
     cifrado). Si se pierden, lo ya firmado sigue verificando, pero no se firman bloques
     nuevos.
  2. Las llaves PUBLICAS nuevas (Backend/config/*-public-keys/*.pem) deben subirse a git
     para que cualquier otro despliegue pueda verificar esta cadena.
  3. NUNCA subas Backend/secrets/ (ya esta en .gitignore).
AVISO
