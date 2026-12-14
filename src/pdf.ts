// Referto PDF dell'analisi, creato interamente sul telefono (nessun caricamento, nessun costo).
// Contiene punteggio, correzioni, criteri, curva per curva e i fotogrammi all'apice con i puntini del tronco.

import type { Analisi } from './analyze';
import { disegnaPosa, posaVicina } from './overlay';
import { creaCamera } from './zoom';
import { giudizio7, scalaCarv, type Curva, type Esito, type Giudizio } from './rules';

export type DatiReferto = {
  nome: string;
  data: Date;
  livello: string;
  arco: string;
  score: { punti: number; base: number; fascia: string; valido: boolean };
  classifica: number | null;
  curve: Curva[];
  perCurva: number[];
  giudizi: Giudizio[][];
  punti: { voce: string; gruppo: string; punti: number }[];
  top: Giudizio[];
  ritmo: Giudizio | null;
  simm: { destra: number; sinistra: number; esito: Esito } | null;
};

const ABETE: [number, number, number] = [30, 58, 47];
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
  const titolo = (s: string) => { y += 4; spazio(14); testo(s, 13, { bold: true, color: ABETE }); doc.setDrawColor(...LINEA); doc.line(M, y + 1, W - M, y + 1); y += 4; };

  // --- intestazione ---
  doc.setFillColor(...ABETE); doc.rect(0, 0, W, 34, 'F');
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(20);
  doc.text('Sci Carving', M, 15);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  doc.text(pulito(`Referto dell'analisi · ${d.data.toLocaleDateString('it-IT', { day: '2-digit', month: 'long', year: 'numeric' })} ${d.data.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`), M, 23);
  doc.text(pulito(`${d.nome} · livello ${d.livello} · arco ${d.arco}`), M, 29);
  y = 44;

  // --- punteggio ---
  doc.setTextColor(...LARICE); doc.setFont('helvetica', 'bold'); doc.setFontSize(40);
  doc.text(String(Number.isFinite(d.score.punti) ? d.score.punti : '–'), M, y + 12);
  const x2 = M + 42;
  doc.setFontSize(9); doc.setFont('helvetica', 'normal'); doc.setTextColor(...ROCCIA);
  doc.text('CARVING SCORE · SCALA CARV SKI:IQ', x2, y + 1);
  doc.setFontSize(15); doc.setFont('helvetica', 'bold'); doc.setTextColor(...ABETE);
  doc.text(pulito(`${giudizio7(d.score.base)} · ${d.score.fascia}`), x2, y + 8);
  doc.setFontSize(10); doc.setFont('helvetica', 'normal'); doc.setTextColor(23, 32, 28);
  doc.text(pulito(`${d.curve.length} ${d.curve.length === 1 ? 'curva' : 'curve'} · ${d.score.valido ? 'punteggio valido' : 'provvisorio: servono 4 curve'}` +
    ` · classifica ${d.classifica ?? 'servono 5 curve di fila'}`), x2, y + 14);
  y += 22;
  testo('Scala dello Ski:IQ di Carv: sciatore medio 100, esperto 125-140, professionista 140+. Valutazione rigorosa: il punteggio alto va meritato curva per curva.', 8.5, { color: ROCCIA });

  // --- correzioni ---
  if (d.top.length) {
    titolo('Su cosa lavorare');
    d.top.forEach((g, i) => {
      spazio(12);
      testo(`${i + 1}. ${g.voce} (${g.esito})`, 10.5, { bold: true });
      if (g.consiglio) testo(g.consiglio, 9.5, { x: M + 4, w: L - 4 });
      y += 1.5;
    });
  }

  // --- criteri ---
  const barre = (voci: DatiReferto['punti']) => {
    for (const p of voci) {
      spazio(7);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(23, 32, 28);
      doc.text(pulito(p.voce), M, y + 4);
      doc.setTextColor(...ROCCIA); doc.setFontSize(8);
      doc.text(pulito(giudizio7(p.punti)), M + 52, y + 4);
      const bx = M + 80, bw = L - 80 - 12;
      doc.setFillColor(233, 238, 235); doc.roundedRect(bx, y + 1.3, bw, 3.4, 1.2, 1.2, 'F');
      if (!Number.isNaN(p.punti)) { doc.setFillColor(...colorePunti(p.punti)); doc.roundedRect(bx, y + 1.3, Math.max(2, (bw * p.punti) / 100), 3.4, 1.2, 1.2, 'F'); }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(23, 32, 28);
      doc.text(Number.isNaN(p.punti) ? '–' : String(p.punti), W - M, y + 4, { align: 'right' });
      y += 6.5;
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

  // --- piede su ogni pagina ---
  const n = doc.getNumberOfPages();
  for (let p = 1; p <= n; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...ROCCIA);
    doc.text(pulito("Prototipo Sci Carving · misure stimate dal video, dipendono dall'angolo di ripresa · analisi fatta sul telefono"), M, 290);
    doc.text(`${p}/${n}`, W - M, 290, { align: 'right' });
  }

  const giorno = d.data.toISOString().slice(0, 10);
  return new File([doc.output('blob')], `referto-sci-carving-${giorno}.pdf`, { type: 'application/pdf' });
}

/** Scarica un file sul telefono o sul computer (su iPhone apre il foglio di condivisione se serve). */
export function scarica(file: File) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}
