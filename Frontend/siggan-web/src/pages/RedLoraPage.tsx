import React, { useEffect, useReducer, useRef, useState } from 'react';
import { RadioTower, Router, Server, Info } from 'lucide-react';
import Badge from '../components/ui/Badge';
import Card from '../components/ui/Card';
import { cn } from '../utils/cn';
import {
  ACTIVIDAD, BALIZAS, ENLACES_MALLA, ENLACE_MALLA, ENLACE_VACA, GATEWAY, LADO_X, LADO_Y, NODOS,
  RUTAS, SERVIDOR, VACAS, azarSemilla, decodificar, empaquetar, hex, lecturaInicial, rssiDbm,
  siguienteLectura, snrDb, tiempoAireMs,
} from './redLoraDatos';
import type { Lectura, Nodo, Vaca } from './redLoraDatos';

// ───────────────────────────── Tipos de paquete ─────────────────────────────
type Tipo = 'POLL' | 'DATA' | 'RELAY' | 'UPLINK';

const ESTILO: Record<Tipo, { color: string; titulo: string; descr: string }> = {
  POLL: { color: '#2563eb', titulo: 'POLL', descr: 'La baliza consulta a la vaca' },
  DATA: { color: '#16a34a', titulo: 'DATA', descr: 'La vaca responde con su lectura' },
  RELAY: { color: '#d97706', titulo: 'RELAY', descr: 'La baliza reenvía por la malla' },
  UPLINK: { color: '#7c3aed', titulo: 'UPLINK', descr: 'El gateway lo sube al servidor' },
};

const DURACION: Record<Tipo, number> = { POLL: 650, DATA: 850, RELAY: 560, UPLINK: 700 };
const CADA_MS = 1100; // cada cuánto (tiempo simulado) una baliza consulta a una vaca nueva
// Orden de consulta: alterna balizas para que se vean varias a la vez.
const ORDEN = [0, 3, 7, 9, 11, 13, 2, 5, 8, 10, 12, 14, 1, 4, 6];

interface Segmento { de: string; a: string; tipo: Tipo }
interface Vuelo {
  id: number; vaca: Vaca; segs: Segmento[]; i: number; t: number;
  lectura: Lectura; rssiVaca: number; snrVaca: number; hop: number;
}
interface Evento {
  n: number; t: number; tipo: Tipo; de: string; a: string; vaca: string; resumen: string;
  capas: { nombre: string; filas: [string, string][] }[]; hex?: string;
}
interface Vista { rssi: number; snr: number; t: number; dec: ReturnType<typeof decodificar> }
interface Sim {
  t: number; acc: number; sig: number; id: number; n: number;
  vuelos: Vuelo[]; eventos: Evento[];
  lecturas: Record<string, Lectura>; vistas: Record<string, Vista>;
  cont: { polls: number; datas: number; relays: number; uplinks: number };
  porBaliza: Record<string, { polls: number; relays: number }>;
  azar: () => number;
}

function nuevaSim(): Sim {
  const azar = azarSemilla(20261007);
  const lecturas: Record<string, Lectura> = {};
  VACAS.forEach((v, i) => { lecturas[v.id] = lecturaInicial(azar, 100 + i * 31); });
  const porBaliza: Sim['porBaliza'] = {};
  BALIZAS.forEach((b) => { porBaliza[b.id] = { polls: 0, relays: 0 }; });
  return { t: 0, acc: CADA_MS, sig: 0, id: 0, n: 0, vuelos: [], eventos: [], lecturas, vistas: {}, cont: { polls: 0, datas: 0, relays: 0, uplinks: 0 }, porBaliza, azar };
}

