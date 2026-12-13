import crypto from 'node:crypto';
import {
  CONTEXTO_AUTH, TokenInvalidoError, __reiniciarAuthParaPruebas, emitirTokenDispositivo,
  obtenerFirmanteAuth, verificarTokenDispositivo,
} from '../pqc/device-token';
import { CONTEXTO_CADENA, __reiniciarParaPruebas, firmarBloque, obtenerFirmante } from '../pqc/chain-signer';

beforeEach(() => { __reiniciarAuthParaPruebas(); __reiniciarParaPruebas(); });

const AHORA = Date.parse('2026-12-13T12:00:00Z');
const emitir = (vigencia = 3600) => emitirTokenDispositivo('user-1', 'MVZ', vigencia, AHORA);

describe('token de dispositivo ML-DSA-65', () => {
  it('un token recién emitido verifica y trae su carga', () => {
    const carga = verificarTokenDispositivo(emitir(), AHORA + 1000);
    expect(carga).toMatchObject({ sub: 'user-1', rol: 'MVZ' });
  });

  it('pesa ~4.5 KB (la firma son 3,309 bytes): cabe en una cabecera Authorization', () => {
    const t = emitir();
    expect(t.length).toBeGreaterThan(4300);
    expect(t.length).toBeLessThan(5000);
  });

  it('un token vencido se rechaza', () => {
    expect(() => verificarTokenDispositivo(emitir(60), AHORA + 61_000)).toThrow(/vencido/);
  });

  it('alterar la carga (subir el rol) invalida la firma', () => {
    const [h, , f] = emitir().split('.');
    const carga = Buffer.from(JSON.stringify({ sub: 'user-1', rol: 'ADMIN', iat: 0, exp: 9_999_999_999 })).toString('base64url');
    expect(() => verificarTokenDispositivo(`${h}.${carga}.${f}`, AHORA)).toThrow(/firma inválida/);
  });

  it('un token con alg "none" o sin firma se rechaza', () => {
    const cab = Buffer.from(JSON.stringify({ alg: 'none', typ: 'BIMAT-DEVICE', kid: 'x' })).toString('base64url');
    const carga = Buffer.from(JSON.stringify({ sub: 'a', rol: 'ADMIN', iat: 0, exp: 9_999_999_999 })).toString('base64url');
    expect(() => verificarTokenDispositivo(`${cab}.${carga}.`, AHORA)).toThrow(TokenInvalidoError);
    expect(() => verificarTokenDispositivo(`${cab}.${carga}.AAAA`, AHORA)).toThrow(/cabecera no soportada/);
  });

  it('un kid que no está en config/auth-public-keys se rechaza', () => {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ml-dsa-65');
    const kid = crypto.createHash('sha256').update(publicKey.export({ format: 'der', type: 'spki' })).digest('hex');
    const h = Buffer.from(JSON.stringify({ alg: 'ML-DSA-65', typ: 'BIMAT-DEVICE', kid })).toString('base64url');
    const p = Buffer.from(JSON.stringify({ sub: 'a', rol: 'ADMIN', iat: 0, exp: 9_999_999_999 })).toString('base64url');
    const f = crypto.sign(null, Buffer.from(`${h}.${p}`), { key: privateKey, context: Buffer.from(CONTEXTO_AUTH) }).toString('base64url');
    expect(() => verificarTokenDispositivo(`${h}.${p}.${f}`, AHORA)).toThrow(/llave desconocida/);
  });

  it('basura y tokens gigantes se rechazan sin reventar', () => {
    expect(() => verificarTokenDispositivo('', AHORA)).toThrow(TokenInvalidoError);
    expect(() => verificarTokenDispositivo('a.b', AHORA)).toThrow(/formato/);
    expect(() => verificarTokenDispositivo('x'.repeat(9000), AHORA)).toThrow(/demasiado grande/);
  });
});

describe('separación entre la llave de autenticación y la de la cadena', () => {
  it('son llaves distintas', () => {
    expect(obtenerFirmanteAuth().llaveId).not.toBe(obtenerFirmante().llaveId);
  });

  it('la firma de un bloque no sirve como firma de token', () => {
    // Un atacante que obtuviera una firma de bloque no puede convertirla en un token:
    // otro contexto, otra llave y otro formato de mensaje.
    const f = firmarBloque(1n, 'a'.repeat(64));
    const h = Buffer.from(JSON.stringify({ alg: 'ML-DSA-65', typ: 'BIMAT-DEVICE', kid: obtenerFirmanteAuth().llaveId })).toString('base64url');
    const p = Buffer.from(JSON.stringify({ sub: 'a', rol: 'ADMIN', iat: 0, exp: 9_999_999_999 })).toString('base64url');
    const falso = `${h}.${p}.${Buffer.from(f.firma, 'base64').toString('base64url')}`;
    expect(() => verificarTokenDispositivo(falso, AHORA)).toThrow(/firma inválida/);
  });

  it('los contextos de dominio son distintos', () => {
    expect(CONTEXTO_AUTH).not.toBe(CONTEXTO_CADENA);
  });
});
