// Datos de EJEMPLO para la pantalla "Red LoRa". Nada de esto viene de la base ni
// de hardware: la topología está escrita a mano y los valores se generan al azar
// dentro de rangos que un collar y una baliza reales podrían medir. La pantalla
// lo dice en un aviso; no presentarlo como telemetría en vivo.
//
// Modelo de red que se dibuja (2026-10-07): el collar YA NO transmite por su
// cuenta. La baliza (fija) consulta a la vaca (POLL), la vaca responde (DATA) y
// la baliza reenvía por la malla de balizas hasta el gateway, que lo sube al
// servidor. Es el sentido contrario al diseño anterior, donde cada collar emitía.

export type TipoNodo = 'srv' | 'gw' | 'baliza' | 'vaca';

export interface Nodo {
  id: string;
  tipo: TipoNodo;
  nombre: string;
  x: number;
  y: number;
  color: string;
}

export interface Baliza extends Nodo {
  tipo: 'baliza';
  energia: string;
}

export interface Vaca extends Nodo {
  tipo: 'vaca';
  num: number;       // loraNodeId: el "cow_id" de 1 byte del paquete
  arete: string;
  baliza: string;    // id de la baliza que la atiende
  distanciaM: number;
  perdidaCuerpoDb: number; // el cuerpo del animal y la antena apagan señal
}

export const LADO_X = 1000;
export const LADO_Y = 640;

export const SERVIDOR: Nodo = { id: 'srv', tipo: 'srv', nombre: 'Servidor BIMAT', x: 905, y: 70, color: '#334155' };
export const GATEWAY: Nodo = { id: 'gw', tipo: 'gw', nombre: 'Gateway (Raspberry Pi 4 + HAT LoRa)', x: 800, y: 195, color: '#334155' };

const COL = ['#0ea5e9', '#8b5cf6', '#f97316', '#ec4899', '#0d9488', '#65a30d', '#ca8a04'];

export const BALIZAS: Baliza[] = [
  { id: 'B1', tipo: 'baliza', nombre: 'Baliza 1 · Corrales',    x: 680, y: 255, color: COL[0], energia: 'Red 127 V + respaldo' },
  { id: 'B2', tipo: 'baliza', nombre: 'Baliza 2 · Aguaje norte', x: 545, y: 130, color: COL[1], energia: 'Solar 6 V · LiFePO4 6 Ah' },
  { id: 'B3', tipo: 'baliza', nombre: 'Baliza 3 · Potrero centro', x: 540, y: 345, color: COL[2], energia: 'Solar 6 V · LiFePO4 6 Ah' },
  { id: 'B4', tipo: 'baliza', nombre: 'Baliza 4 · Loma',        x: 340, y: 205, color: COL[3], energia: 'Solar 6 V · LiFePO4 6 Ah' },
  { id: 'B5', tipo: 'baliza', nombre: 'Baliza 5 · Arroyo',      x: 195, y: 385, color: COL[4], energia: 'Solar 10 V · LiFePO4 12 Ah' },
  { id: 'B6', tipo: 'baliza', nombre: 'Baliza 6 · Potrero sur', x: 385, y: 520, color: COL[5], energia: 'Solar 6 V · LiFePO4 6 Ah' },
  { id: 'B7', tipo: 'baliza', nombre: 'Baliza 7 · Sombreadero', x: 715, y: 505, color: COL[6], energia: 'Solar 6 V · LiFePO4 6 Ah' },
];

// Enlaces de la malla entre balizas (y la baliza que toca al gateway).
export const ENLACES_MALLA: [string, string][] = [
  ['gw', 'B1'], ['B1', 'B2'], ['B1', 'B3'], ['B1', 'B7'],
  ['B2', 'B4'], ['B3', 'B4'], ['B3', 'B6'], ['B7', 'B6'],
  ['B4', 'B5'], ['B6', 'B5'],
];

