import type { Analisi } from './analyze';
import type { P2 } from './metrics';

/**
 * Scheletro da disegnare senza tremolio: media pesata 1-2-3-2-1 sui fotogrammi misurati vicini (entro 0,2 s l'uno
 * dall'altro), centrata, quindi senza ritardo. Solo per la grafica: i voti usano le misure originali.
 * Gli studi su MediaPipe/BlazePose mostrano che l'errore da un fotogramma all'altro è molto più grande di quello medio.
 */
const lisce = new WeakMap<Analisi, (P2[] | null)[]>();
export function scheletriLisci(a: Analisi): (P2[] | null)[] {
  const fatto = lisce.get(a);
  if (fatto) return fatto;
  const c = a.campioni, PESI = [1, 2, 3, 2, 1];
  const ok = (i: number) => (c[i]?.pose && c[i].m ? c[i].pose!.pts : null);
  const out = c.map((x, i) => {
    const centro = ok(i);
    if (!centro) return null;
    const usati: { pts: P2[]; w: number }[] = [];
    for (let d = -2; d <= 2; d++) {
      const p = ok(i + d);
      if (!p || Math.abs(c[i + d].t - x.t) > 0.2 * Math.abs(d)) continue;
      usati.push({ pts: p, w: PESI[d + 2] });
    }
    const W = usati.reduce((s, u) => s + u.w, 0);
    return centro.map((q, j) => ({
      x: usati.reduce((s, u) => s + u.pts[j].x * u.w, 0) / W,
      y: usati.reduce((s, u) => s + u.pts[j].y * u.w, 0) / W,
      v: q.v,
    }));
  });
  lisce.set(a, out);
  return out;
}

