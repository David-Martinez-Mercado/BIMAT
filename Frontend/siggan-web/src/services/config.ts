// Resuelve a qué backend apunta la app.
//
// El problema que resuelve: create-react-app sustituye las `process.env.REACT_APP_*`
// en tiempo de COMPILACIÓN, así que la URL del backend queda incrustada en el
// bundle. Con el backend detrás de un túnel gratuito (cuya URL cambia cada vez
// que se reinicia), cada cambio obligaba a reconstruir la app entera y volver a
// desplegarla.
//
// En vez de eso, `public/config.js` define `window.__SIGGAN_CONFIG__` y se carga
// como un <script> aparte antes del bundle. Cambiar de túnel es editar ese
// archivo y volver a subirlo — segundos, sin recompilar nada.
//
// Orden de precedencia:
//   1. window.__SIGGAN_CONFIG__  (config en runtime, la del despliegue)
//   2. REACT_APP_*               (build local, `npm start` en desarrollo)
//   3. localhost:4000            (último recurso)

type SigganConfig = { apiBase?: string };

declare global {
  interface Window {
    __SIGGAN_CONFIG__?: SigganConfig;
  }
}

const LOCAL = 'http://localhost:4000';

// Se ignora un apiBase vacío o dejado con el marcador de plantilla: si el
// config.js se sube sin rellenar, es mejor caer al valor de compilación que
// mandar todas las peticiones a una URL inválida.
function baseEnRuntime(): string | null {
  const valor = window.__SIGGAN_CONFIG__?.apiBase;
  if (!valor || valor.startsWith('__')) return null;
  return valor.replace(/\/+$/, '');
}

const base = baseEnRuntime();

export const GRAPHQL_URL = base
  ? `${base}/graphql`
  : process.env.REACT_APP_GRAPHQL_URL || `${LOCAL}/graphql`;

export const REST_URL = base
  ? `${base}/api`
  : process.env.REACT_APP_REST_API_URL || `${LOCAL}/api`;
