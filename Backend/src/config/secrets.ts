/**
 * Lectura de secretos que NUNCA cae a un valor por defecto escrito en el código.
 *
 * Antes, cuatro sitios hacían `process.env.JWT_SECRET || 'valor-conocido'`. Ese valor
 * está en el repositorio, así que si la variable faltaba el sistema seguía funcionando
 * y cualquiera que leyera el código podía fabricar tokens válidos (los de dispositivo
 * IoT duran 30 días). Un servidor mal configurado debe negarse a trabajar, no hacerlo
 * con una llave pública.
 */

// Valores que alguna vez estuvieron en el repo, en .env.example o en documentación.
const VALORES_CONOCIDOS = new Set([
  'siggan-secret-key-2026',
  'dev-secret',
  'cambiar_este_secreto',
  'SIGGAN_INTEGRITY_SALT_2026',
]);

const PLACEHOLDER = /^(GENERA_|CAMBIAR|CAMBIA_|TU_|CHANGE|CHANGEME)/i;

// Bajo Jest no existe un .env; un valor fijo y obviamente de prueba mantiene las suites
// deterministas sin abrir la puerta fuera de NODE_ENV=test.
const SECRETO_DE_PRUEBA = 'secreto-solo-para-jest-0123456789abcdef0123456789abcdef';

export interface OpcionesSecreto {
  /** Longitud mínima en caracteres. 32 equivale a 128 bits si es hex. */
  minimo?: number;
}

/** Devuelve el motivo por el que el valor no sirve, o null si es aceptable. */
export function motivoSecretoInvalido(valor: string | undefined, minimo = 32): string | null {
  if (!valor) return 'no está definida';
  if (VALORES_CONOCIDOS.has(valor)) return 'usa un valor que está publicado en el repositorio';
  if (PLACEHOLDER.test(valor)) return 'sigue siendo el texto de ejemplo de .env.example';
  if (valor.length < minimo) return `mide ${valor.length} caracteres y el mínimo es ${minimo}`;
  return null;
}

export function requireSecret(nombre: string, opciones: OpcionesSecreto = {}): string {
  if (process.env.NODE_ENV === 'test') return process.env[nombre] || SECRETO_DE_PRUEBA;

  const valor = process.env[nombre];
  const motivo = motivoSecretoInvalido(valor, opciones.minimo);
  if (motivo) {
    throw new Error(
      `[seguridad] ${nombre} ${motivo}. Genera uno con: openssl rand -hex 32 `
      + `y defínelo en Backend/.env (o en el .env del servidor).`,
    );
  }
  return valor as string;
}
