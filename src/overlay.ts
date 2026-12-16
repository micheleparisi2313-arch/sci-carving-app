// Disegno sopra il video: scheletro e, sempre in evidenza, i puntini dell'allineamento del tronco
// (spalle e anche), con la linea delle spalle confrontata con l'orizzontale ("in bolla").
// Lo stesso disegno serve per il lettore, per il video scaricato e per le immagini del referto PDF.

import type { Analisi } from './analyze';
import type { P2 } from './metrics';
import { EDGES } from './pose';
import { scheletriLisci } from './liscio';
import { angoloLinea, angoloTraLinee, puntaFreccia, soloLinee, type Linea, type Punto } from './linee';
export type { Linea, Punto, Tratti } from './linee';
import { lineTilt } from './metrics';
import { giudizio7, scalaCarv, type Giudizio } from './rules';

/** Oltre questa distanza nel tempo un campione non vale più per il fotogramma mostrato. */
export const TOLLERANZA_POSA_S = 0.12;

/**
 * La postura all'istante `t`: interpolata tra i due fotogrammi analizzati più vicini (prima e dopo),
 * così lo scheletro resta attaccato allo sciatore anche quando si muove veloce e il video è ingrandito.
 */
export function posaVicina(a: Analisi, t: number): P2[] | null {
  const c = a.campioni, L = scheletriLisci(a);
  let i = 0;
  while (i < c.length && c[i].t < t) i++;
  // solo i fotogrammi letti bene (misurati): uno scheletro sbagliato confonde più di nessuno scheletro
  const ok = (x: Analisi['campioni'][number] | undefined) => (x?.pose && x.m ? x : null);
  const dopo = ok(c[i]), prima = ok(c[i - 1]);
  if (prima && dopo && dopo.t - prima.t <= 0.2) {
    const k = (t - prima.t) / Math.max(1e-6, dopo.t - prima.t);
    const p0 = L[i - 1] ?? prima.pose!.pts, p1 = L[i] ?? dopo.pose!.pts;
    return p0.map((q, j) => ({ x: q.x + (p1[j].x - q.x) * k, y: q.y + (p1[j].y - q.y) * k, v: Math.min(q.v, p1[j].v) }));
  }
  const best = [prima, dopo].filter(Boolean).sort((x, y) => Math.abs(x!.t - t) - Math.abs(y!.t - t))[0];
  return best && Math.abs(best.t - t) <= TOLLERANZA_POSA_S ? (L[c.indexOf(best)] ?? best.pose!.pts) : null;
}

/** Colore della linea delle spalle: verde in bolla, arancio inclinata, rosso molto inclinata. */
export function coloreSpalle(gradi: number): string {
  const g = Math.abs(gradi);
  return g <= 8 ? '#34c759' : g <= 18 ? '#ff9f0a' : '#ff3b30';
}

/**
 * Disegna lo sciatore. `map` porta un punto del video (pixel) nel canvas.
 * `k` = scala dei pixel (1 sul telefono, di più nel video esportato ad alta risoluzione).
 */
