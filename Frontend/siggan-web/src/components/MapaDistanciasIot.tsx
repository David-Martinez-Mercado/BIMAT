import React, { useMemo, useState } from 'react';
import { Crosshair } from 'lucide-react';
import Card from './ui/Card';
import EmptyState from './ui/EmptyState';
import { Network } from 'lucide-react';

interface NodoDist {
  animalId: string;
  areteNacional: string;
  nombre?: string | null;
  nodoId: string;
}
interface ParDist {
  animalAId: string;
  animalBId: string;
  metros: number;
}

const WIDTH = 640;
const HEIGHT = 440;

// Layout de fuerzas tipo "spring-electrical": cada nodo se repele de todos los demás y cada
// par conectado se atrae/empuja hasta que la distancia visual entre ellos ≈ la distancia real
// escalada — el resultado es un mapa de cercanía, no geográfico (no usa lat/long para ubicar).
function useForceLayout(nodos: NodoDist[], pares: ParDist[]) {
  return useMemo(() => {
    const n = nodos.length;
    if (n === 0) return new Map<string, { x: number; y: number }>();

    const idx = new Map(nodos.map((node, i) => [node.animalId, i]));
    const maxMetros = Math.max(1, ...pares.map((p) => p.metros));
    const scale = (Math.min(WIDTH, HEIGHT) * 0.42) / maxMetros;

    const pos = nodos.map((_, i) => {
      const angle = (2 * Math.PI * i) / n;
      const r = Math.min(WIDTH, HEIGHT) * 0.3;
      return { x: WIDTH / 2 + r * Math.cos(angle), y: HEIGHT / 2 + r * Math.sin(angle), vx: 0, vy: 0 };
    });

    const edges = pares
      .map((p) => ({ a: idx.get(p.animalAId), b: idx.get(p.animalBId), target: Math.max(20, p.metros * scale) }))
      .filter((e) => e.a !== undefined && e.b !== undefined) as { a: number; b: number; target: number }[];

    const REPEL = 6000;
    const SPRING = 0.02;
    const DAMPING = 0.85;

    for (let iter = 0; iter < 350; iter++) {
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          let dx = pos[i].x - pos[j].x;
          let dy = pos[i].y - pos[j].y;
          let distSq = dx * dx + dy * dy;
          if (distSq < 1) distSq = 1;
          const dist = Math.sqrt(distSq);
          const force = REPEL / distSq;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          pos[i].vx += fx; pos[i].vy += fy;
          pos[j].vx -= fx; pos[j].vy -= fy;
        }
      }
      for (const e of edges) {
        const dx = pos[e.b].x - pos[e.a].x;
        const dy = pos[e.b].y - pos[e.a].y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const diff = dist - e.target;
        const fx = (dx / dist) * diff * SPRING;
        const fy = (dy / dist) * diff * SPRING;
        pos[e.a].vx += fx; pos[e.a].vy += fy;
        pos[e.b].vx -= fx; pos[e.b].vy -= fy;
      }
      for (let i = 0; i < n; i++) {
        pos[i].vx *= DAMPING; pos[i].vy *= DAMPING;
        pos[i].x = Math.min(WIDTH - 28, Math.max(28, pos[i].x + pos[i].vx));
        pos[i].y = Math.min(HEIGHT - 28, Math.max(28, pos[i].y + pos[i].vy));
      }
    }

    const result = new Map<string, { x: number; y: number }>();
    nodos.forEach((node, i) => result.set(node.animalId, { x: pos[i].x, y: pos[i].y }));
    return result;
  }, [nodos, pares]);
}

function etiqueta(n: NodoDist) {
  return n.nombre || n.areteNacional.slice(-6);
}

