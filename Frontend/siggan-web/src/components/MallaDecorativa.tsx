import React, { useMemo } from 'react';

// La "M" de BIMAT es la malla de balizas IoT del hato: nodos que se ven entre
// sí y forman una red. Este adorno la dibuja como constelación sobre el fondo
// oscuro del login. No lleva datos reales; es identidad, no información.
//
// Determinista a propósito (misma semilla -> misma malla): una malla distinta en
// cada render parpadearía al re-renderizar y no se podría comparar entre capturas.

function generador(semilla: number) {
  let s = semilla;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LADO = 800;
const NODOS = 54;
const DISTANCIA_MAX = 135;
const COLORES = ['#34d399', '#34d399', '#34d399', '#38bdf8', '#fbbf24'];

interface Nodo { x: number; y: number; r: number; color: string }

const MallaDecorativa: React.FC<{ className?: string; style?: React.CSSProperties }> = ({ className, style }) => {
  const { nodos, enlaces } = useMemo(() => {
    const azar = generador(11);
    const nodos: Nodo[] = Array.from({ length: NODOS }, () => ({
      x: azar() * LADO,
      y: azar() * LADO,
      r: 1.4 + azar() * 2.6,
      color: COLORES[Math.floor(azar() * COLORES.length)],
    }));
    const enlaces: { a: Nodo; b: Nodo; o: number }[] = [];
    for (let i = 0; i < nodos.length; i++) {
      for (let j = i + 1; j < nodos.length; j++) {
        const d = Math.hypot(nodos[i].x - nodos[j].x, nodos[i].y - nodos[j].y);
        if (d < DISTANCIA_MAX) enlaces.push({ a: nodos[i], b: nodos[j], o: 0.22 * (1 - d / DISTANCIA_MAX) + 0.04 });
      }
    }
    return { nodos, enlaces };
  }, []);

  return (
    <svg viewBox={`0 0 ${LADO} ${LADO}`} aria-hidden="true" focusable="false" className={className} style={style}>
      {enlaces.map((e, i) => (
        <line key={i} x1={e.a.x} y1={e.a.y} x2={e.b.x} y2={e.b.y} stroke="#ffffff" strokeOpacity={e.o} strokeWidth={1} />
      ))}
      {nodos.map((n, i) => (
        <circle key={i} cx={n.x} cy={n.y} r={n.r} fill={n.color} fillOpacity={0.85} />
      ))}
    </svg>
  );
};

export default MallaDecorativa;
