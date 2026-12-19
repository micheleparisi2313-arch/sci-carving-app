// Referto PDF dell'analisi, creato interamente sul telefono (nessun caricamento, nessun costo).
// Contiene punteggio, correzioni, criteri, curva per curva e i fotogrammi all'apice con i puntini del tronco.

import type { Analisi } from './analyze';
import { disegnaPosa, posaVicina } from './overlay';
import { creaCamera } from './zoom';
import { MAESTRO, LOGO_BIANCO, FOTO, dataUrl } from './brand';
import type { Giornata, Stagione } from './stagione';
import { riquadro, type Sagoma } from './sovrapponi';
import { EDGES } from './pose';
import { FASCE, OBIETTIVI, curveDaConfrontare, differenzeCurve, giudizio7, puntiDiForza, scalaCarv, type Curva, type Esito, type Giudizio } from './rules';

export type DatiReferto = {
  nome: string;
  data: Date;
  livello: string;
  arco: string;
  score: { punti: number; base: number; fascia: string; valido: boolean };
  aff?: { livello: string; misurati: number; motivo: string } | null;
  classifica: number | null;
  curve: Curva[];
  perCurva: number[];
  giudizi: Giudizio[][];
  punti: { voce: string; gruppo: string; punti: number }[];
  top: Giudizio[];
  ritmo: Giudizio | null;
  simm: { destra: number; sinistra: number; esito: Esito } | null;
  stagione?: Stagione | null;
  /** La giornata di oggi, se ci sono almeno due analisi oggi. */
  giornata?: Giornata | null;
  /** Criteri cambiati di almeno 3 punti rispetto all'analisi precedente. */
  variazioni?: Record<string, number>;
  /** Sagome all'apice della curva migliore e della peggiore, allineate sul bacino (vedi sovrapponi.ts). */
  sagome?: { a: Sagoma; b: Sagoma; specchiata: boolean; l7?: { s: Sagoma; arco: string } | null } | null;
  /** La curva migliore dall'inizio alla fine: cinque fotogrammi (vedi tempiSequenza). */
  sequenza?: { curva: number; foto: { img: string; w: number; h: number }[]; momenti: { t: number; nome: string }[] } | null;
};

const ABETE: [number, number, number] = [30, 58, 47];
const SCURO: [number, number, number] = [17, 27, 23];
const CARTA: [number, number, number] = [246, 243, 238];
const ROCCIA: [number, number, number] = [92, 102, 96];
const LARICE: [number, number, number] = [194, 112, 28];
const LINEA: [number, number, number] = [221, 213, 204];
const ESITO: Record<Esito, [number, number, number]> = {
  ok: [47, 122, 79], attenzione: [194, 112, 28], 'da correggere': [181, 69, 58], 'non valutabile': [138, 145, 141],
};
const colorePunti = (p: number): [number, number, number] =>
  Number.isNaN(p) ? ESITO['non valutabile'] : p >= 80 ? ESITO.ok : p >= 60 ? ESITO.attenzione : ESITO['da correggere'];

function seek(v: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((res) => {
    const timer = setTimeout(res, 2500);
    // Safari su iPhone segnala "seeked" prima di avere il fotogramma pronto: aspetto che venga presentato
    const vv = v as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
    v.addEventListener('seeked', () => {
      clearTimeout(timer);
      if (vv.requestVideoFrameCallback) { vv.requestVideoFrameCallback(() => res()); setTimeout(res, 250); } else setTimeout(res, 80);
    }, { once: true });
    v.currentTime = t;
  });
}

