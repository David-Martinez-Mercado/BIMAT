import { motivoSecretoInvalido } from './secrets';

/**
 * Valida al arrancar los secretos que sostienen la seguridad del sistema. En producción
 * un secreto ausente o publicado detiene el proceso; en desarrollo se avisa (las
 * lecturas de `requireSecret` igualmente se niegan a funcionar sin ellos).
 *
 *  - JWT_SECRET: firma los tokens de dispositivo IoT y del Express heredado.
 *  - BETTER_AUTH_SECRET: firma las cookies de sesión de la web.
 *  - BLOCKCHAIN_SALT: sal de la cadena de integridad. El valor heredado
 *    (SIGGAN_INTEGRITY_SALT_2026) está en el historial de git: no vale.
 */
export function validarEnvSeguridad(): void {
  const advertencias: string[] = [];

  for (const nombre of ['JWT_SECRET', 'BETTER_AUTH_SECRET', 'BLOCKCHAIN_SALT']) {
    const motivo = motivoSecretoInvalido(process.env[nombre]);
    if (motivo) advertencias.push(`${nombre} ${motivo}`);
  }

  if (advertencias.length > 0) {
    if (process.env.NODE_ENV === 'production') {
      console.error('[BIMAT] VARIABLES DE SEGURIDAD NO CONFIGURADAS. El servidor no puede arrancar en producción:');
      advertencias.forEach((w) => console.error('  -', w));
      process.exit(1);
    } else {
      console.warn('[BIMAT] ADVERTENCIA DE SEGURIDAD (desarrollo):');
      advertencias.forEach((w) => console.warn('  -', w));
    }
  }
}
