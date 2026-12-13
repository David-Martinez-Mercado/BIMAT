/**
 * Port de validarEnvSeguridad() (src/index.ts:29-49) — mismo principio (no arrancar en
 * producción con secretos inseguros), adaptado: JWT_SECRET ya no aplica (Better Auth usa
 * BETTER_AUTH_SECRET), BLOCKCHAIN_SALT se mantiene igual.
 */
export function validarEnvSeguridad(): void {
  const advertencias: string[] = [];

  if (!process.env.BLOCKCHAIN_SALT) {
    advertencias.push('BLOCKCHAIN_SALT no configurada — integridad de blockchain comprometida');
  }
  if (!process.env.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_SECRET.includes('cambiar') || process.env.BETTER_AUTH_SECRET.includes('dev')) {
    advertencias.push('BETTER_AUTH_SECRET no configurada o usa un valor de desarrollo — riesgo de suplantación de sesiones');
  }

  if (advertencias.length > 0) {
    if (process.env.NODE_ENV === 'production') {
      console.error('[SIGGAN] VARIABLES DE SEGURIDAD NO CONFIGURADAS. El servidor no puede arrancar en producción:');
      advertencias.forEach((w) => console.error('  -', w));
      process.exit(1);
    } else {
      console.warn('[SIGGAN] ADVERTENCIA DE SEGURIDAD (desarrollo):');
      advertencias.forEach((w) => console.warn('  -', w));
    }
  }
}