// [nombre, baliza, distancia en m, pérdida por cuerpo/antena en dB]
// Las distancias y pérdidas están elegidas para que algunas vacas queden en el
// borde del alcance y otras cerca: eso es lo que varía el RSSI de verdad.
const HATO: [string, string, number, number][] = [
  ['Luna', 'B1', 80, 2], ['Canela', 'B1', 135, 9],
  ['Pinta', 'B2', 95, 4], ['Negra', 'B2', 170, 13],
  ['Estrella', 'B3', 70, 3], ['Manchas', 'B3', 120, 8], ['Lola', 'B3', 185, 15],
  ['Bonita', 'B4', 90, 5], ['Rubia', 'B4', 150, 11],
  ['Mora', 'B5', 85, 4], ['Chata', 'B5', 160, 12],
  ['Paloma', 'B6', 100, 6], ['Güera', 'B6', 140, 10],
  ['Cenizas', 'B7', 75, 3], ['Perla', 'B7', 165, 14],
];

// Ángulos (grados) en que se reparte cada grupo alrededor de su baliza, a mano,
// para que las vacas no queden encima de los enlaces de la malla.
const ANGULOS: Record<string, number[]> = {
  B1: [-80, 25],
  B2: [-125, -35],
  B3: [100, 170, 30],
  B4: [-160, -95],
  B5: [150, 215],
  B6: [60, 160],
  B7: [-25, 35],
};

const PX_POR_M = 0.62; // escala solo de dibujo

export const VACAS: Vaca[] = (() => {
  const idx: Record<string, number> = {};
  return HATO.map(([nombre, bal, d, perdida], i) => {
    const b = BALIZAS.find((x) => x.id === bal)!;
    const k = (idx[bal] = (idx[bal] ?? -1) + 1);
    const ang = ((ANGULOS[bal][k] ?? 0) * Math.PI) / 180;
    const r = d * PX_POR_M + 18;
    return {
      id: `V${String(i + 1).padStart(2, '0')}`,
      tipo: 'vaca' as const,
      nombre,
      num: i + 1,
      arete: `DGO-${20400 + (i + 1) * 37}`,
      baliza: bal,
      distanciaM: d,
      perdidaCuerpoDb: perdida,
      x: b.x + Math.cos(ang) * r,
      y: b.y + Math.sin(ang) * r,
      color: b.color,
    };
  });
})();

export const NODOS: Record<string, Nodo> = Object.fromEntries(
  [SERVIDOR, GATEWAY, ...BALIZAS, ...VACAS].map((n) => [n.id, n]),
);

// ── Rutas por la malla (la más corta en saltos hasta el gateway) ────────────
const VECINOS: Record<string, string[]> = {};
ENLACES_MALLA.forEach(([a, b]) => {
  (VECINOS[a] ??= []).push(b);
  (VECINOS[b] ??= []).push(a);
});

export function rutaAlGateway(desde: string): string[] {
  const previo: Record<string, string | null> = { [desde]: null };
  const cola = [desde];
  while (cola.length) {
    const u = cola.shift()!;
    if (u === 'gw') break;
    for (const v of VECINOS[u] ?? []) {
      if (!(v in previo)) { previo[v] = u; cola.push(v); }
    }
  }
  const ruta: string[] = [];
  for (let n: string | null = 'gw'; n; n = previo[n] ?? null) ruta.unshift(n);
  return ruta; // [desde, ..., 'gw']
}

export const RUTAS: Record<string, string[]> = Object.fromEntries(BALIZAS.map((b) => [b.id, rutaAlGateway(b.id)]));

// ── Radio ───────────────────────────────────────────────────────────────────
export interface Enlace { sf: number; bw: number; canalMHz: number; potenciaDbm: number; }
export const ENLACE_VACA: Enlace = { sf: 9, bw: 125, canalMHz: 915.2, potenciaDbm: 14 };
export const ENLACE_MALLA: Enlace = { sf: 7, bw: 125, canalMHz: 915.8, potenciaDbm: 17 };

// Tiempo en el aire (ms) con la fórmula de Semtech: encabezado explícito, CRC,
// codificación 4/5, preámbulo de 8 símbolos.
export function tiempoAireMs(bytes: number, sf: number, bwKHz: number): number {
  const tsym = (2 ** sf) / (bwKHz * 1000);
  const de = sf >= 11 && bwKHz === 125 ? 1 : 0;
  const cr = 1;
  const num = 8 * bytes - 4 * sf + 28 + 16;
  const simbolos = 8 + Math.max(Math.ceil(num / (4 * (sf - 2 * de))) * (cr + 4), 0);
  return (12.25 + simbolos) * tsym * 1000;
}