/** Fotogrammi all'apice delle curve, con lo scheletro e i puntini del tronco disegnati sopra (JPEG). */
export async function fotogrammiApice(video: HTMLVideoElement, analisi: Analisi, tempi: number[], lato = 640): Promise<{ img: string; w: number; h: number }[]> {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return [];
  // zoom sullo sciatore: riquadro verticale 3:4 che lo ingrandisce, così spalle e bacino si leggono bene
  const camera = creaCamera(analisi, vw, vh);
  const W = Math.round(lato * 0.75), H = lato;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  const prima = video.currentTime;
  video.pause();
  const out: { img: string; w: number; h: number }[] = [];
  for (const t of tempi) {
    await seek(video, t);
    const r = camera(t, W / H, 0.5) ?? { x: 0, y: 0, w: vw, h: vh };
    ctx.fillStyle = '#0b0f0d'; ctx.fillRect(0, 0, W, H);
    const z = Math.min(W / r.w, H / r.h);
    const ox = (W - r.w * z) / 2, oy = (H - r.h * z) / 2;
    ctx.drawImage(video, r.x, r.y, r.w, r.h, ox, oy, r.w * z, r.h * z);
    const pts = posaVicina(analisi, t);
    if (pts) disegnaPosa(ctx, pts, (q) => ({ x: ox + (q.x - r.x) * z, y: oy + (q.y - r.y) * z }), Math.max(1, W / 300));
    out.push({ img: c.toDataURL('image/jpeg', 0.82), w: W, h: H });
  }
  await seek(video, prima);
  return out;
}

/** Testo compatibile con i caratteri standard del PDF (niente emoji o simboli fuori dal latino). */
const pulito = (s: string) => s.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[^\x20-\x7E -ÿ–—·°]/g, '');

