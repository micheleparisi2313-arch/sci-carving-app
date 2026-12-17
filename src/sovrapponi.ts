// Sovrapposizione di due curve: le due sagome all'apice, allineate sul bacino e portate
// alla stessa lunghezza del busto, così si vede solo la differenza di postura
// (non la distanza dalla telecamera o la posizione nell'inquadratura).
import type { P2 } from './metrics';

export type Sagoma = Record<number, { x: number; y: number }>;

/** Punti usati: naso (per la testa), spalle, gomiti, polsi, anche, ginocchia, caviglie, talloni, punte. */
export const PUNTI_SAGOMA = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32] as const;
const TRONCO = [11, 12, 23, 24];
const VISIBILE = 0.5;

/** Posa misurata più vicina al momento t (entro maxDist secondi), oppure null. */
export function posaPiuVicina<T extends { t: number; pose: { pts: P2[] } | null }>(campioni: T[], t: number, maxDist = 0.12): P2[] | null {
  let best: T | null = null;
  for (const c of campioni) if (c.pose && Math.abs(c.t - t) <= maxDist && (!best || Math.abs(c.t - t) < Math.abs(best.t - t))) best = c;
  return best?.pose?.pts ?? null;
}

/** Centro del bacino in (0,0), busto (bacino → spalle) lungo 1, y verso il basso.
 *  Con specchia la sagoma è ribaltata da sinistra a destra (per confrontare una curva a destra con una a sinistra).
 *  Null se il tronco non è visibile bene. */
export function sagomaNormalizzata(pts: P2[], specchia = false): Sagoma | null {
  if (TRONCO.some((i) => !pts[i] || pts[i].v < VISIBILE)) return null;
  const mid = (a: number, b: number) => ({ x: (pts[a].x + pts[b].x) / 2, y: (pts[a].y + pts[b].y) / 2 });
  const anca = mid(23, 24), spalle = mid(11, 12);
  const busto = Math.hypot(spalle.x - anca.x, spalle.y - anca.y);
  if (!(busto > 1)) return null;
  const s: Sagoma = {};
  for (const i of PUNTI_SAGOMA) {
    const p = pts[i];
    if (!p || p.v < VISIBILE) continue;
    const x = (p.x - anca.x) / busto;
    s[specchia ? speculare(i) : i] = { x: specchia ? -x : x, y: (p.y - anca.y) / busto };
  }
  return s;
}

/** Con lo specchio il lato sinistro del corpo diventa il destro. */
function speculare(i: number): number {
  return i >= 11 && i <= 32 ? (i % 2 === 1 ? i + 1 : i - 1) : i;
}

/** Riquadro che contiene tutte le sagome, con un margine. */
export function riquadro(sagome: Sagoma[], margine = 0.25): { x: number; y: number; w: number; h: number } {
  const xs = sagome.flatMap((s) => Object.values(s).map((p) => p.x));
  const ys = sagome.flatMap((s) => Object.values(s).map((p) => p.y));
  const x0 = Math.min(...xs) - margine, x1 = Math.max(...xs) + margine;
  const y0 = Math.min(...ys) - margine, y1 = Math.max(...ys) + margine;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
