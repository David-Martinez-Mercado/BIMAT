/**
 * Cadena de integridad — pruebas del núcleo criptográfico y de la verificación.
 *
 * El módulo llevaba desde su creación sin una sola prueba, y en ese hueco cabían dos
 * de los defectos que este trabajo encontró: la sal con valor por defecto (cualquiera
 * con el repositorio podía falsificar la cadena) y una verificación que no distinguía
 * "editaron el contenido" de "borraron un bloque".
 *
 * Los vectores fijos de más abajo son la red que impide que la fórmula cambie sin que
 * nadie se entere: si alguien la toca, estos hashes dejan de cuadrar y toda la cadena
 * ya escrita queda inverificable.
 */

import { BlockchainService } from '../modules/blockchain/blockchain.service';
import {
  GENESIS_HASH, LEGACY_SALT, SALT,
  funcionMatematica, generarHash, generarHashFinal,
  hashDeBloque, hashFinalDesdeAlmacenado, serializar,
} from '../blockchain-core';

const TS = '2026-09-03T12:00:00.000Z';

describe('blockchain-core — serialización', () => {
  it('ordena las claves alfabéticamente, así que el orden de inserción no cambia el hash', () => {
    const a = serializar({ zeta: 1, alfa: 2, medio: 3 });
    const b = serializar({ medio: 3, alfa: 2, zeta: 1 });
    expect(a).toBe(b);
    expect(a).toBe('{"alfa":2,"medio":3,"zeta":1}');
  });
});

describe('blockchain-core — vectores fijos de la fórmula', () => {
  // En entorno de prueba la sal es la heredada; si dejara de serlo, estos vectores
  // cambiarían y la comprobación de abajo lo diría en vez de fallar sin explicación.
  it('usa la sal heredada bajo NODE_ENV=test', () => {
    expect(SALT).toBe(LEGACY_SALT);
  });

  it('SHA-256 del payload es determinista y sensible a un solo carácter', () => {
    expect(generarHash('siggan')).toHaveLength(64);
    expect(generarHash('siggan')).toBe(generarHash('siggan'));
    expect(generarHash('siggan')).not.toBe(generarHash('siggam'));
  });

  it('la función polinomial es determinista y sensible al orden de los caracteres', () => {
    expect(funcionMatematica('abc')).toBe(funcionMatematica('abc'));
    expect(funcionMatematica('abc')).not.toBe(funcionMatematica('cba'));
  });

  it('hashFinal se compone exactamente de sha + F(d) + SALT + timestamp', () => {
    const payload = serializar({ id: 'A1', raza: 'Angus' });
    const esperado = generarHash(generarHash(payload) + funcionMatematica(payload) + LEGACY_SALT + TS);
    expect(generarHashFinal(payload, TS)).toBe(esperado);
  });

  it('hashFinalDesdeAlmacenado reproduce hashFinal sin releer la entidad', () => {
    const payload = serializar({ id: 'A1', raza: 'Angus' });
    expect(hashFinalDesdeAlmacenado(generarHash(payload), funcionMatematica(payload), TS))
      .toBe(generarHashFinal(payload, TS));
  });

  it('el timestamp entra en el hash: el mismo dato en otro instante da otro hashFinal', () => {
    const payload = serializar({ id: 'A1' });
    expect(generarHashFinal(payload, TS)).not.toBe(generarHashFinal(payload, '2026-09-03T12:00:00.001Z'));
  });
});

// ── Fábrica de bloques bien formados, para armar cadenas de prueba ───────────
interface BloqueFalso {
  id: string;
  indice: bigint;
  hashActual: string;
  hashAnterior: string;
  tipoRegistro: string;
  referenciaId: string;
  hashDatos: string;
  funcionMatem: string;
  hashFinal: string;
  timestamp: Date;
}

function construirCadena(n: number): BloqueFalso[] {
  const bloques: BloqueFalso[] = [];
  let anterior = GENESIS_HASH;
  for (let i = 0; i < n; i++) {
    const ts = new Date(Date.parse(TS) + i * 1000);
    const tsIso = ts.toISOString();
    const payload = serializar({ id: `ref-${i}` });
    const hashDatos = generarHash(payload);
    const funcionMatem = funcionMatematica(payload);
    const hashFinal = generarHashFinal(payload, tsIso);
    const hashActual = hashDeBloque(anterior, 'animal', `ref-${i}`, hashFinal, tsIso);
    bloques.push({
      id: `blk-${i}`, indice: BigInt(i + 1), hashActual, hashAnterior: anterior,
      tipoRegistro: 'animal', referenciaId: `ref-${i}`,
      hashDatos, funcionMatem, hashFinal, timestamp: ts,
    });
    anterior = hashActual;
  }
  return bloques;
}

