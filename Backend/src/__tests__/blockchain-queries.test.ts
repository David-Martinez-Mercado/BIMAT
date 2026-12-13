import { conEstadoDeFirma } from '../modules/blockchain/blockchain-queries.service';

describe('conEstadoDeFirma', () => {
  it('convierte el indice BigInt a string (graphql-js no serializa BigInt)', () => {
    const r = conEstadoDeFirma({ indice: 348n, firma: null, hashActual: 'h' });
    expect(r.indice).toBe('348');
    expect(typeof r.indice).toBe('string');
  });

  it('no filtra la firma de 3 KB y solo informa si existe', () => {
    const firmado = conEstadoDeFirma({ indice: 1n, firma: 'A'.repeat(4412), hashActual: 'h' });
    expect(firmado.firmado).toBe(true);
    expect('firma' in firmado).toBe(false);
    expect(conEstadoDeFirma({ indice: 2n, firma: null, hashActual: 'h' }).firmado).toBe(false);
  });

  it('un bloque con indice enorme no pierde precision', () => {
    expect(conEstadoDeFirma({ indice: 9007199254740993n, firma: null }).indice).toBe('9007199254740993');
  });
});