export function disegnaPosa(ctx: CanvasRenderingContext2D, p: P2[], map: (q: P2) => { x: number; y: number }, k = 1) {
  const q = p.map(map);
  // grandezza dello sciatore sullo schermo: spessori in proporzione, ma sempre ben visibili
  const ys = q.slice(11, 29).map((z) => z.y);
  const alto = Math.max(...ys) - Math.min(...ys);
  const lw = Math.max(1.5 * k, Math.min(3 * k, alto / 60));
  const rad = Math.max(2 * k, Math.min(4 * k, alto / 45));
  ctx.save();
  ctx.lineCap = 'round';

  // scheletro
  ctx.strokeStyle = 'rgba(255, 214, 10, .9)'; ctx.lineWidth = lw;
  for (const [a, b] of EDGES) { ctx.beginPath(); ctx.moveTo(q[a].x, q[a].y); ctx.lineTo(q[b].x, q[b].y); ctx.stroke(); }
  ctx.fillStyle = '#ff3b30';
  for (let i = 25; i < 33; i++) { ctx.beginPath(); ctx.arc(q[i].x, q[i].y, rad * 0.8, 0, Math.PI * 2); ctx.fill(); }

  // allineamento del tronco: spalle (11, 12) e anche (23, 24)
  const ls = q[11], rs = q[12], lh = q[23], rh = q[24];
  const sm = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 }, hm = { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 };
  const larg = Math.max(Math.hypot(rs.x - ls.x, rs.y - ls.y), alto * 0.18);
  const tilt = lineTilt(p[11], p[12]);
  // orizzontale di riferimento, tratteggiata: la "livella"
  ctx.setLineDash([5 * k, 4 * k]); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = Math.max(1 * k, lw * 0.7);
  ctx.beginPath(); ctx.moveTo(sm.x - larg * 0.9, sm.y); ctx.lineTo(sm.x + larg * 0.9, sm.y); ctx.stroke();
  ctx.setLineDash([]);
  // asse del busto (anche → spalle)
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.moveTo(hm.x, hm.y); ctx.lineTo(sm.x, sm.y); ctx.stroke();
  // linea delle anche e linea delle spalle (colorata secondo la bolla)
  ctx.strokeStyle = '#5ac8fa'; ctx.lineWidth = lw * 1.3;
  ctx.beginPath(); ctx.moveTo(lh.x, lh.y); ctx.lineTo(rh.x, rh.y); ctx.stroke();
  const col = coloreSpalle(tilt);
  ctx.strokeStyle = col; ctx.lineWidth = lw * 1.6;
  ctx.beginPath(); ctx.moveTo(ls.x, ls.y); ctx.lineTo(rs.x, rs.y); ctx.stroke();
  // i puntini: grandi, con il bordo bianco, sempre sopra a tutto
  const punto = (z: { x: number; y: number }, c: string, r: number) => {
    ctx.beginPath(); ctx.arc(z.x, z.y, r, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill();
    ctx.lineWidth = Math.max(1.2 * k, r * 0.35); ctx.strokeStyle = '#fff'; ctx.stroke();
  };
  const R = rad * 1.6;
  punto(ls, col, R); punto(rs, col, R);
  punto(lh, '#5ac8fa', R); punto(rh, '#5ac8fa', R);
  punto(sm, '#fff', R * 0.6); punto(hm, '#fff', R * 0.6);
  // gradi delle spalle accanto alla linea
  const fs = Math.max(11 * k, Math.min(15 * k, alto / 9));
  ctx.font = `600 ${fs}px "IBM Plex Mono", ui-monospace, monospace`;
  const txt = `${Math.abs(tilt).toFixed(0)}°`;
  const tx = Math.max(ls.x, rs.x) + R + 4 * k, ty = sm.y - R;
  ctx.lineWidth = 3 * k; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(txt, tx, ty);
  ctx.fillStyle = col; ctx.fillText(txt, tx, ty);
  ctx.restore();
}

const TINTA: Record<string, string> = { ok: '#7fd39b', attenzione: '#f0a94e', 'da correggere': '#f08273', 'non valutabile': '#9aa3a0' };

