import type { Response as ExpressResponse } from 'express';

/**
 * auth.api.<endpoint>({ asResponse: true }) devuelve un Fetch Response crudo con el/los
 * header(s) Set-Cookie de la sesión. GraphQL/Apollo no expone esto automáticamente — hay
 * que copiarlo a mano sobre el Response real de Express (vía el contexto de Apollo).
 * Este es el punto más delicado de toda la Fase 1: si esto falla, el login "funciona"
 * (Better Auth crea la sesión en BD) pero el navegador nunca recibe la cookie.
 */
export function forwardSetCookie(betterAuthResponse: Response, res: ExpressResponse): void {
  const cookies = betterAuthResponse.headers.getSetCookie?.() ?? [];
  for (const cookie of cookies) {
    res.append('Set-Cookie', cookie);
  }
}
