import { GRAPHQL_URL } from './config';

// La URL se resuelve en runtime (public/config.js) para no tener que reconstruir
// la app cada vez que cambia la URL del túnel — ver services/config.ts.
const endpoint = GRAPHQL_URL;

// Cliente GraphQL hecho a mano con fetch puro — graphql-request es en esencia esto mismo,
// pero npm install falla de forma persistente en este entorno (ECONNRESET contra
// registry.npmjs.org incluso para el tarball ya resuelto, en varios reintentos). Evitar la
// dependencia entera resuelve el bloqueo sin esperar a que la red coopere.
//
// Las páginas existentes esperan errores con forma axios (err.response?.data?.error,
// err.response?.status) — se conserva esa forma aquí para no tener que tocar cada catch
// de la app al migrar de REST a GraphQL.
export async function gql<T = any>(query: string, variables?: Record<string, unknown>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }),
    });
  } catch {
    const wrapped: any = new Error('No se pudo conectar con el servidor');
    wrapped.response = { status: 0, data: { error: 'No se pudo conectar con el servidor' } };
    throw wrapped;
  }

  const body = await res.json().catch(() => ({}));

  if (body.errors?.length) {
    const gqlError = body.errors[0];
    const message = gqlError?.message || 'Error de red';
    const status = gqlError?.extensions?.originalError?.statusCode || res.status || 500;
    const wrapped: any = new Error(message);
    wrapped.response = { status, data: { error: message } };
    throw wrapped;
  }

  if (!res.ok) {
    const wrapped: any = new Error('Error de red');
    wrapped.response = { status: res.status, data: { error: 'Error de red' } };
    throw wrapped;
  }

  return body.data as T;
}
