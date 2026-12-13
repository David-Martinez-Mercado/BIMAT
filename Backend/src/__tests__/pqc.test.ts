import crypto from 'node:crypto';
import {
  ALGORITMO_FIRMA, CONTEXTO_CADENA, __reiniciarParaPruebas, firmarBloque, firmarMensaje,
  idDeLlave, mensajeDeBloque, obtenerFirmante, verificarFirmaBloque,
} from '../pqc/chain-signer';
import { BlockchainService } from '../modules/blockchain/blockchain.service';
import {
  GENESIS_HASH, funcionMatematica, generarHash, generarHashFinal, hashDeBloque, serializar,
} from '../blockchain-core';

const HASH = generarHash('un bloque cualquiera');

beforeEach(() => __reiniciarParaPruebas());

describe('chain-signer — firmar y verificar', () => {
  it('una firma recién hecha verifica', () => {
    const f = firmarBloque(7n, HASH);
    expect(f.algoritmoFirma).toBe(ALGORITMO_FIRMA);
    expect(Buffer.from(f.firma, 'base64')).toHaveLength(3309); // ML-DSA-65, FIPS 204
    expect(verificarFirmaBloque({ indice: 7n, hashActual: HASH, ...f }).estado).toBe('VALIDA');
  });

  it('el mismo hash en otra posición no verifica: la firma está atada al índice', () => {
    const f = firmarBloque(7n, HASH);
    expect(verificarFirmaBloque({ indice: 8n, hashActual: HASH, ...f }).estado).toBe('INVALIDA');
  });

  it('un hash alterado no verifica', () => {
    const f = firmarBloque(7n, HASH);
    expect(verificarFirmaBloque({ indice: 7n, hashActual: generarHash('otro'), ...f }).estado).toBe('INVALIDA');
  });

  it('una firma con bytes alterados no verifica', () => {
    const f = firmarBloque(7n, HASH);
    const bytes = Buffer.from(f.firma, 'base64');
    bytes[100] ^= 0x01;
    expect(verificarFirmaBloque({ indice: 7n, hashActual: HASH, ...f, firma: bytes.toString('base64') }).estado).toBe('INVALIDA');
  });

  it('un bloque sin firma se reporta como SIN_FIRMA, no como inválido', () => {
    expect(verificarFirmaBloque({ indice: 1n, hashActual: HASH, firma: null }).estado).toBe('SIN_FIRMA');
  });

  it('una llave que el repositorio no conoce no verifica, aunque la firma sea matemáticamente buena', () => {
    // Un atacante con escritura en la base firma con SU llave: la firma es correcta,
    // pero su pública no está en config/chain-public-keys, así que no cuenta.
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ml-dsa-65');
    const llaveId = idDeLlave(publicKey);
    const f = firmarMensaje(privateKey, llaveId, 3n, HASH);
    const r = verificarFirmaBloque({ indice: 3n, hashActual: HASH, ...f });
    expect(r.estado).toBe('INVALIDA');
    expect(r.detalle).toMatch(/desconocida/);
  });

  it('una llave revocada deja de valer desde el índice indicado, no antes', () => {
    const f9 = firmarBloque(9n, HASH);
    const f10 = firmarBloque(10n, HASH);
    const { llaveId } = obtenerFirmante();
    const politica = { firmasObligatoriasDesde: null, revocadas: new Map([[llaveId, 10n]]) };
    expect(verificarFirmaBloque({ indice: 9n, hashActual: HASH, ...f9 }, politica).estado).toBe('VALIDA');
    expect(verificarFirmaBloque({ indice: 10n, hashActual: HASH, ...f10 }, politica).estado).toBe('INVALIDA');
  });

  it('un algoritmo distinto al esperado se rechaza', () => {
    const f = firmarBloque(1n, HASH);
    expect(verificarFirmaBloque({ indice: 1n, hashActual: HASH, ...f, algoritmoFirma: 'ECDSA' }).estado).toBe('INVALIDA');
  });
});

describe('chain-signer — separación de dominios', () => {
  it('una firma de la cadena NO vale con el contexto de autenticación', () => {
    const { privada, llaveId } = obtenerFirmante();
    const f = firmarMensaje(privada, llaveId, 5n, HASH);
    const publica = crypto.createPublicKey(privada);
    const mensaje = mensajeDeBloque(5n, HASH);
    const firma = Buffer.from(f.firma, 'base64');

    expect(crypto.verify(null, mensaje, { key: publica, context: Buffer.from(CONTEXTO_CADENA) }, firma)).toBe(true);
    expect(crypto.verify(null, mensaje, { key: publica, context: Buffer.from('BIMAT/auth/v1') }, firma)).toBe(false);
    expect(crypto.verify(null, mensaje, { key: publica, context: Buffer.alloc(0) }, firma)).toBe(false);
  });
});

// ── La cadena completa, con firmas ───────────────────────────────────────────

const TS = '2026-12-13T12:00:00.000Z';

interface Bloque {
  id: string; indice: bigint; hashActual: string; hashAnterior: string; tipoRegistro: string;
  referenciaId: string; hashDatos: string; funcionMatem: string; hashFinal: string; timestamp: Date;
  firma: string | null; algoritmoFirma: string | null; llaveId: string | null;
}