export async function creaPdf(d: DatiReferto, fotogrammi: { img: string; w: number; h: number; didascalia: string }[]): Promise<File> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  // proprietà del file: titolo e lingua li leggono anche i lettori di schermo e l'anteprima del telefono
  doc.setProperties({
    title: pulito(`Referto di carving${d.nome ? ` · ${d.nome}` : ''} · ${d.data.toLocaleDateString('it-IT')}`),
    subject: 'Analisi video della tecnica di carving',
    author: `${MAESTRO.nome}, maestro di sci`,
    creator: 'Sci Carving',
    keywords: 'sci, carving, referto, analisi video',
  });
  doc.setLanguage('it');
  doc.setDisplayMode('fullwidth', 'continuous');
  const W = 210, M = 16, L = W - 2 * M;
  let y = 0;
  const nuovaPagina = () => { doc.addPage(); y = M; };
  const spazio = (h: number) => { if (y + h > 297 - 16) nuovaPagina(); };
  const testo = (s: string, size: number, opts: { bold?: boolean; color?: [number, number, number]; x?: number; w?: number; lh?: number } = {}) => {
    doc.setFont('helvetica', opts.bold ? 'bold' : 'normal'); doc.setFontSize(size);
    doc.setTextColor(...(opts.color ?? [23, 32, 28]));
    const righe = doc.splitTextToSize(pulito(s), opts.w ?? L) as string[];
    const lh = opts.lh ?? size * 0.42;
    spazio(righe.length * lh);
    doc.text(righe, opts.x ?? M, y + lh * 0.8);
    y += righe.length * lh;
  };
  const titolo = (s: string) => { y += 4; spazio(30); // un titolo non resta da solo in fondo alla pagina
    testo(s, 13, { bold: true, color: ABETE }); doc.setDrawColor(...LINEA); doc.line(M, y + 1, W - M, y + 1); y += 4; };

  const [logo, foto] = await Promise.all([dataUrl(LOGO_BIANCO, 'image/png', 400), dataUrl(FOTO, 'image/jpeg', 1000)]);
  const quando = `${d.data.toLocaleDateString('it-IT', { day: '2-digit', month: 'long', year: 'numeric' })}, ${d.data.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`;

  // --- intestazione: il marchio di Michele ---
  doc.setFillColor(...SCURO); doc.rect(0, 0, W, 38, 'F');
  doc.setFillColor(...LARICE); doc.rect(0, 38, W, 1.2, 'F');
  let xt = M;
  if (logo) { const h = 13, w = (logo.w / logo.h) * h; doc.addImage(logo.url, 'PNG', M, 10, w, h); xt = M + w + 7; }
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(17);
  doc.text('Analisi video della sciata', xt, 16);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(200, 210, 204);
  doc.text(pulito(`con i criteri di ${MAESTRO.nome}, maestro di sci`), xt, 22.5);
  doc.setFontSize(8.5);
  doc.text(pulito(`${quando} · ${d.nome}`), xt, 28.5);
  doc.text(pulito(`livello ${d.livello} · arco ${d.arco}`), W - M, 28.5, { align: 'right' });
  y = 48;

  // --- punteggio, come lo Ski:IQ di Carv: numero grande e posizione sulla scala ---
  const valida = Number.isFinite(d.score.punti);
  doc.setFillColor(...CARTA); doc.roundedRect(M, y, L, 44, 3, 3, 'F');
  doc.setTextColor(...ROCCIA); doc.setFont('helvetica', 'bold'); doc.setFontSize(8);
  doc.text('CARVING SCORE', M + 6, y + 8);
  doc.setTextColor(...LARICE); doc.setFontSize(44);
  doc.text(valida ? String(d.score.punti) : '–', M + 6, y + 26);
  doc.setFontSize(13); doc.setTextColor(...ABETE);
  doc.text(pulito(d.score.fascia), M + 6, y + 34);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...ROCCIA);
  doc.text(pulito(`giudizio: ${giudizio7(d.score.base)}`), M + 6, y + 39.5);
  // scala 60-180 divisa nelle fasce dello Ski:IQ
  const sx = M + 58, sw = L - 64, sy = y + 22, MIN = 60, MAX = 180;
  const px = (v: number) => sx + ((Math.min(MAX, Math.max(MIN, v)) - MIN) / (MAX - MIN)) * sw;
  const fasce = [...FASCE].reverse();
  const toni: [number, number, number][] = [[226, 221, 214], [214, 205, 194], [200, 186, 168], [222, 176, 120], [194, 112, 28]];
  fasce.forEach((f, i) => {
    const x0 = px(Math.max(MIN, f.min)), x1 = px(fasce[i + 1]?.min ?? MAX);
    doc.setFillColor(...toni[i]); doc.rect(x0, sy, x1 - x0, 4, 'F');
    doc.setFontSize(6.8); doc.setTextColor(...ROCCIA);
    doc.text(pulito(f.nome), (x0 + x1) / 2, sy + 9, { align: 'center' });
  });
  [60, 100, 140, 180].forEach((v) => { doc.setFontSize(6.5); doc.text(String(v), px(v), sy - 2, { align: 'center' }); });
  if (valida) {
    const xm = px(d.score.punti);
    doc.setFillColor(...SCURO); doc.triangle(xm - 2.2, sy - 6.5, xm + 2.2, sy - 6.5, xm, sy - 0.6, 'F');
    doc.setDrawColor(...SCURO); doc.setLineWidth(0.6); doc.line(xm, sy - 1, xm, sy + 5); doc.setLineWidth(0.2);
  }
  doc.setFontSize(8); doc.setTextColor(23, 32, 28);
  doc.text(pulito(`${d.curve.length} ${d.curve.length === 1 ? 'curva' : 'curve'} · ${d.score.valido ? 'punteggio valido' : 'provvisorio: servono 4 curve'} · classifica ${d.classifica ?? 'servono 5 curve di fila'}`), sx, y + 39.5);
  y += 50;
  if (d.aff) testo(`Affidabilità ${d.aff.livello}: ${Math.floor(d.aff.misurati * 100)}% della sciata misurata (${d.aff.motivo}).`, 8.5, { bold: true, color: ABETE });
  testo('Stessa scala dello Ski:IQ di Carv: sciatore medio 100, esperto 125-140, professionista 140+. Valutazione rigorosa: il punteggio alto va meritato curva per curva.', 8, { color: ROCCIA });

  // --- punti di forza ---
  const forza = puntiDiForza(d.punti as { voce: string; gruppo: 'maestro' | 'sci'; punti: number }[]);
  if (forza.length) {
    titolo('I tuoi punti di forza');
    testo(forza.map((f) => `${f.voce} (${giudizio7(f.punti)}, ${f.punti})`).join('   ·   '), 10.5, { bold: true, color: ESITO.ok });
    y += 1;
  }

  // --- un solo focus per la prossima discesa ---
  const f = d.top[0];
  if (f) {
    y += 4;
    const righe = doc.splitTextToSize(pulito(f.consiglio ?? ''), L - 14) as string[];
    const hb = 22 + righe.length * 4.2 + (OBIETTIVI[f.voce] ? 5 : 0);
    spazio(hb + 4);
    doc.setFillColor(...CARTA); doc.roundedRect(M, y, L, hb, 3, 3, 'F');
    doc.setFillColor(...LARICE); doc.rect(M, y, 1.6, hb, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...LARICE);
    doc.text('IL TUO FOCUS PER LA PROSSIMA DISCESA', M + 7, y + 7);
    doc.setFontSize(14); doc.setTextColor(...ABETE); doc.text(pulito(f.voce), M + 7, y + 14.5);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(23, 32, 28);
    doc.text(righe, M + 7, y + 20.5, { lineHeightFactor: 1.25 });
    if (OBIETTIVI[f.voce]) { doc.setFontSize(7.8); doc.setTextColor(...ROCCIA); doc.text(pulito(`Obiettivo: ${OBIETTIVI[f.voce]}`), M + 7, y + hb - 3.5); }
    y += hb + 2;
  }

  // --- correzioni ---
  if (d.top.length > 1) {
    titolo('Poi lavora anche su');
    d.top.slice(1).forEach((g, i) => {
      spazio(12);
      testo(`${i + 1}. ${g.voce} (${g.esito})`, 10.5, { bold: true });
      if (g.consiglio) testo(g.consiglio, 9.5, { x: M + 4, w: L - 4 });
      y += 1.5;
    });
  }

  // --- criteri ---
  const barre = (voci: DatiReferto['punti']) => {
    for (const p of voci) {
      spazio(12);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(23, 32, 28);
      doc.text(pulito(p.voce), M, y + 4);
      doc.setTextColor(...ROCCIA); doc.setFontSize(8);
      doc.text(pulito(giudizio7(p.punti)), M + 52, y + 4);
      const bx = M + 80, bw = L - 80 - 12;
      doc.setFillColor(233, 238, 235); doc.roundedRect(bx, y + 1.3, bw, 3.4, 1.2, 1.2, 'F');
      if (!Number.isNaN(p.punti)) { doc.setFillColor(...colorePunti(p.punti)); doc.roundedRect(bx, y + 1.3, Math.max(2, (bw * p.punti) / 100), 3.4, 1.2, 1.2, 'F'); }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(23, 32, 28);
      doc.text(Number.isNaN(p.punti) ? '–' : String(p.punti), W - M, y + 4, { align: 'right' });
      const dv = d.variazioni?.[p.voce];
      if (dv) {
        doc.setFontSize(7); doc.setTextColor(...(dv > 0 ? ESITO.ok : ESITO['da correggere']));
        doc.text(dv > 0 ? `+${dv}` : String(dv), W - M, y + 7.6, { align: 'right' });
      }
      y += 6.5;
      if (OBIETTIVI[p.voce]) {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...ROCCIA);
        doc.text(pulito(`Obiettivo: ${OBIETTIVI[p.voce]}`), M, y + 1.2);
        y += 4.5;
      }
    }
  };
  titolo('I criteri del maestro (su 100)');
  barre(d.punti.filter((p) => p.gruppo === 'maestro'));
  titolo('Gli sci, stimati dal corpo (su 100)');
  barre(d.punti.filter((p) => p.gruppo === 'sci'));
  if (d.ritmo) testo(`Ritmo: ${d.ritmo.esito} (${d.ritmo.misura})`, 9.5);
  if (d.simm) testo(`Simmetria: ${d.simm.esito} (destra ${d.simm.destra}, sinistra ${d.simm.sinistra})`, 9.5);

  // --- curva per curva ---
  titolo('Curva per curva');
  d.curve.forEach((c, i) => {
    const gs = d.giudizi[i];
    spazio(10 + gs.length * 4.4);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.setTextColor(...ABETE);
    doc.text(pulito(`Curva ${i + 1} a ${c.lato} · apice a ${c.apice.toFixed(1)} s`), M, y + 4);
    doc.setTextColor(...LARICE);
    doc.text(pulito(`${giudizio7(d.perCurva[i])} · ${scalaCarv(d.perCurva[i])}`), W - M, y + 4, { align: 'right' });
    y += 6.5;
    for (const g of gs) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(23, 32, 28);
      doc.setFillColor(...ESITO[g.esito]); doc.circle(M + 1.5, y + 2.4, 1.1, 'F');
      doc.text(pulito(g.voce), M + 5, y + 3.2);
      doc.setTextColor(...ROCCIA); doc.text(pulito(g.misura), M + 52, y + 3.2);
      doc.setTextColor(...ESITO[g.esito]); doc.setFont('helvetica', 'bold');
      doc.text(Number.isNaN(g.punti) ? '–' : `${g.punti}`, W - M, y + 3.2, { align: 'right' });
      y += 4.4;
    }
    y += 2;
  });

  // --- fotogrammi ---
  if (fotogrammi.length) {
    titolo("I momenti chiave (apice di ogni curva)");
    testo('Puntini colorati sulle spalle: verde = in bolla, arancio = inclinate, rosso = molto inclinate. Puntini azzurri = anche. Linea tratteggiata = orizzontale di riferimento.', 8.5, { color: ROCCIA });
    y += 2;
    const col = fotogrammi[0].h > fotogrammi[0].w ? 3 : 2;
    const gap = 4, cw = (L - gap * (col - 1)) / col;
    for (let i = 0; i < fotogrammi.length; i += col) {
      const riga = fotogrammi.slice(i, i + col);
      const hRiga = Math.max(...riga.map((f) => (cw * f.h) / f.w)) + 6;
      spazio(hRiga);
      riga.forEach((f, k) => {
        const h = (cw * f.h) / f.w, x = M + k * (cw + gap);
        doc.addImage(f.img, 'JPEG', x, y, cw, h);
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...ROCCIA);
        doc.text(pulito(f.didascalia), x, y + h + 4);
      });
      y += hRiga + 2;
    }
  }

  // --- la curva migliore e la peggiore a confronto ---
  const cf = curveDaConfrontare(d.perCurva);
  if (cf && fotogrammi[cf[0]] && fotogrammi[cf[1]]) {
    const gap = 6, cw = (L - gap) / 2, f0 = fotogrammi[cf[0]];
    const h = Math.min((cw * f0.h) / f0.w, 95);
    const wi = (h * f0.w) / f0.h;
    spazio(h + 26); // titolo e fotogrammi sulla stessa pagina
    titolo('La curva migliore e la peggiore a confronto');
    cf.forEach((i, k) => {
      const x = M + k * (cw + gap);
      doc.addImage(fotogrammi[i].img, 'JPEG', x, y, wi, h);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...ABETE);
      doc.text(pulito(`${k === 0 ? 'Migliore' : 'Peggiore'}: curva ${i + 1} a ${d.curve[i].lato} · ${scalaCarv(d.perCurva[i])}`), x, y + h + 4.5);
    });
    y += h + 8;
    /** Due sagome all'apice sovrapposte (piena e tratteggiata) con il loro testo a destra. */
    const coppia = (a: Sagoma, b: Sagoma, intestazione: string, spiegazione: string) => {
      const r = riquadro([a, b]);
      const hs = 52, sc = Math.min(hs / r.h, (L * 0.45) / r.w), x0 = M + 4, ws = r.w * sc;
      spazio(hs + 6);
      const P = (p: { x: number; y: number }) => [x0 + (p.x - r.x) * sc, y + (p.y - r.y) * sc] as const;
      doc.setDrawColor(215, 220, 216); doc.setLineWidth(0.2);
      doc.line(x0, P({ x: 0, y: 0 })[1], x0 + ws, P({ x: 0, y: 0 })[1]);
      const sagoma = (s: Sagoma, col: [number, number, number], w: number, tratteggio: boolean) => {
        doc.setDrawColor(...col); doc.setLineWidth(w); doc.setLineCap('round');
        doc.setLineDashPattern(tratteggio ? [1.6, 1.3] : [], 0);
        for (const [i, j] of EDGES) if (s[i] && s[j]) { const [x1, y1] = P(s[i]), [x2, y2] = P(s[j]); doc.line(x1, y1, x2, y2); }
        if (s[0]) { const [cx, cy] = P(s[0]); doc.circle(cx, cy, 0.16 * sc, 'S'); }
      };
      sagoma(b, LARICE, 0.7, true);
      sagoma(a, ABETE, 1, false);
      doc.setLineDashPattern([], 0);
      const tx = x0 + ws + 8, tw = L - (tx - M);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(...ABETE);
      doc.text(pulito(intestazione), tx, y + 6);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...ROCCIA);
      doc.text(doc.splitTextToSize(pulito(spiegazione), tw), tx, y + 12);
      y += hs + 6;
    };
    if (d.sagome) {
      const { a, b, specchiata, l7 } = d.sagome;
      coppia(a, b, 'Le due curve sovrapposte all\'apice', `Linea piena: la migliore (curva ${cf[0] + 1}). Tratteggio: la peggiore (curva ${cf[1] + 1})${specchiata ? ', ribaltata perché è dall\'altro lato' : ''}. Le sagome sono allineate sul bacino e alla stessa altezza del busto: conta solo la postura, non la distanza. La riga grigia è l'altezza del bacino.`);
      if (l7) coppia(a, l7.s, 'La tua migliore e il Livello 7', `Linea piena: la tua curva ${cf[0] + 1}. Tratteggio: il Livello 7 (video di taratura del maestro) nella curva dallo stesso lato, arco ${l7.arco}. È un altro sciatore ripreso da un'altra angolazione: confronto indicativo, guarda la forma generale (busto, spalle, angolazione).`);
    }
    for (const x of differenzeCurve(d.giudizi[cf[0]], d.giudizi[cf[1]]).filter((x) => Number.isFinite(x.diff) && Math.abs(x.diff) >= 10).slice(0, 3)) {
      testo(`${x.voce}: ${x.a} nella migliore, ${x.b} nella peggiore.`, 9.5);
    }
    testo('Riguarda nel video queste due curve: la differenza tra le due ti dice cosa ripetere e cosa correggere.', 8.5, { color: ROCCIA });
  }

  // --- la curva migliore dall'inizio alla fine, in sequenza ---
  const sq = d.sequenza;
  if (sq && sq.foto.length === sq.momenti.length && sq.foto.length) {
    const n = sq.foto.length, gap = 3, cw = (L - gap * (n - 1)) / n, f0 = sq.foto[0];
    const h = (cw * f0.h) / f0.w;
    spazio(h + 26);
    titolo(`La curva migliore dall'inizio alla fine (curva ${sq.curva + 1} a ${d.curve[sq.curva].lato} · ${scalaCarv(d.perCurva[sq.curva])})`);
    sq.foto.forEach((f, k) => {
      const x = M + k * (cw + gap), m = sq.momenti[k];
      doc.addImage(f.img, 'JPEG', x, y, cw, h);
      doc.setFont('helvetica', m.nome === 'apice' ? 'bold' : 'normal'); doc.setFontSize(8);
      doc.setTextColor(...(m.nome === 'apice' ? ABETE : ROCCIA));
      doc.text(pulito(m.nome ? `${m.nome} · ${m.t.toFixed(1)} s` : `${m.t.toFixed(1)} s`), x, y + h + 4);
    });
    y += h + 8;
    testo('Guarda come cambiano spalle, bacino e ginocchia lungo la curva: è la tua curva da ripetere.', 8.5, { color: ROCCIA });
  }

  // --- la giornata di oggi (dallo storico sul telefono) ---
  const gg = d.giornata;
  if (gg) {
    spazio(40);
    titolo('La tua giornata');
    const dg = gg.ultima - gg.prima;
    testo(`${gg.analisi} discese analizzate oggi, la migliore ${gg.migliore}${gg.nomeMigliore ? ` (${gg.nomeMigliore})` : ''}; dalla prima di oggi ${dg > 0 ? `+${dg}` : dg}.`, 9.5);
    if (gg.su) testo(`Salito di più: ${gg.su.voce} (+${gg.su.diff}).`, 9.5);
    if (gg.giu) testo(`Sceso di più: ${gg.giu.voce} (-${Math.abs(gg.giu.diff)}).`, 9.5);
    if (gg.prossimo) testo(`Nella prossima discesa pensa a: ${gg.prossimo}.`, 9.5, { bold: true });
    y += 2;
  }

  // --- la stagione dell'allievo (dallo storico sul telefono) ---
  const st = d.stagione;
  if (st) {
    spazio(56);
    titolo(`La tua stagione ${st.nome}`);
    const diff = st.ultimo - st.primo;
    const numeri: [string, string][] = [
      [String(st.analisi), 'analisi'],
      [String(st.giorni), st.giorni === 1 ? 'giorno sulla neve' : 'giorni sulla neve'],
      [st.migliore ? String(st.migliore.score) : '–', st.migliore ? `migliore, ${new Date(st.migliore.data).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}` : 'migliore'],
      [diff > 0 ? `+${diff}` : String(diff), 'dalla prima analisi'],
    ];
    const cw4 = L / 4;
    numeri.forEach(([n, et], k) => {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor(...(k === 3 && diff >= 3 ? ESITO.ok : ABETE));
      doc.text(pulito(n), M + k * cw4, y + 8);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...ROCCIA);
      doc.text(pulito(et), M + k * cw4, y + 13);
    });
    y += 18;
    if (st.migliorati.length) testo(`Migliorati: ${st.migliorati.map((m) => `${m.voce} ${m.da} -> ${m.a}`).join(', ')}.`, 9.5);
    if (st.focus.fatti) testo(`Focus riusciti: ${st.focus.riusciti} su ${st.focus.fatti}.`, 9.5);
    y += 2;
  }

  // --- il maestro ---
  spazio(80);
  y += 6;
  doc.setFillColor(...SCURO); doc.roundedRect(M, y, L, 66, 3, 3, 'F');
  let xm = M + 7;
  if (foto) {
    const h = 54, w = Math.min(72, (foto.w / foto.h) * h);
    doc.addImage(foto.url, 'JPEG', M + 6, y + 6, w, h);
    xm = M + 6 + w + 7;
  }
  const wm = W - M - 6 - xm;
  doc.setTextColor(...LARICE); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5);
  doc.text('IL TUO MAESTRO', xm, y + 10);
  doc.setTextColor(255, 255, 255); doc.setFontSize(14); doc.text(pulito(MAESTRO.nome), xm, y + 17);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(200, 210, 204);
  doc.text(pulito(MAESTRO.ruolo), xm, y + 22.5);
  doc.setFontSize(8.3); doc.setTextColor(232, 236, 233);
  const chi = doc.splitTextToSize(pulito(MAESTRO.chi), wm) as string[];
  doc.text(chi, xm, y + 29, { lineHeightFactor: 1.35 });
  doc.setTextColor(...LARICE); doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5);
  doc.text(pulito(MAESTRO.tagline), xm, y + 60);
  y += 70;
  testo(MAESTRO.correzione, 9, { bold: true, color: ABETE });
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...LARICE);
  doc.textWithLink(`WhatsApp ${MAESTRO.whatsapp}`, M, y + 5, { url: MAESTRO.whatsappLink });
  y += 8;

  // --- piede su ogni pagina ---
  const n = doc.getNumberOfPages();
  for (let p = 1; p <= n; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...ROCCIA);
    doc.text(pulito(`${MAESTRO.nome} · maestro di sci · referto automatico (intelligenza artificiale): misure stimate dal video, dipendono dall'angolo di ripresa`), M, 290);
    doc.text(`${p}/${n}`, W - M, 290, { align: 'right' });
  }

  const giorno = d.data.toISOString().slice(0, 10);
  return new File([doc.output('blob')], `referto-michele-parisi-${giorno}.pdf`, { type: 'application/pdf' });
}

/** Scarica un file sul telefono o sul computer (su iPhone apre il foglio di condivisione se serve). */
export function scarica(file: File) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}
