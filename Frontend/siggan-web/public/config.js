// Configuración leída en RUNTIME, no al compilar.
//
// Este archivo se copia tal cual al build y se carga antes del bundle de React,
// así que se puede editar y volver a desplegar sin recompilar nada:
//
//     firebase deploy --only hosting      (unos 15 segundos)
//
// `apiBase` es la raíz pública del backend, SIN barra final y SIN /api ni
// /graphql — esas las agrega la app sola. Es la URL que imprime cloudflared:
//
//     cloudflared tunnel --url http://localhost:4000
//     -> https://algo-random.trycloudflare.com
//
// Si se deja el marcador de abajo o queda vacío, la app cae a la URL de
// compilación (localhost:4000), que solo sirve en la máquina del backend.
window.__SIGGAN_CONFIG__ = {
  // Vacío en desarrollo local: cae al fallback de compilación (localhost:4000).
  // El túnel anterior (levantado 2026-07-31) ya no responde.
  apiBase: '',
};