const fmtT = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}.${String(Math.floor(ms % 1000)).padStart(3, '0')}`;
};
const distM = (a: Nodo, b: Nodo) => Math.hypot(a.x - b.x, a.y - b.y) / 0.62;
const nombreCorto = (id: string) => (id === 'gw' ? 'Gateway' : id === 'srv' ? 'Servidor' : NODOS[id]?.tipo === 'vaca' ? NODOS[id].nombre : id);

// ───────────────────────────── Motor de simulación ──────────────────────────
function crearVuelo(sim: Sim) {
  const vaca = VACAS[ORDEN[sim.sig++ % ORDEN.length]];
  const lectura = siguienteLectura(sim.lecturas[vaca.id], sim.azar);
  sim.lecturas[vaca.id] = lectura;
  const ruta = RUTAS[vaca.baliza];
  const segs: Segmento[] = [
    { de: vaca.baliza, a: vaca.id, tipo: 'POLL' },
    { de: vaca.id, a: vaca.baliza, tipo: 'DATA' },
    ...ruta.slice(0, -1).map((de, k) => ({ de, a: ruta[k + 1], tipo: 'RELAY' as Tipo })),
    { de: 'gw', a: 'srv', tipo: 'UPLINK' },
  ];
  sim.vuelos.push({ id: ++sim.id, vaca, segs, i: 0, t: 0, lectura, rssiVaca: 0, snrVaca: 0, hop: 0 });
}

function llegada(sim: Sim, v: Vuelo) {
  const s = v.segs[v.i];
  const az = sim.azar;
  const ev: Evento = { n: ++sim.n, t: sim.t, tipo: s.tipo, de: s.de, a: s.a, vaca: v.vaca.id, resumen: '', capas: [] };

  if (s.tipo === 'POLL') {
    const bytes = 6;
    const toa = tiempoAireMs(bytes, ENLACE_VACA.sf, ENLACE_VACA.bw);
    sim.cont.polls++; sim.porBaliza[s.de].polls++;
    ev.resumen = `${s.de} consulta a ${v.vaca.nombre} (#${v.vaca.num}) · ${bytes} B · ${Math.round(toa)} ms en el aire`;
    ev.capas = [
      { nombre: 'Radio LoRa', filas: [['Canal', `${ENLACE_VACA.canalMHz} MHz`], ['SF / BW', `SF${ENLACE_VACA.sf} / ${ENLACE_VACA.bw} kHz`], ['Tamaño', `${bytes} B`], ['Tiempo en el aire', `${toa.toFixed(0)} ms`]] },
      { nombre: 'Malla', filas: [['Origen', s.de], ['Destino', `${v.vaca.id} (cow_id ${v.vaca.num})`], ['Tipo', 'POLL — "dime tu lectura"']] },
    ];
  } else if (s.tipo === 'DATA') {
    v.rssiVaca = rssiDbm(v.vaca.distanciaM, ENLACE_VACA.potenciaDbm, v.vaca.perdidaCuerpoDb, az);
    v.snrVaca = snrDb(v.rssiVaca, az);
    const pl = empaquetar(v.lectura, v.vaca.num, 0);
    const dec = decodificar(pl);
    const bytes = pl.length + 4;
    const toa = tiempoAireMs(bytes, ENLACE_VACA.sf, ENLACE_VACA.bw);
    sim.cont.datas++;
    sim.vistas[v.vaca.id] = { rssi: v.rssiVaca, snr: v.snrVaca, t: sim.t, dec };
    ev.resumen = `${v.vaca.nombre} → ${s.a} · RSSI ${v.rssiVaca} dBm · SNR ${v.snrVaca.toFixed(1)} dB · ${dec.temp.toFixed(1)} °C · ${dec.bpm} bpm`;
    ev.hex = hex(pl);
    ev.capas = [
      { nombre: 'Radio LoRa', filas: [['Canal', `${ENLACE_VACA.canalMHz} MHz`], ['SF / BW', `SF${ENLACE_VACA.sf} / ${ENLACE_VACA.bw} kHz`], ['RSSI medido en ' + s.a, `${v.rssiVaca} dBm`], ['SNR', `${v.snrVaca.toFixed(1)} dB`], ['Distancia', `${v.vaca.distanciaM} m`], ['Pérdida por cuerpo/antena', `${v.vaca.perdidaCuerpoDb} dB`], ['Tamaño', `${bytes} B (10 B de datos + 4 B de encabezado)`], ['Tiempo en el aire', `${toa.toFixed(0)} ms`]] },
      { nombre: 'Malla', filas: [['Origen', `${v.vaca.id} (cow_id ${v.vaca.num})`], ['Destino', s.a], ['packet_id', String(dec.paqueteId)], ['hop_count', String(dec.hop)]] },
      { nombre: 'Aplicación (lo que decodifica el Backend)', filas: [['Temperatura', `${dec.temp.toFixed(1)} °C  (el byte guarda °C × 2)`], ['Ritmo cardíaco', `${dec.bpm} bpm  (el byte guarda bpm ÷ 2)`], ['SpO₂', `${dec.spo2} %`], ['Estrés', `${dec.estres} / 100`], ['Actividad', dec.actividad], ['Batería del collar', `${dec.bateria} %`]] },
    ];
  } else if (s.tipo === 'RELAY') {
    v.hop += 1;
    const pl = empaquetar(v.lectura, v.vaca.num, v.hop);
    const bytes = pl.length + 4 + 2 * v.hop;
    const d = distM(NODOS[s.de], NODOS[s.a]);
    const rssi = rssiDbm(d, ENLACE_MALLA.potenciaDbm, az() * 4, az);
    const snr = snrDb(rssi, az);
    const toa = tiempoAireMs(bytes, ENLACE_MALLA.sf, ENLACE_MALLA.bw);
    sim.cont.relays++; sim.porBaliza[s.de].relays++;
    ev.resumen = `${s.de} reenvía a ${s.a === 'gw' ? 'Gateway' : s.a} · salto ${v.hop}/${RUTAS[v.vaca.baliza].length - 1} · RSSI ${rssi} dBm · ${bytes} B`;
    ev.hex = hex(pl);
    ev.capas = [
      { nombre: 'Radio LoRa', filas: [['Canal', `${ENLACE_MALLA.canalMHz} MHz`], ['SF / BW', `SF${ENLACE_MALLA.sf} / ${ENLACE_MALLA.bw} kHz`], ['RSSI medido en ' + (s.a === 'gw' ? 'el gateway' : s.a), `${rssi} dBm`], ['SNR', `${snr.toFixed(1)} dB`], ['Distancia del enlace', `${Math.round(d)} m`], ['Tamaño', `${bytes} B (crece 2 B por salto: ID de baliza + RSSI)`], ['Tiempo en el aire', `${toa.toFixed(0)} ms`]] },
      { nombre: 'Malla', filas: [['Origen del salto', s.de], ['Destino del salto', s.a === 'gw' ? 'gateway' : s.a], ['Origen del dato', `${v.vaca.id} vía ${v.vaca.baliza}`], ['hop_count', `${v.hop}`], ['Ruta', RUTAS[v.vaca.baliza].map((x) => (x === 'gw' ? 'GW' : x)).join(' → ')]] },
    ];
  } else {
    sim.cont.uplinks++;
    ev.resumen = `Gateway → Servidor · POST /api/iot/chirpstack-uplink · 200 OK · lectura de ${v.vaca.nombre} guardada`;
    ev.capas = [
      { nombre: 'Red (Ethernet / Wi‑Fi)', filas: [['Método', 'POST'], ['Ruta', '/api/iot/chirpstack-uplink'], ['Autorización', 'Bearer ••••••••'], ['Respuesta', '200 OK']] },
      { nombre: 'Aplicación', filas: [['loraNodeId', String(v.vaca.num)], ['Animal', `${v.vaca.nombre} · ${v.vaca.arete}`], ['Destino', 'tabla lecturas_iot → alertas del agente 05']] },
    ];
  }

  sim.eventos.unshift(ev);
  if (sim.eventos.length > 60) sim.eventos.length = 60;
  v.i += 1;
  v.t = 0;
}