// Pérdida en espacio libre ajustada a 915 MHz con exponente de terreno abierto
// con ganado (n = 2.7). El RSSI baja con la distancia, con la pérdida por cuerpo
// y con un poco de azar (desvanecimiento).
export function rssiDbm(distM: number, pot: number, extraDb: number, azar: () => number): number {
  const perdida = 31.5 + 10 * 2.7 * Math.log10(Math.max(distM, 5));
  const desvanecimiento = (azar() + azar() + azar() - 1.5) * 4; // ~ N(0, 2 dB)
  return Math.round(pot + 2 - perdida - extraDb + desvanecimiento);
}

// El SNR que reporta un SX127x se satura cerca de +10 dB con señal buena y cae
// cuando el RSSI se acerca al piso de ruido (~ -117 dBm a BW 125).
export function snrDb(rssi: number, azar: () => number): number {
  const base = Math.max(-15, Math.min(10.5, rssi + 117));
  return Math.round((base + (azar() - 0.5) * 1.2) * 4) / 4;
}

// ── Lecturas ────────────────────────────────────────────────────────────────
export interface Lectura {
  paqueteId: number;
  temp: number;     // °C (en el paquete va ×2: resolución de 0.5 °C)
  bpm: number;      // en el paquete va /2: resolución de 2 BPM
  spo2: number;
  estres: number;
  actividad: number; // 0 reposo · 1 camina · 2 come · 3 corre
  bateria: number;
}

export const ACTIVIDAD = ['reposo', 'caminando', 'comiendo', 'corriendo'];

export function azarSemilla(semilla: number): () => number {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function lecturaInicial(azar: () => number, paqueteId: number): Lectura {
  return {
    paqueteId,
    temp: 38.2 + azar() * 0.9,
    bpm: 56 + azar() * 20,
    spo2: 95 + azar() * 4,
    estres: 8 + azar() * 28,
    actividad: azar() < 0.6 ? 0 : azar() < 0.7 ? 2 : 1,
    bateria: 62 + azar() * 36,
  };
}

// Siguiente lectura de la misma vaca: pequeño paseo aleatorio, no un salto.
export function siguienteLectura(prev: Lectura, azar: () => number): Lectura {
  const ruido = () => azar() + azar() + azar() - 1.5;
  const actividad = azar() < 0.18 ? Math.floor(azar() * 4) : prev.actividad;
  const efecto = [0, 8, 4, 22][actividad];
  return {
    paqueteId: (prev.paqueteId + 1) & 0xffff,
    temp: limitar(prev.temp + ruido() * 0.12 + (actividad === 3 ? 0.08 : 0), 37.9, 39.7),
    bpm: limitar(58 + efecto + ruido() * 6, 46, 110),
    spo2: limitar(prev.spo2 + ruido() * 0.6, 92, 99),
    estres: limitar(prev.estres + ruido() * 5, 3, 85),
    actividad,
    bateria: limitar(prev.bateria - azar() * 0.04, 8, 100),
  };
}

// Lo que realmente viaja: el MeshPacket de 10 bytes que ya entiende el webhook
// del Backend (chirpstack-webhook.controller.ts). Se decodifica desde los bytes
// para que lo que se muestre sea lo que llegaría, con su resolución real.
export function empaquetar(l: Lectura, cowId: number, hop: number): number[] {
  return [
    l.paqueteId & 0xff, (l.paqueteId >> 8) & 0xff,
    cowId, hop,
    Math.round(l.temp * 2),
    Math.round(l.bpm / 2),
    Math.round(l.spo2),
    Math.round(l.estres),
    l.actividad,
    Math.round(l.bateria),
  ];
}

export function decodificar(b: number[]) {
  return {
    paqueteId: b[0] | (b[1] << 8),
    cowId: b[2],
    hop: b[3],
    temp: b[4] / 2,
    bpm: b[5] * 2,
    spo2: b[6],
    estres: b[7],
    actividad: ACTIVIDAD[b[8]] ?? 'reposo',
    bateria: b[9],
  };
}

export const hex = (b: number[]) => b.map((x) => x.toString(16).padStart(2, '0')).join(' ').toUpperCase();