/** Riquadro sopra il video: giudizio a 7 livelli e punti per ogni criterio della curva in corso. */
export function pannello(ctx: CanvasRenderingContext2D, cw: number, ch: number, oy: number, sotto: boolean, i: number, lato: string, punti: number, gs: Giudizio[]) {
  const righe = gs.filter((g) => g.esito !== 'non valutabile');
  // video orizzontale: il pannello va nella banda nera sopra il video, più compatto, così non copre la sciata
  const banda = oy > 150;
  const rh = banda ? 17 : 19, h = 46 + righe.length * rh, w = Math.min(cw - 20, 300);
  // in basso lascia spazio ai comandi del video
  const x = 10, y = banda ? Math.max(6, oy - h - 6) : sotto ? Math.max(10, ch - h - 64) : 10;
  ctx.fillStyle = 'rgba(15, 23, 20, 0.78)';
  ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, 10); else ctx.rect(x, y, w, h); ctx.fill(); // roundRect manca su Safari < 16.4
  ctx.fillStyle = '#ffffff'; ctx.font = '600 14px "Instrument Sans", system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText(`Curva ${i + 1} a ${lato}`, x + 12, y + 22);
  ctx.textAlign = 'right'; ctx.fillStyle = '#e0913a'; ctx.font = '600 14px "IBM Plex Mono", monospace';
  ctx.fillText(`${giudizio7(punti)} ${scalaCarv(punti)}`, x + w - 12, y + 22);
  ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.moveTo(x + 12, y + 32); ctx.lineTo(x + w - 12, y + 32); ctx.stroke();
  righe.forEach((g, k) => {
    const yy = y + 50 + k * rh;
    ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.font = '12px "Instrument Sans", system-ui, sans-serif';
    ctx.fillText(g.voce, x + 12, yy);
    ctx.textAlign = 'right'; ctx.fillStyle = TINTA[g.esito]; ctx.font = '500 12px "IBM Plex Mono", monospace';
    ctx.fillText(`${giudizio7(g.punti)} ${g.punti}`, x + w - 12, yy);
  });
  ctx.textAlign = 'left';
}

/** Linee di correzione col loro angolo, nel colore del marchio (larice). */
export function disegnaLinee(ctx: CanvasRenderingContext2D, linee: Linea[], map: (q: Punto) => Punto, k = 1) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const l of linee) {
    const a = map(l.a), b = map(l.b);
    if (l.forma === 'cerchio') {
      const r = Math.hypot(b.x - a.x, b.y - a.y);
      ctx.strokeStyle = 'rgba(10,16,14,.55)'; ctx.lineWidth = 5 * k;
      ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#e0913a'; ctx.lineWidth = 3 * k;
      ctx.beginPath(); ctx.arc(a.x, a.y, r, 0, Math.PI * 2); ctx.stroke();
      continue;
    }
    if (l.forma === 'freccia') {
      const lato = Math.min(16 * k, Math.hypot(b.x - a.x, b.y - a.y) * 0.45);
      const [p1, p2] = puntaFreccia(a, b, lato);
      for (const [col, w] of [['rgba(10,16,14,.55)', 5], ['#e0913a', 3]] as const) {
        ctx.strokeStyle = col; ctx.lineWidth = w * k; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        ctx.moveTo(p1.x, p1.y); ctx.lineTo(b.x, b.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      }
      continue;
    }
    ctx.strokeStyle = 'rgba(10,16,14,.55)'; ctx.lineWidth = 5 * k;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = '#e0913a'; ctx.lineWidth = 3 * k;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.fillStyle = '#e0913a';
    for (const q of [a, b]) { ctx.beginPath(); ctx.arc(q.x, q.y, 4 * k, 0, Math.PI * 2); ctx.fill(); }
    const testo = `${angoloLinea(l)}°`;
    ctx.font = `700 ${13 * k}px system-ui, sans-serif`;
    const w = ctx.measureText(testo).width + 10 * k, h = 20 * k;
    const x = (a.x + b.x) / 2 + 8 * k, y = (a.y + b.y) / 2 - h - 6 * k;
    ctx.fillStyle = 'rgba(10,16,14,.75)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
    ctx.fillText(testo, x + 5 * k, y + h / 2);
  }
  // con due o più linee: anche l'angolo tra le ultime due, vicino alla fine dell'ultima
  const vere = soloLinee(linee);
  if (vere.length >= 2) {
    const l = vere[vere.length - 1], b = map(l.b);
    const testo = `tra le linee ${angoloTraLinee(vere[vere.length - 2], l)}°`;
    ctx.font = `700 ${13 * k}px system-ui, sans-serif`;
    const w = ctx.measureText(testo).width + 12 * k, h = 22 * k;
    const x = Math.min(b.x + 8 * k, ctx.canvas.width / (ctx.getTransform().a || 1) - w - 4 * k), y = b.y + 8 * k;
    ctx.fillStyle = '#e0913a';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
    ctx.fillStyle = '#10130f'; ctx.textBaseline = 'middle';
    ctx.fillText(testo, x + 6 * k, y + h / 2);
  }
  ctx.restore();
}