function cadenaFirmada(n: number, firmar = true): Bloque[] {
  const bloques: Bloque[] = [];
  let anterior = GENESIS_HASH;
  for (let i = 0; i < n; i++) {
    const ts = new Date(Date.parse(TS) + i * 1000);
    const payload = serializar({ id: `ref-${i}` });
    const hashFinal = generarHashFinal(payload, ts.toISOString());
    const hashActual = hashDeBloque(anterior, 'animal', `ref-${i}`, hashFinal, ts.toISOString());
    const indice = BigInt(i + 1);
    const f = firmar ? firmarBloque(indice, hashActual) : { firma: null, algoritmoFirma: null, llaveId: null };
    bloques.push({
      id: `blk-${i}`, indice, hashActual, hashAnterior: anterior, tipoRegistro: 'animal', referenciaId: `ref-${i}`,
      hashDatos: generarHash(payload), funcionMatem: funcionMatematica(payload), hashFinal, timestamp: ts, ...f,
    });
    anterior = hashActual;
  }
  return bloques;
}

function servicioCon(bloques: Bloque[]) {
  const prisma = {
    blockchainSimulada: { findMany: jest.fn().mockResolvedValue(bloques) },
    logIntegridad: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({}) },
  };
  return new BlockchainService(prisma as never);
}

describe('verificarCadena — firmas ML-DSA', () => {
  it('una cadena firmada de punta a punta es íntegra y cuenta sus firmas', async () => {
    const r = await servicioCon(cadenaFirmada(6)).verificarCadena();
    expect(r.integra).toBe(true);
    expect(r.bloquesFirmados).toBe(6);
    expect(r.bloquesSinFirmaLegado).toBe(0);
  });

  it('reescribir el contenido de un bloque Y recalcular sus hashes igual se descubre: no se puede refirmar', async () => {
    // El ataque que la firma vino a cerrar: con la sal y escritura en la base, el atacante
    // rehace hashDatos, hashFinal y hashActual de forma consistente. Los hashes cuadran;
    // la firma original ya no corresponde al nuevo hashActual.
    const bloques = cadenaFirmada(4);
    const b = bloques[2];
    const payload = serializar({ id: 'FALSIFICADO' });
    b.hashDatos = generarHash(payload);
    b.funcionMatem = funcionMatematica(payload);
    b.hashFinal = generarHashFinal(payload, b.timestamp.toISOString());
    b.hashActual = hashDeBloque(b.hashAnterior, b.tipoRegistro, b.referenciaId, b.hashFinal, b.timestamp.toISOString());
    bloques[3].hashAnterior = b.hashActual;
    bloques[3].hashActual = hashDeBloque(b.hashActual, 'animal', 'ref-3', bloques[3].hashFinal, bloques[3].timestamp.toISOString());

    const r = await servicioCon(bloques).verificarCadena();
    expect(r.integra).toBe(false);
    const motivos = r.bloquesCorruptos.flatMap((c) => c.motivos);
    expect(motivos).toContain('FIRMA_INVALIDA');
    // Ningún hash está roto: lo único que delata el ataque es la firma.
    expect(motivos).not.toContain('HASH_ALTERADO');
    expect(motivos).not.toContain('HASH_FINAL_ALTERADO');
  });

  it('quitar la firma de un bloque posterior al primero firmado es FIRMA_AUSENTE', async () => {
    const bloques = cadenaFirmada(5);
    bloques[3].firma = null;
    bloques[3].algoritmoFirma = null;
    bloques[3].llaveId = null;
    const r = await servicioCon(bloques).verificarCadena();
    expect(r.integra).toBe(false);
    expect(r.bloquesCorruptos[0].motivos).toContain('FIRMA_AUSENTE');
  });

  it('los bloques anteriores al primer firmado son legado informativo, no corrupción', async () => {
    const legado = cadenaFirmada(3, false);
    const resto = cadenaFirmada(6).slice(3).map((b, i) => ({ ...b, indice: BigInt(4 + i) }));
    // Reconstruye el enlace y la firma de los nuevos sobre la cola del legado.
    let anterior = legado[legado.length - 1].hashActual;
    const nuevos = resto.map((b) => {
      const ts = b.timestamp.toISOString();
      const hashActual = hashDeBloque(anterior, b.tipoRegistro, b.referenciaId, b.hashFinal, ts);
      const f = firmarBloque(b.indice, hashActual);
      const nuevo = { ...b, hashAnterior: anterior, hashActual, ...f };
      anterior = hashActual;
      return nuevo;
    });
    const r = await servicioCon([...legado, ...nuevos]).verificarCadena();
    expect(r.integra).toBe(true);
    expect(r.bloquesSinFirmaLegado).toBe(3);
    expect(r.bloquesFirmados).toBe(3);
  });

  it('una cadena sin ninguna firma sigue siendo válida (aún no se estrenó la firma)', async () => {
    const r = await servicioCon(cadenaFirmada(4, false)).verificarCadena();
    expect(r.integra).toBe(true);
    expect(r.bloquesFirmados).toBe(0);
    expect(r.bloquesSinFirmaLegado).toBe(4);
  });
});
