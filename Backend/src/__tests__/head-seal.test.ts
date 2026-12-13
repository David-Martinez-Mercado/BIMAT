import crypto from 'node:crypto';
import { ALGORITMO_SELLO, compararConCadena, sellarCabeza, verificarFirmaDeSello } from '../pqc/head-seal';
import { CONTEXTO_CADENA } from '../pqc/chain-signer';

const par = () => crypto.generateKeyPairSync('slh-dsa-sha2-128s');
const cabeza = { indice: 348n, hashActual: 'ab'.repeat(32), totalBloques: 348 };

describe('sello de la cabeza (SLH-DSA-SHA2-128s)', () => {
  it('sella y verifica; la firma pesa 7,856 bytes', () => {
    const { privateKey, publicKey } = par();
    const s = sellarCabeza(privateKey, cabeza, new Date('2026-12-13T14:00:00Z'));
    expect(s.algoritmo).toBe(ALGORITMO_SELLO);
    expect(Buffer.from(s.firma, 'base64')).toHaveLength(7856);
    expect(verificarFirmaDeSello(s, publicKey)).toBe(true);
  });

  it('rechaza un sello alterado (indice, hash, total o fecha)', () => {
    const { privateKey, publicKey } = par();
    const s = sellarCabeza(privateKey, cabeza);
    for (const cambio of [{ indice: '347' }, { hashActual: 'cd'.repeat(32) }, { totalBloques: 300 }, { fecha: '2020-01-01T00:00:00.000Z' }]) {
      expect(verificarFirmaDeSello({ ...s, ...cambio }, publicKey)).toBe(false);
    }
  });

  it('rechaza la firma de otra llave', () => {
    const a = par(); const b = par();
    const s = sellarCabeza(a.privateKey, cabeza);
    expect(verificarFirmaDeSello(s, b.publicKey)).toBe(false);
  });

  it('un atacante con la llave de la CADENA (ML-DSA) no puede fabricar un sello', () => {
    const { publicKey } = par();
    const s = sellarCabeza(par().privateKey, cabeza);
    const cadena = crypto.generateKeyPairSync('ml-dsa-65');
    const mensaje = Buffer.from(`BIMAT-SEAL-v1|${s.indice}|${s.hashActual}|${s.totalBloques}|${s.fecha}`);
    const falsa = crypto.sign(null, mensaje, { key: cadena.privateKey, context: Buffer.from(CONTEXTO_CADENA) } as crypto.SignKeyObjectInput);
    expect(verificarFirmaDeSello({ ...s, firma: falsa.toString('base64') }, publicKey)).toBe(false);
  });

  it('distingue cola borrada, historial reescrito y cadena intacta', () => {
    const s = sellarCabeza(par().privateKey, cabeza);
    expect(compararConCadena(s, { hashActual: cabeza.hashActual })).toBe('COINCIDE');
    expect(compararConCadena(s, null)).toBe('TRUNCADA');
    expect(compararConCadena(s, { hashActual: 'ff'.repeat(32) })).toBe('REESCRITA');
  });
});
