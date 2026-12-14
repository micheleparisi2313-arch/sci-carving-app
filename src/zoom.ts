// Zoom automatico sullo sciatore: una "telecamera virtuale" che segue lo sciatore e lo ingrandisce,
// così spalle, bacino e segmenti si vedono bene anche quando il video è ripreso da lontano (Michele, 14/12/2026).
// Serve al lettore del referto, al video analizzato da scaricare e ai fotogrammi del PDF.

import type { Analisi } from './analyze';
import { bodyBox } from './pose';

export type Riquadro = { x: number; y: number; w: number; h: number };

/** Quanto spazio attorno allo sciatore: l'altezza dell'inquadratura è questo multiplo della sua grandezza. */
const MARGINE = 4;
/** Ingrandimento massimo: oltre, l'immagine è troppo sgranata per essere utile. */
const ZOOM_MAX = 7;

type Punto = { t: number; cx: number; cy: number; size: number };

/** Prepara la telecamera virtuale per un'analisi: posizione e grandezza dello sciatore, ammorbidite nel tempo. */
export function creaCamera(analisi: Analisi, vw: number, vh: number) {
  // solo i fotogrammi letti bene (quelli usati per le misure): una lettura sbagliata farebbe saltare l'inquadratura
  const buoni = analisi.campioni.filter((c) => c.pose && c.m);
  const grezzi: Punto[] = (buoni.length >= 3 ? buoni : analisi.campioni.filter((c) => c.pose)).map((c) => ({ t: c.t, ...bodyBox(c.pose!.pts) }));
  // ammorbidisco: centro su ±0,3 s (segue senza scatti), grandezza su ±1 s (lo zoom non "pompa")
  const media = (i: number, finestra: number, f: (p: Punto) => number, mediana = false) => {
    const v = grezzi.filter((p) => Math.abs(p.t - grezzi[i].t) <= finestra).map(f);
    if (mediana) { v.sort((a, b) => a - b); return v[v.length >> 1]; }
    return v.reduce((s, x) => s + x, 0) / v.length;
  };
  const sizeMed = grezzi.map((_, i) => media(i, 1, (p) => p.size, true));
  const pti: Punto[] = grezzi.map((p, i) => ({
    t: p.t,
    cx: media(i, 0.3, (q) => q.cx),
    cy: media(i, 0.3, (q) => q.cy),
    size: sizeMed.filter((_, j) => Math.abs(grezzi[j].t - p.t) <= 0.6).reduce((s, x, _, a) => s + x / a.length, 0),
  }));

  /** Dove è lo sciatore all'istante t (interpolato tra i fotogrammi analizzati). */
  const dove = (t: number): Punto | null => {
    if (!pti.length) return null;
    if (t <= pti[0].t) return pti[0];
    if (t >= pti[pti.length - 1].t) return pti[pti.length - 1];
    let i = 1;
    while (pti[i].t < t) i++;
    const a = pti[i - 1], b = pti[i], k = (t - a.t) / Math.max(1e-6, b.t - a.t);
    return { t, cx: a.cx + (b.cx - a.cx) * k, cy: a.cy + (b.cy - a.cy) * k, size: a.size + (b.size - a.size) * k };
  };

  /**
   * L'inquadratura all'istante t, con proporzioni `aspetto` (larghezza/altezza).
   * `posY` = dove sta lo sciatore in altezza (0,5 = al centro; 0,4 = un po' in alto, lascia spazio sotto ai giudizi).
   */
  return (t: number, aspetto: number, posY = 0.5): Riquadro | null => {
    const p = dove(t);
    if (!p) return null;
    let h = p.size * MARGINE;
    // non più piccola del limite di ingrandimento, non più grande del video
    const hMin = Math.min(vh, vw / aspetto) / ZOOM_MAX;
    h = Math.max(h, hMin);
    let w = h * aspetto;
    if (w > vw) { w = vw; h = w / aspetto; }
    if (h > vh) { h = vh; w = h * aspetto; }
    const x = Math.min(Math.max(0, p.cx - w / 2), Math.max(0, vw - w));
    const y = Math.min(Math.max(0, p.cy - h * posY), Math.max(0, vh - h));
    return { x, y, w, h };
  };
}

export type Camera = ReturnType<typeof creaCamera>;
