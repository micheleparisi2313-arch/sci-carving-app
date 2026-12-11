import { scalaCarv } from './rules';
import type { VoceStorico } from './storage';

/** Carving Score sulla scala Carv: le analisi salvate prima dell'11/12/2026 erano su 100 e vengono convertite. */
const scoreCarv = (s: VoceStorico) => (s.scala === 'carv' ? s.score! : scalaCarv(s.score!));

/** Grafico del Carving Score nel tempo, con lo Ski:IQ di Carv se inserito: stessa scala, si confrontano a occhio. */
export function Progressi({ storico }: { storico: VoceStorico[] }) {
  const pts = [...storico].reverse().filter((s) => typeof s.score === 'number');
  if (pts.length < 2) return <p className="sub">Il grafico dei progressi compare dalla seconda analisi.</p>;
  const W = 420, H = 200, L = 34, R = 6, T = 12, B = 26, MIN = 60, MAX = 180;
  const x = (i: number) => L + (i / (pts.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (Math.min(MAX, Math.max(MIN, v)) - MIN) / (MAX - MIN)) * (H - T - B);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(scoreCarv(p)).toFixed(1)}`).join(' ');
  const passo = Math.ceil(pts.length / 6); // al massimo ~6 date sotto il grafico, se no si sovrappongono
  const iq = pts.map((p, i) => ({ i, v: p.skiIq })).filter((p): p is { i: number; v: number } => typeof p.v === 'number');
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Carving Score nel tempo, sulla scala Carv">
      {[60, 90, 120, 150, 180].map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--line)" />
          <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="13" fill="var(--muted)">{v}</text>
        </g>
      ))}
      <path d={line} fill="none" stroke="var(--larice)" strokeWidth="2.5" />
      {iq.length > 1 && (
        <path d={iq.map((p, k) => `${k ? 'L' : 'M'}${x(p.i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ')}
          fill="none" stroke="var(--muted)" strokeWidth="1.5" strokeDasharray="4 4" />
      )}
      {iq.map((p) => <circle key={`iq${p.i}`} cx={x(p.i)} cy={y(p.v)} r="3" fill="none" stroke="var(--muted)" strokeWidth="1.5" />)}
      {pts.map((p, i) => (
        <g key={p.data}>
          <circle cx={x(i)} cy={y(scoreCarv(p))} r="4" fill="var(--larice)" />
          {(i % passo === 0 || i === pts.length - 1) && <text x={x(i)} y={H - 6} textAnchor={pts.length > 1 && i === pts.length - 1 ? "end" : i === 0 ? "start" : "middle"} fontSize="13" fill="var(--muted)">
            {new Date(p.data).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}
          </text>}
        </g>
      ))}
    </svg>
  );
}