const RadialView: React.FC<{ nodos: NodoDist[]; pares: ParDist[]; centroId: string }> = ({ nodos, pares, centroId }) => {
  const centro = nodos.find((n) => n.animalId === centroId);
  const distancias = nodos
    .filter((n) => n.animalId !== centroId)
    .map((n) => {
      const par = pares.find(
        (p) => (p.animalAId === centroId && p.animalBId === n.animalId) || (p.animalBId === centroId && p.animalAId === n.animalId),
      );
      return { nodo: n, metros: par?.metros ?? Infinity };
    })
    .filter((d) => Number.isFinite(d.metros))
    .sort((a, b) => a.metros - b.metros);

  if (!centro || distancias.length === 0) {
    return <EmptyState icon={Crosshair} title="Sin otros animales con posición para comparar" />;
  }

  const maxD = distancias[distancias.length - 1].metros;
  const bandas = [maxD * 0.25, maxD * 0.5, maxD * 0.75, maxD];
  const radios = [60, 110, 160, 205];
  const size = 460;
  const center = size / 2;

  const porBanda: { nodo: NodoDist; metros: number }[][] = [[], [], [], []];
  for (const d of distancias) {
    const bandaIdx = bandas.findIndex((b) => d.metros <= b);
    porBanda[bandaIdx === -1 ? 3 : bandaIdx].push(d);
  }

  return (
    <div className="flex flex-col items-center">
      <svg width="100%" height={size} viewBox={`0 0 ${size} ${size}`} className="max-w-[460px]">
        {radios.map((r, i) => (
          <circle key={i} cx={center} cy={center} r={r} fill="none" stroke="#e2e8f0" strokeWidth={1} strokeDasharray="4 3" />
        ))}
        {porBanda.map((banda, bandaIdx) =>
          banda.map((d, i) => {
            const angle = (2 * Math.PI * i) / banda.length - Math.PI / 2;
            const r = radios[bandaIdx];
            const x = center + r * Math.cos(angle);
            const y = center + r * Math.sin(angle);
            return (
              <g key={d.nodo.animalId}>
                <line x1={center} y1={center} x2={x} y2={y} stroke="#cbd5e1" strokeWidth={1} />
                <circle cx={x} cy={y} r={9} fill="#10b981" />
                <text x={x} y={y - 13} textAnchor="middle" fontSize={10} fill="#334155" fontWeight={600}>
                  {etiqueta(d.nodo)}
                </text>
                <text x={x} y={y + 20} textAnchor="middle" fontSize={9} fill="#64748b">
                  {Math.round(d.metros)} m
                </text>
              </g>
            );
          }),
        )}
        <circle cx={center} cy={center} r={14} fill="#047857" />
        <text x={center} y={center + 4} textAnchor="middle" fontSize={11} fill="white" fontWeight={700}>
          {etiqueta(centro)}
        </text>
      </svg>
      <p className="text-xs text-slate-400 mt-2">
        Anillos a {bandas.map((b) => `${Math.round(b)}m`).join(' · ')} desde {etiqueta(centro)}
      </p>
    </div>
  );
};

const MapaDistanciasIot: React.FC<{ nodos: NodoDist[]; pares: ParDist[] }> = ({ nodos, pares }) => {
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const [umbral, setUmbral] = useState(200);
  const positions = useForceLayout(nodos, pares);

  if (nodos.length === 0) {
    return (
      <EmptyState
        icon={Network}
        title="Sin posiciones recientes"
        description="Los animales necesitan al menos una lectura IoT con coordenadas para aparecer aquí."
      />
    );
  }

  const maxMetros = Math.max(1, ...pares.map((p) => p.metros));
  const edgesVisibles = pares.filter((p) => p.metros <= umbral);

  return (
    <div className="space-y-5">
      <Card padding="md">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <h3 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
            <Network size={16} className="text-emerald-600" /> Grafo de cercanía entre animales
          </h3>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Mostrar conexiones hasta:</span>
            <input
              type="range"
              min={20}
              max={Math.max(50, Math.round(maxMetros))}
              value={Math.min(umbral, Math.max(50, Math.round(maxMetros)))}
              onChange={(e) => setUmbral(Number(e.target.value))}
              className="w-32 accent-emerald-600"
            />
            <span className="font-mono text-slate-600 w-14">{umbral} m</span>
          </div>
        </div>

        <p className="text-xs text-slate-400 mb-3">
          La distancia entre dos animales en este diagrama es proporcional a su distancia real (en metros) — no es un mapa geográfico.
          Clic en un animal para ver su vista radial de cercanía.
        </p>

        <svg width="100%" height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="bg-slate-50 rounded-lg">
          {edgesVisibles.map((p, i) => {
            const a = positions.get(p.animalAId);
            const b = positions.get(p.animalBId);
            if (!a || !b) return null;
            const opacity = Math.max(0.15, 1 - p.metros / umbral);
            return (
              <g key={i}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#94a3b8" strokeWidth={1.5} opacity={opacity} />
                {edgesVisibles.length <= 30 && (
                  <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2} fontSize={9} fill="#94a3b8" textAnchor="middle">
                    {Math.round(p.metros)}m
                  </text>
                )}
              </g>
            );
          })}
          {nodos.map((n) => {
            const p = positions.get(n.animalId);
            if (!p) return null;
            const isSel = n.animalId === seleccionado;
            return (
              <g key={n.animalId} onClick={() => setSeleccionado(n.animalId)} className="cursor-pointer">
                <circle cx={p.x} cy={p.y} r={isSel ? 13 : 10} fill={isSel ? '#d97706' : '#10b981'} stroke="white" strokeWidth={2} />
                <text x={p.x} y={p.y - 16} textAnchor="middle" fontSize={10} fontWeight={600} fill="#334155">
                  {etiqueta(n)}
                </text>
              </g>
            );
          })}
        </svg>
      </Card>

      <Card padding="md">
        <h3 className="text-sm font-semibold text-slate-700 mb-1 flex items-center gap-2">
          <Crosshair size={16} className="text-amber-600" /> Vista radial
        </h3>
        <p className="text-xs text-slate-400 mb-4">
          {seleccionado ? 'Distancias de los demás animales respecto al seleccionado, agrupadas por anillos.' : 'Selecciona un animal en el grafo de arriba para ver sus cercanías en anillos.'}
        </p>
        {seleccionado ? (
          <RadialView nodos={nodos} pares={pares} centroId={seleccionado} />
        ) : (
          <EmptyState icon={Crosshair} title="Ningún animal seleccionado" />
        )}
      </Card>
    </div>
  );
};

export default MapaDistanciasIot;