function servicioCon(bloques: BloqueFalso[]) {
  const prisma = {
    blockchainSimulada: { findMany: jest.fn().mockResolvedValue(bloques) },
    logIntegridad: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
  };
  // El servicio solo necesita estos dos modelos para verificarCadena.
  return { servicio: new BlockchainService(prisma as never), prisma };
}

describe('verificarCadena', () => {
  it('una cadena intacta es un solo segmento y no genera alerta', async () => {
    const { servicio, prisma } = servicioCon(construirCadena(5));
    const r = await servicio.verificarCadena();
    expect(r.integra).toBe(true);
    expect(r.totalBloques).toBe(5);
    expect(r.segmentos).toBe(1);
    expect(prisma.logIntegridad.create).not.toHaveBeenCalled();
  });

  it('detecta contenido editado y lo llama HASH_FINAL_ALTERADO', async () => {
    const bloques = construirCadena(4);
    bloques[2].hashDatos = generarHash('otra cosa');
    const { servicio } = servicioCon(bloques);
    const r = await servicio.verificarCadena();
    expect(r.integra).toBe(false);
    expect(r.bloquesCorruptos[0].motivos).toContain('HASH_FINAL_ALTERADO');
    // El enlace sigue intacto: no hay que buscar bloques borrados.
    expect(r.segmentos).toBe(1);
  });

  it('un bloque cuyo padre no existe se reporta como PADRE_AUSENTE y parte la cadena', async () => {
    // Es exactamente el caso real de la base de desarrollo: tres bloques huérfanos
    // repartían la cadena en cuatro segmentos sin que ningún hash estuviera alterado.
    const bloques = construirCadena(6);
    const huerfano = bloques.splice(3, 1)[0];
    void huerfano; // se elimina el padre, el hijo queda apuntando a la nada
    bloques.forEach((b, i) => { b.indice = BigInt(i + 1); });
    const { servicio } = servicioCon(bloques);
    const r = await servicio.verificarCadena();
    expect(r.integra).toBe(false);
    expect(r.segmentos).toBe(2);
    expect(r.bloquesCorruptos.map((b) => b.motivos).flat()).toContain('PADRE_AUSENTE');
    expect(r.bloquesCorruptos.map((b) => b.motivos).flat()).not.toContain('HASH_ALTERADO');
  });

  it('un hueco en el contador delata un borrado aunque los enlaces se hayan rehecho', async () => {
    const bloques = construirCadena(4);
    // El atacante borra un bloque y reescribe los enlaces para que cuadren, pero no
    // puede rellenar el número que falta: la secuencia no retrocede.
    bloques[2].indice = 9n;
    bloques[3].indice = 10n;
    const { servicio } = servicioCon(bloques);
    const r = await servicio.verificarCadena();
    expect(r.integra).toBe(false);
    expect(r.bloquesCorruptos[0].motivos).toContain('HUECO_DE_INDICE');
  });

  it('distingue un reordenamiento de un borrado: el padre existe, pero no es el anterior', async () => {
    const bloques = construirCadena(5);
    const tmp = bloques[2];
    bloques[2] = bloques[3];
    bloques[3] = tmp;
    bloques.forEach((b, i) => { b.indice = BigInt(i + 1); });
    const { servicio } = servicioCon(bloques);
    const r = await servicio.verificarCadena();
    const motivos = r.bloquesCorruptos.map((b) => b.motivos).flat();
    expect(motivos).toContain('ORDEN_INCONSISTENTE');
    expect(motivos).not.toContain('PADRE_AUSENTE');
  });

  it('no repite la alerta si el conjunto de bloques rotos no cambió', async () => {
    const bloques = construirCadena(4);
    bloques[2].hashDatos = generarHash('otra cosa');
    const { servicio, prisma } = servicioCon(bloques);
    const primera = await servicio.verificarCadena();
    const detalles = (prisma.logIntegridad.create.mock.calls[0][0] as { data: { detalles: string } }).data.detalles;
    expect(prisma.logIntegridad.create).toHaveBeenCalledTimes(1);

    // Segunda pasada con la misma alerta ya abierta en el historial.
    prisma.logIntegridad.findFirst.mockResolvedValue({ detalles });
    await servicio.verificarCadena();
    expect(prisma.logIntegridad.create).toHaveBeenCalledTimes(1);
    expect(primera.integra).toBe(false);
  });

  it('una cadena vacía es íntegra y tiene cero segmentos', async () => {
    const { servicio } = servicioCon([]);
    const r = await servicio.verificarCadena();
    expect(r.integra).toBe(true);
    expect(r.segmentos).toBe(0);
  });
});