function avanzar(sim: Sim, dt: number) {
  sim.t += dt;
  sim.acc += dt;
  while (sim.acc >= CADA_MS) { sim.acc -= CADA_MS; crearVuelo(sim); }
  for (const v of sim.vuelos) {
    if (v.i >= v.segs.length) continue;
    v.t += dt / DURACION[v.segs[v.i].tipo];
    while (v.i < v.segs.length && v.t >= 1) llegada(sim, v);
  }
  sim.vuelos = sim.vuelos.filter((v) => v.i < v.segs.length);
}

// ───────────────────────────── Dibujo ───────────────────────────────────────
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);
const halo = { paintOrder: 'stroke' as const, stroke: '#ffffff', strokeWidth: 3.5, strokeLinejoin: 'round' as const };


// Cara de vaca dibujada a mano (no emoji): el emoji sale monocromo y pequeño en
// las fuentes que no traen color, y aquí la vaca es lo que hay que reconocer.
function CaraVaca({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x},${y + 1.5}) scale(0.95)`} style={{ pointerEvents: 'none' }}>
      <path d="M-6.5 -8 Q-12 -12.5 -9.5 -15.5 M6.5 -8 Q12 -12.5 9.5 -15.5" fill="none" stroke="#475569" strokeWidth={1.8} strokeLinecap="round" />
      <ellipse cx={-11} cy={-4} rx={4.2} ry={2.3} transform="rotate(-25 -11 -4)" fill="#475569" />
      <ellipse cx={11} cy={-4} rx={4.2} ry={2.3} transform="rotate(25 11 -4)" fill="#475569" />
      <ellipse cx={0} cy={-1} rx={8.6} ry={9.6} fill="#fff" stroke="#475569" strokeWidth={1.6} />
      <ellipse cx={-4.2} cy={-6.2} rx={3.4} ry={2.7} fill="#334155" />
      <circle cx={-3.3} cy={-2.6} r={1.2} fill="#0f172a" />
      <circle cx={3.3} cy={-2.6} r={1.2} fill="#0f172a" />
      <ellipse cx={0} cy={5} rx={5.6} ry={3.8} fill="#fbcfe8" stroke="#475569" strokeWidth={1} />
      <circle cx={-1.9} cy={5} r={0.85} fill="#475569" />
      <circle cx={1.9} cy={5} r={0.85} fill="#475569" />
    </g>
  );
}

function Dispositivo({ n, activo, atenuado, onSel, onHover }: { n: Nodo; activo: boolean; atenuado: boolean; onSel: () => void; onHover: (v: boolean) => void }) {
  const base = { cursor: 'pointer', opacity: atenuado ? 0.22 : 1, transition: 'opacity .2s' } as React.CSSProperties;
  const props = { onClick: onSel, onMouseEnter: () => onHover(true), onMouseLeave: () => onHover(false), style: base };
  if (n.tipo === 'vaca') {
    return (
      <g {...props}>
        <circle cx={n.x} cy={n.y} r={activo ? 21 : 18} fill="#fff" stroke={n.color} strokeWidth={3} />
        <CaraVaca x={n.x} y={n.y} />
        <text x={n.x} y={n.y + 34} textAnchor="middle" fontSize={11} fontWeight={600} fill="#334155" {...halo}>{n.nombre}</text>
      </g>
    );
  }
  const lado = n.tipo === 'baliza' ? 44 : 50;
  const Icono = n.tipo === 'baliza' ? RadioTower : n.tipo === 'gw' ? Router : Server;
  return (
    <g {...props}>
      {activo && <rect x={n.x - lado / 2 - 5} y={n.y - lado / 2 - 5} width={lado + 10} height={lado + 10} rx={15} fill="none" stroke={n.color} strokeWidth={2} strokeDasharray="4 3" />}
      <rect x={n.x - lado / 2} y={n.y - lado / 2} width={lado} height={lado} rx={11} fill={n.color} />
      <Icono x={n.x - 11} y={n.y - 11} width={22} height={22} color="#fff" strokeWidth={2} />
      <text x={n.x} y={n.y + lado / 2 + 15} textAnchor="middle" fontSize={12} fontWeight={700} fill="#0f172a" {...halo}>
        {n.tipo === 'baliza' ? n.id : n.tipo === 'gw' ? 'Gateway' : 'Servidor BIMAT'}
      </text>
    </g>
  );
}

function Sobre({ x, y, tipo }: { x: number; y: number; tipo: Tipo }) {
  const c = ESTILO[tipo].color;
  return (
    <g transform={`translate(${x},${y})`} style={{ pointerEvents: 'none' }}>
      <rect x={-13} y={-9} width={26} height={18} rx={3.5} fill={c} stroke="#fff" strokeWidth={2} />
      <path d="M-11 -6.5 L0 2 L11 -6.5" fill="none" stroke="#fff" strokeWidth={1.8} strokeLinejoin="round" />
      <text y={-14} textAnchor="middle" fontSize={10} fontWeight={800} fill={c} {...halo}>{tipo}</text>
    </g>
  );
}

// ───────────────────────────── Página ───────────────────────────────────────
const RedLoraPage: React.FC = () => {
  const sim = useRef<Sim>(nuevaSim());
  const [, forzar] = useReducer((x: number) => x + 1, 0);
  const [sel, setSel] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [evSel, setEvSel] = useState<number | null>(null);

  useEffect(() => {
    let raf = 0;
    let ult: number | null = null;
    const bucle = (ts: number) => {
      const dt = ult == null ? 0 : Math.min(50, ts - ult);
      ult = ts;
      if (dt > 0) avanzar(sim.current, dt);
      forzar();
      raf = requestAnimationFrame(bucle);
    };
    raf = requestAnimationFrame(bucle);
    return () => cancelAnimationFrame(raf);
  }, []);

  const s = sim.current;
  const foco = hover ?? sel;
  const relacionados = new Set<string>();
  if (foco) {
    relacionados.add(foco);
    const f = NODOS[foco];
    if (f?.tipo === 'vaca') relacionados.add((f as Vaca).baliza);
    if (f?.tipo === 'baliza') VACAS.filter((v) => v.baliza === foco).forEach((v) => relacionados.add(v.id));
  }
  const atenuado = (id: string) => !!foco && (NODOS[foco]?.tipo === 'vaca' || NODOS[foco]?.tipo === 'baliza') && !relacionados.has(id);

  const evento = s.eventos.find((e) => e.n === evSel) ?? s.eventos[0];
  const nodoSel = sel ? NODOS[sel] : null;

  return (
    <div>
      <div className="mb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-700 mb-2">IoT · Malla de balizas</p>
        <h1 className="text-3xl font-semibold text-slate-900 tracking-display">Red LoRa</h1>
        <p className="text-slate-500 mt-1.5 text-sm max-w-3xl">
          Cómo llega la lectura de una vaca al servidor: la baliza la consulta, la vaca responde y la baliza la reenvía por la malla hasta el gateway.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-5 mb-5">
        {/* ── Lienzo ── */}
        <Card padding="none" className="overflow-hidden">
          <svg viewBox={`0 0 ${LADO_X} ${LADO_Y}`} className="w-full block bg-white" role="img" aria-label="Diagrama de la red LoRa: vacas, balizas, gateway y servidor">
            <defs>
              <pattern id="rejilla" width="32" height="32" patternUnits="userSpaceOnUse">
                <path d="M32 0H0V32" fill="none" stroke="#e2e8f0" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width={LADO_X} height={LADO_Y} fill="url(#rejilla)" />
            <path d="M60 330 L150 110 L330 28 L640 28 L880 115 L940 330 L905 565 L600 628 L250 628 L90 520 Z" fill="#f0fdf4" fillOpacity={0.55} stroke="#86efac" strokeWidth={2} strokeDasharray="8 6" />
            <text x={560} y={616} fontSize={12} fontWeight={700} fill="#15803d" {...halo}>UPP · Rancho El Mezquite</text>

            {/* Enlaces de la malla y al servidor */}
            {[...ENLACES_MALLA, ['gw', 'srv'] as [string, string]].map(([a, b]) => {
              const A = a === 'srv' ? SERVIDOR : NODOS[a]; const B = b === 'srv' ? SERVIDOR : NODOS[b];
              const subida = b === 'srv';
              return (
                <g key={a + b}>
                  <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke={subida ? '#7c3aed' : '#64748b'} strokeWidth={subida ? 2.5 : 2} strokeDasharray={subida ? '' : ''} opacity={foco && !subida && NODOS[foco]?.tipo !== 'srv' ? 0.45 : 1} />
                  <circle cx={A.x + (B.x - A.x) * 0.1} cy={A.y + (B.y - A.y) * 0.1} r={3.2} fill="#22c55e" stroke="#fff" strokeWidth={1.2} />
                  <circle cx={A.x + (B.x - A.x) * 0.9} cy={A.y + (B.y - A.y) * 0.9} r={3.2} fill="#22c55e" stroke="#fff" strokeWidth={1.2} />
                </g>
              );
            })}

            {/* Enlaces baliza ↔ vaca, en el color de su baliza */}
            {VACAS.map((v) => {
              const b = NODOS[v.baliza];
              const vis = s.vistas[v.id];
              const mx = b.x + (v.x - b.x) * 0.42; const my = b.y + (v.y - b.y) * 0.42;
              return (
                <g key={v.id} style={{ opacity: atenuado(v.id) ? 0.12 : 1, transition: 'opacity .2s' }}>
                  <line x1={b.x} y1={b.y} x2={v.x} y2={v.y} stroke={v.color} strokeWidth={2.2} strokeDasharray="6 5" />
                  {vis && <text x={mx} y={my - 4} textAnchor="middle" fontSize={9.5} fontWeight={600} fill="#475569" {...halo}>{vis.rssi} dBm</text>}
                </g>
              );
            })}

            {/* Ondas de la baliza que está consultando */}
            {s.vuelos.filter((v) => v.segs[v.i]?.tipo === 'POLL').map((v) => {
              const b = NODOS[v.vaca.baliza];
              return [0, 0.33, 0.66].map((d) => {
                const k = (v.t + d) % 1;
                return <circle key={v.id + '-' + d} cx={b.x} cy={b.y} r={26 + k * 46} fill="none" stroke={b.color} strokeWidth={2} opacity={(1 - k) * 0.6} />;
              });
            })}

            {/* Dispositivos */}
            {[SERVIDOR, GATEWAY, ...BALIZAS, ...VACAS].map((n) => (
              <Dispositivo key={n.id} n={n} activo={sel === n.id} atenuado={atenuado(n.id)}
                onSel={() => setSel((p) => (p === n.id ? null : n.id))} onHover={(h) => setHover(h ? n.id : null)} />
            ))}

            {/* Paquetes en vuelo */}
            {s.vuelos.map((v) => {
              const sg = v.segs[v.i];
              if (!sg) return null;
              const A = NODOS[sg.de]; const B = NODOS[sg.a];
              const k = ease(Math.min(1, v.t));
              return <Sobre key={v.id} x={A.x + (B.x - A.x) * k} y={A.y + (B.y - A.y) * k} tipo={sg.tipo} />;
            })}
          </svg>

          <div className="flex flex-wrap gap-x-5 gap-y-2 px-4 py-3 border-t border-slate-200 text-xs text-slate-600">
            {(Object.keys(ESTILO) as Tipo[]).map((t) => (
              <span key={t} className="inline-flex items-center gap-1.5">
                <span className="inline-block w-3 h-3 rounded-sm" style={{ background: ESTILO[t].color }} />
                <strong className="text-slate-800">{t}</strong> {ESTILO[t].descr}
              </span>
            ))}
            <span className="ml-auto tabular-nums text-slate-500">
              consultas {s.cont.polls} · respuestas {s.cont.datas} · reenvíos {s.cont.relays} · guardadas {s.cont.uplinks}
            </span>
          </div>
        </Card>

        {/* ── Panel lateral ── */}
        <div className="space-y-5">
          <Card padding="md">
            <h2 className="text-sm font-semibold text-slate-800 mb-3 flex items-center gap-2"><Info size={15} className="text-slate-400" /> Detalle del dispositivo</h2>
            <Detalle nodo={nodoSel} sim={s} />
          </Card>

          <Card padding="md">
            <h2 className="text-sm font-semibold text-slate-800 mb-3">Qué vaca se conecta a qué baliza</h2>
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {BALIZAS.map((b) => {
                const hato = VACAS.filter((v) => v.baliza === b.id);
                return (
                  <div key={b.id}>
                    <button onClick={() => setSel(b.id)} className="flex items-center gap-2 text-xs font-semibold text-slate-700 mb-1 hover:text-slate-900">
                      <span className="inline-block w-3 h-3 rounded-[4px]" style={{ background: b.color }} /> {b.id} · {b.nombre.split('· ')[1]}
                      <span className="text-slate-400 font-normal">{RUTAS[b.id].length - 1} salto{RUTAS[b.id].length - 1 > 1 ? 's' : ''} al gateway</span>
                    </button>
                    <ul className="ml-5 space-y-0.5">
                      {hato.map((v) => {
                        const vis = s.vistas[v.id];
                        return (
                          <li key={v.id}>
                            <button onClick={() => setSel(v.id)} onMouseEnter={() => setHover(v.id)} onMouseLeave={() => setHover(null)}
                              className={cn('w-full flex items-center justify-between text-xs rounded-md px-2 py-1 hover:bg-slate-100', sel === v.id && 'bg-slate-100')}>
                              <span className="text-slate-800">{v.nombre} <span className="text-slate-400">#{v.num}</span></span>
                              <span className="font-mono text-slate-500 tabular-nums">{vis ? `${vis.rssi} dBm · ${vis.dec.temp.toFixed(1)}°` : '—'}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>

      {/* ── Lista de eventos e inspector de paquete ── */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.25fr_1fr] gap-5">
        <Card padding="none" className="overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">Lista de eventos</h2>
            <span className="text-xs text-slate-400">cada fila es un paquete que llegó a su destino</span>
          </div>
          <div className="max-h-[360px] overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-500">
                <tr>
                  <th className="text-left font-medium px-4 py-2 w-24">Tiempo</th>
                  <th className="text-left font-medium px-2 py-2 w-20">Tipo</th>
                  <th className="text-left font-medium px-2 py-2 w-28">De → A</th>
                  <th className="text-left font-medium px-2 py-2">Qué pasó</th>
                </tr>
              </thead>
              <tbody>
                {s.eventos.length === 0 && (
                  <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-400">Esperando el primer paquete…</td></tr>
                )}
                {s.eventos.slice(0, 40).map((e) => (
                  <tr key={e.n} onClick={() => setEvSel(e.n)}
                    className={cn('cursor-pointer border-t border-slate-100 hover:bg-slate-50', evento?.n === e.n && 'bg-emerald-50/60')}>
                    <td className="px-4 py-1.5 font-mono text-slate-500 tabular-nums">{fmtT(e.t)}</td>
                    <td className="px-2 py-1.5">
                      <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: ESTILO[e.tipo].color }}>
                        <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: ESTILO[e.tipo].color }} />{e.tipo}
                      </span>
                    </td>
                    <td className="px-2 py-1.5 text-slate-700 whitespace-nowrap">{nombreCorto(e.de)} → {nombreCorto(e.a)}</td>
                    <td className="px-2 py-1.5 text-slate-600">{e.resumen}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card padding="md">
          <h2 className="text-sm font-semibold text-slate-800 mb-3">Inspector de paquete</h2>
          {!evento ? (
            <p className="text-sm text-slate-400">Cuando llegue un paquete, elige su fila para ver sus capas.</p>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="flex items-center gap-2">
                <Badge variant="neutral">#{evento.n}</Badge>
                <span className="font-semibold" style={{ color: ESTILO[evento.tipo].color }}>{evento.tipo}</span>
                <span className="text-slate-500">{nombreCorto(evento.de)} → {nombreCorto(evento.a)}</span>
                <span className="ml-auto font-mono text-slate-400">{fmtT(evento.t)}</span>
              </div>
              {evento.hex && (
                <div>
                  <p className="text-slate-500 mb-1">Bytes del paquete (10 B de datos)</p>
                  <p className="font-mono text-[11px] bg-slate-100 text-slate-800 rounded-lg px-3 py-2 break-all tracking-wide">{evento.hex}</p>
                  <p className="text-[10px] text-slate-400 mt-1">packet_id (2 B) · cow_id · hop_count · temp×2 · bpm÷2 · SpO₂ · estrés · actividad · batería</p>
                </div>
              )}
              {evento.capas.map((c) => (
                <div key={c.nombre}>
                  <p className="font-semibold text-slate-700 mb-1">{c.nombre}</p>
                  <dl className="rounded-lg border border-slate-200 divide-y divide-slate-100">
                    {c.filas.map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-3 px-3 py-1.5">
                        <dt className="text-slate-500">{k}</dt>
                        <dd className="text-slate-800 text-right">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

// ───────────────────────────── Panel de detalle ─────────────────────────────
function Detalle({ nodo, sim }: { nodo: Nodo | null; sim: Sim }) {
  if (!nodo) return <p className="text-sm text-slate-400">Toca una vaca, una baliza, el gateway o el servidor para ver sus datos.</p>;
  const Fila = ({ k, v }: { k: string; v: React.ReactNode }) => (
    <div className="flex justify-between gap-3 py-1.5 border-b border-slate-100 last:border-0 text-xs">
      <dt className="text-slate-500">{k}</dt><dd className="text-slate-800 text-right">{v}</dd>
    </div>
  );
  if (nodo.tipo === 'vaca') {
    const v = nodo as Vaca;
    const vis = sim.vistas[v.id];
    const b = NODOS[v.baliza];
    return (
      <dl>
        <p className="text-sm font-semibold text-slate-900 mb-1">{v.nombre} <span className="text-slate-400 font-normal">· {v.arete}</span></p>
        <Fila k="cow_id (loraNodeId)" v={v.num} />
        <Fila k="Atendida por" v={<span className="font-semibold" style={{ color: b.color }}>{b.id} · {b.nombre.split('· ')[1]}</span>} />
        <Fila k="Distancia a la baliza" v={`${v.distanciaM} m`} />
        {vis ? (<>
          <Fila k="Último RSSI / SNR" v={`${vis.rssi} dBm / ${vis.snr.toFixed(1)} dB`} />
          <Fila k="Temperatura" v={`${vis.dec.temp.toFixed(1)} °C`} />
          <Fila k="Ritmo cardíaco" v={`${vis.dec.bpm} bpm`} />
          <Fila k="SpO₂ · estrés" v={`${vis.dec.spo2} % · ${vis.dec.estres}/100`} />
          <Fila k="Actividad" v={ACTIVIDAD[ACTIVIDAD.indexOf(vis.dec.actividad)]} />
          <Fila k="Batería del collar" v={`${vis.dec.bateria} %`} />
          <Fila k="Última respuesta" v={`hace ${((sim.t - vis.t) / 1000).toFixed(1)} s (simulados)`} />
        </>) : <Fila k="Lectura" v="aún no consultada" />}
      </dl>
    );
  }
  if (nodo.tipo === 'baliza') {
    const b = BALIZAS.find((x) => x.id === nodo.id)!;
    const hato = VACAS.filter((v) => v.baliza === b.id);
    const c = sim.porBaliza[b.id];
    return (
      <dl>
        <p className="text-sm font-semibold mb-1" style={{ color: b.color }}>{b.nombre}</p>
        <Fila k="Alimentación" v={b.energia} />
        <Fila k="Vacas que atiende" v={hato.map((v) => v.nombre).join(', ')} />
        <Fila k="Ruta al gateway" v={RUTAS[b.id].map((x) => (x === 'gw' ? 'GW' : x)).join(' → ')} />
        <Fila k="Radio hacia las vacas" v={`SF${ENLACE_VACA.sf} · ${ENLACE_VACA.bw} kHz · ${ENLACE_VACA.canalMHz} MHz`} />
        <Fila k="Radio de la malla" v={`SF${ENLACE_MALLA.sf} · ${ENLACE_MALLA.bw} kHz · ${ENLACE_MALLA.canalMHz} MHz`} />
        <Fila k="Consultas hechas" v={c.polls} />
        <Fila k="Paquetes reenviados" v={c.relays} />
      </dl>
    );
  }
  if (nodo.tipo === 'gw') {
    return (
      <dl>
        <p className="text-sm font-semibold text-slate-900 mb-1">Gateway</p>
        <Fila k="Equipo" v="Raspberry Pi 4 + HAT LoRa (SX1276)" />
        <Fila k="Recibe de" v="B1 (única baliza que lo alcanza)" />
        <Fila k="Entrega a" v="Servidor BIMAT · /api/iot/chirpstack-uplink" />
        <Fila k="Paquetes recibidos" v={sim.cont.relays > 0 ? sim.cont.uplinks : 0} />
      </dl>
    );
  }
  return (
    <dl>
      <p className="text-sm font-semibold text-slate-900 mb-1">Servidor BIMAT</p>
      <Fila k="Servicios" v="Backend (NestJS) · ChirpStack · PostgreSQL" />
      <Fila k="Guarda en" v="lecturas_iot (y alertas_iot si algo sale de rango)" />
      <Fila k="Lecturas guardadas" v={sim.cont.uplinks} />
    </dl>
  );
}

export default RedLoraPage;
