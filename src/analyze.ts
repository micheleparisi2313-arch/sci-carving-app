// Analisi del video: segue lo sciatore toccato dall'utente e misura ogni fotogramma.
//
// 13/12/2026 (Michele: "più veloce, più semplice, la scelta dello sciatore deve funzionare"):
// - i fotogrammi si leggono in sequenza dal file (decoder del telefono) invece di saltare nel video a ogni fotogramma;
//   se il telefono non lo permette, si torna al vecchio metodo (spostarsi nel video).
// - l'inseguimento prevede dove va lo sciatore (velocità), ne ricorda la grandezza in modo stabile e il colore del busto:
//   non si perde quando lo sciatore si sposta veloce e non salta su un'altra persona.

import { bodyBox, coloreBusto, detectIn, diffColore, fotogrammaNero, loadPose, modelloPronto, ultimoRitaglioNero, type Pose } from './pose';
import { frameMetrics } from './metrics';
import type { Campione } from './turns';

export type Analisi = { campioni: (Campione & { pose: Pose | null })[]; fps: number };

const KEY = [11, 12, 23, 24, 25, 26, 27, 28];
const visib = (p: Pose) => KEY.reduce((s, i) => s + p.pts[i].v, 0) / KEY.length;

// iPhone/iPad (qualsiasi browser, sono tutti WebKit) e Safari su Mac
const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
const WEBKIT = /iPad|iPhone|iPod/.test(ua) || (/Safari\//.test(ua) && !/Chrome|Chromium|Android|Edg\//.test(ua));

function seek(video: HTMLVideoElement, t: number): Promise<void> {
  // Safari a volte non manda "seeked" (stesso istante, video non ancora caricato): non restare bloccati.
  return new Promise((res) => {
    if (Math.abs(video.currentTime - t) < 1e-4 && video.readyState >= 2) return res();
    let fatto = false;
    const done = () => { if (fatto) return; fatto = true; clearTimeout(timer); res(); };
    const timer = setTimeout(done, 2000);
    // Safari su iPhone segnala "seeked" prima di avere il nuovo fotogramma pronto per il canvas:
    // aspetto che il fotogramma venga davvero presentato (con un tetto di tempo).
    const v = video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
    const onSeeked = () => {
      if (!WEBKIT || !v.requestVideoFrameCallback) return done();
      v.requestVideoFrameCallback(() => done());
      setTimeout(done, 150);
    };
    video.addEventListener('seeked', onSeeked, { once: true });
    video.currentTime = t;
  });
}

/** Porta il video all'istante t e aspetta che il fotogramma sia davvero leggibile. */
async function grab(video: HTMLVideoElement, t: number) {
  await seek(video, t);
  for (let i = 0; i < 4 && (video.readyState < 2 || fotogrammaNero(video)); i++) await new Promise((r) => setTimeout(r, 120));
}

/** Il browser mostra il video ma i fotogrammi letti sono neri: va convertito. */
export class FotogrammiNeri extends Error {}

/** Quanti secondi di sciata analizzare al massimo: bastano per 8-15 curve e tengono l'attesa sotto controllo. */
export const DURATA_MAX_S = 20;
/** Durata massima di un video da convertire sul telefono (iPhone HEVC/HDR), in secondi. */
export const DURATA_MAX_CONVERSIONE_S = 90;

/** Fotogrammi analizzati al secondo: 15 bastano anche per l'arco corto (una curva = 8-10 fotogrammi). */
export const FPS = 15;

/**
 * Grandezza minima dello sciatore (in pixel) per misurarne la postura.
 * Si guarda il lato corto del video, così un video verticale da telefono vale quanto uno orizzontale:
 * nel video di Michele dell'11/12 (verticale 1080x1920) lo sciatore lontano è alto 45-65 px e lo scheletro è ancora affidabile.
 */
export const dimMinima = (w: number, h: number) => Math.max(40, 0.045 * Math.min(w, h));

/** Lato lungo massimo dei fotogrammi letti dal file: un 4K dell'iPhone viene ridotto, lo sciatore resta nitido. */
const LATO_MAX = 1920;

type Sciatore = { pose: Pose; cx: number; cy: number; size: number; colore: [number, number, number] | null };

/** Oltre questa differenza di colore del busto è un'altra persona (stesso sciatore: 0,3-0,7; nero/rosso: oltre 1). */
const SOGLIA_COLORE = 0.85;

const quadrato = (cx: number, cy: number, half: number) => ({ x0: cx - half, y0: cy - half, x1: cx + half, y1: cy + half });

/**
 * Cerca lo sciatore attorno al punto toccato, nel fotogramma `src` (coordinate del video).
 * Prova riquadri di grandezza crescente e tiene la persona più vicina al tocco.
 */
export function trovaSciatore(src: CanvasImageSource, w: number, h: number, tap: { x: number; y: number }): Sciatore | null {
  const minDim = Math.min(w, h);
  let best: Sciatore | null = null, bestD = Infinity;
  for (const f of [0.1, 0.16, 0.25, 0.38, 0.55]) {
    const p = detectIn(src, w, h, quadrato(tap.x, tap.y, (minDim * f) / 2 + 20));
    if (!p || visib(p) < 0.4) continue;
    const b = bodyBox(p.pts);
    const d = Math.hypot(b.cx - tap.x, b.cy - tap.y);
    // il tocco deve cadere sulla persona trovata (o appena fuori): così non si aggancia chi sta lì vicino
    if (d < b.size * 0.75 && d < bestD) { bestD = d; best = { pose: p, ...b, colore: coloreBusto(src, p.pts) }; }
    // trovato bene e con un riquadro già comodo: inutile provare quelli più grandi
    if (best && bestD < best.size * 0.35 && b.size < minDim * f * 0.8) break;
  }
  return best;
}

/** Messaggio quando il tocco non cade su uno sciatore riconoscibile. */
export const MSG_NON_TROVATO = 'Non trovo lo sciatore nel punto toccato. Tocca il centro del corpo, in un momento in cui si vede bene e intero. Se nel video è molto piccolo o lontano, il programma non riesce a leggerne la postura: serve una ripresa più vicina (sciatore alto almeno un terzo dello schermo, vedi "Come filmare").';

/** Fotogrammi letti in sequenza dal file con il decoder del telefono (WebCodecs, tramite Mediabunny). */
async function* dalFile(file: Blob, tempi: number[], cw: number, ch: number): AsyncGenerator<CanvasImageSource | null> {
  const mb = await import('mediabunny');
  const input = new mb.Input({ formats: mb.ALL_FORMATS, source: new mb.BlobSource(file) });
  try {
    const traccia = await input.getPrimaryVideoTrack();
    if (!traccia || !(await traccia.canDecode())) throw new Error('decoder non disponibile');
    const sink = new mb.CanvasSink(traccia, { width: cw, height: ch, fit: 'fill', poolSize: 3 });
    for await (const c of sink.canvasesAtTimestamps(tempi)) yield c?.canvas ?? null;
  } finally {
    input.dispose();
  }
}

/** Vecchio metodo: sposta il video a ogni fotogramma (più lento, ma funziona ovunque). */
async function* dalVideo(video: HTMLVideoElement, tempi: number[]): AsyncGenerator<CanvasImageSource | null> {
  for (const t of tempi) { await grab(video, t); yield video; }
}

/** Michele 14/12: "il video tante volte rimane fermo". Se il decoder del telefono non dà il fotogramma entro questo tempo,
 *  la lettura dal file si abbandona e si continua spostando il video (più lento ma non si blocca). */
export const ATTESA_FOTOGRAMMA_MS = 8000;

/** L'analisi è stata annullata dall'utente. */
export class Annullata extends Error {}

type Fonte = AsyncGenerator<CanvasImageSource | null>;
/** Prossimo fotogramma, oppure 'scaduto' se il decoder non risponde in tempo. */
async function prossimo(it: Fonte, ms: number): Promise<IteratorResult<CanvasImageSource | null> | 'scaduto'> {
  let timer = 0;
  const scade = new Promise<'scaduto'>((r) => { timer = window.setTimeout(() => r('scaduto'), ms); });
  try { return await Promise.race([it.next(), scade]); } finally { clearTimeout(timer); }
}

/** Apre la lettura dei fotogrammi: prima dal file, se non va (o i fotogrammi sono neri) dal video. */
async function apriFotogrammi(video: HTMLVideoElement, file: Blob | null, tempi: number[], cw: number, ch: number) {
  if (file && typeof VideoDecoder !== 'undefined') {
    const it = dalFile(file, tempi, cw, ch);
    try {
      const primo = await prossimo(it, ATTESA_FOTOGRAMMA_MS * 2);
      if (primo !== 'scaduto') {
        const c = primo.value as HTMLCanvasElement | null | undefined;
        if (!primo.done && c && !canvasNero(c)) return { it, primo: c, metodo: 'file' as const, k: cw / video.videoWidth };
      }
    } catch { /* il telefono non sa leggere il file così: uso il video */ }
    void it.return(null).catch(() => undefined); // senza aspettare: un decoder bloccato non deve bloccare anche noi
  }
  const it = dalVideo(video, tempi);
  const primo = (await it.next()).value ?? null;
  return { it, primo, metodo: 'video' as const, k: 1 };
}

function canvasNero(c: HTMLCanvasElement): boolean {
  try {
    const s = document.createElement('canvas'); s.width = 16; s.height = 16;
    const ctx = s.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(c, 0, 0, 16, 16);
    const d = ctx.getImageData(0, 0, 16, 16).data;
    for (let i = 0; i < d.length; i += 4) if (d[i] >= 12 || d[i + 1] >= 12 || d[i + 2] >= 12) return false;
    return true;
  } catch { return false; }
}

/**
 * Il fotogramma è affidabile per le misure? Scarta le letture sbagliate che falsavano i punteggi
 * (Michele 14/12: "i punteggi devono essere corretti"):
 * - corpo tagliato dal bordo del video (sciatore che esce o passa vicino alla telecamera);
 * - proporzioni impossibili: busto lungo quanto o più delle gambe (gambe "accartocciate" dal modello) o busto quasi nullo.
 */
export function plausibile(p: Pose['pts'], w: number, h: number): boolean {
  const m = 0.01 * Math.min(w, h);
  for (let i = 11; i <= 28; i++) if (p[i].x < m || p[i].y < m || p[i].x > w - m || p[i].y > h - m) return false;
  const mid = (i: number, j: number) => ({ x: (p[i].x + p[j].x) / 2, y: (p[i].y + p[j].y) / 2 });
  const sp = mid(11, 12), an = mid(23, 24), ca = mid(27, 28);
  const busto = Math.hypot(sp.x - an.x, sp.y - an.y), gambe = Math.hypot(an.x - ca.x, an.y - ca.y);
  const r = busto / Math.max(1e-6, gambe);
  return r >= 0.25 && r <= 1.5;
}

/** Fotogramma del video riportato alla grandezza dei fotogrammi letti dal file (quando si cambia metodo a metà). */
const tela = typeof document === 'undefined' ? null : document.createElement('canvas');
function ridimensiona(src: CanvasImageSource | null, W: number, H: number): CanvasImageSource | null {
  if (!src || !tela) return src;
  if (tela.width !== W || tela.height !== H) { tela.width = W; tela.height = H; }
  tela.getContext('2d')!.drawImage(src, 0, 0, W, H);
  return tela;
}

/** Impronta 12x12 del fotogramma: serve a capire se il decoder sta ripetendo la stessa immagine. */
const piccola = typeof document === 'undefined' ? null : document.createElement('canvas');
function impronta(src: CanvasImageSource): Uint8ClampedArray | null {
  if (!piccola) return null;
  try {
    piccola.width = 12; piccola.height = 12;
    const ctx = piccola.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(src, 0, 0, 12, 12);
    return ctx.getImageData(0, 0, 12, 12).data.slice();
  } catch { return null; }
}
const uguali = (a: Uint8ClampedArray, b: Uint8ClampedArray) => { for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) return false; return true; };

const scalaPose = (p: Pose, k: number): Pose => (k === 1 ? p : { pts: p.pts.map((q) => ({ x: q.x / k, y: q.y / k, v: q.v })), world: p.world });

export async function analizza(
  video: HTMLVideoElement,
  tap: { x: number; y: number; t: number },
  onProgress: (p: number) => void,
  opzioni: { file?: Blob | null; fps?: number; onPosa?: (pts: Pose['pts'] | null, t: number) => void; onMetodo?: (m: 'file' | 'video') => void; annulla?: AbortSignal } = {},
): Promise<Analisi> {
  const fps = opzioni.fps ?? FPS;
  await loadPose();
  const w = video.videoWidth, h = video.videoHeight;
  const k = Math.min(1, LATO_MAX / Math.max(w, h));
  const cw = Math.round(w * k), ch = Math.round(h * k);
  const end = Math.min(video.duration || tap.t + DURATA_MAX_S, tap.t + DURATA_MAX_S);
  const tempi: number[] = [];
  for (let t = tap.t; t < end; t += 1 / fps) tempi.push(t);

  // 1. aggancio sul fotogramma toccato
  const sorg = await apriFotogrammi(video, opzioni.file ?? null, tempi, cw, ch);
  opzioni.onMetodo?.(sorg.metodo);
  const K = sorg.k; // scala tra coordinate del video e del fotogramma letto
  const W = Math.round(w * K), H = Math.round(h * K);
  if (sorg.metodo === 'video' && (!video.videoWidth || video.readyState < 2 || fotogrammaNero(video))) {
    // ultimo tentativo: un attimo di riproduzione senza audio sblocca la decodifica su iPhone
    video.muted = true;
    try { await video.play(); } catch { /* bloccato */ }
    video.pause();
    await grab(video, tap.t);
    if (!video.videoWidth || fotogrammaNero(video))
      throw new FotogrammiNeri("Il browser mostra il video nero e non riesco a leggere i fotogrammi, nemmeno dopo averlo convertito. Prova a scegliere di nuovo il video o ad aggiornare il browser.");
  }
  if (!sorg.primo) throw new Error(MSG_NON_TROVATO);
  const scelto = trovaSciatore(sorg.primo, W, H, { x: tap.x * K, y: tap.y * K });
  if (!scelto && ultimoRitaglioNero()) throw new FotogrammiNeri('Il browser non riesce a leggere i fotogrammi di questo video, nemmeno dopo averlo convertito. Prova a scegliere di nuovo il video o ad aggiornare il browser.');
  if (!scelto) { await sorg.it.return(null).catch(() => undefined); throw new Error(MSG_NON_TROVATO); }

  // 2. inseguimento in avanti dal momento toccato
  let cx = scelto.cx, cy = scelto.cy, size = scelto.size, vx = 0, vy = 0;
  const colore = scelto.colore ? [...scelto.colore] as [number, number, number] : null;
  const campioni: Analisi['campioni'] = [];
  let lost = 0;
  let metodo = sorg.metodo;
  let vuoti = 0; // fotogrammi vuoti di fila dal file
  let ripetuti = 0, ultimaFirma: Uint8ClampedArray | null = null;
  const minimo = dimMinima(w, h);
  const misura = (t: number, pose: Pose | null) => {
    const usable = pose && bodyBox(pose.pts).size >= minimo && visib(pose) >= 0.5 && plausibile(pose.pts, w, h);
    campioni.push({ t, pose, m: usable ? frameMetrics(pose.pts, pose.world) : null });
    // lettura dal file: il video sullo schermo resta fermo, lo sposto ogni tanto per mostrare a che punto è l'analisi
    if (metodo === 'file' && campioni.length % 4 === 1) { try { video.currentTime = t; } catch { /* non importa */ } }
    opzioni.onPosa?.(pose?.pts ?? null, t);
  };
  misura(tempi[0], scalaPose(scelto.pose, K));

  let i = 1;
  let it: Fonte = sorg.it;
  let scala = 1; // il metodo "video" legge i fotogrammi alla grandezza del video: riporto le coordinate a quelle del file
  try {
    while (i < tempi.length) {
      if (opzioni.annulla?.aborted) throw new Annullata('Analisi annullata.');
      const r = await prossimo(it, ATTESA_FOTOGRAMMA_MS);
      // il file non dà più fotogrammi buoni (decoder bloccato, fotogrammi vuoti o finiti prima del tempo):
      // continuo spostando il video, dal fotogramma dove si era fermato, invece di chiudere l'analisi a metà
      if (r !== 'scaduto' && metodo === 'file') vuoti = r.done || !r.value ? vuoti + 1 : 0;
      if (r === 'scaduto' || (metodo === 'file' && (r.done || vuoti >= 4))) {
        if (metodo === 'video') break;
        vuoti = 0;
        void it.return(null).catch(() => undefined);
        it = dalVideo(video, tempi.slice(i));
        console.info('[analisi] il decoder non risponde: continuo spostando il video');
        scala = K; metodo = 'video';
        opzioni.onMetodo?.('video');
        continue;
      }
      if (r.done) break;
      const src = scala === 1 ? r.value : ridimensiona(r.value, W, H);
      const t = tempi[i++];
      await modelloPronto();
      onProgress((t - tap.t) / Math.max(0.001, end - tap.t));
      let found: Pose | null = null;
      if (src) {
        // dove dovrebbe essere ora, a velocità costante
        const n = lost + 1;
        const px = cx + vx * n, py = cy + vy * n;
        // quando è perso provo pochi riquadri, più larghi: ogni tentativo costa quanto un fotogramma
        const mults = lost === 0 ? [1, 0.7, 1.8] : lost < 4 ? [1.6, 2.8] : [3];
        for (const m of mults) {
          const p = detectIn(src, W, H, quadrato(px, py, size * m + 20));
          if (!p || visib(p) < 0.4) continue;
          const b = bodyBox(p.pts);
          const scarto = Math.hypot(b.cx - px, b.cy - py);
          if (scarto > (0.6 + 0.4 * lost) * size + 20) continue;
          if (b.size < 0.5 * size || b.size > 2 * size) continue;
          // deve essere lo stesso sciatore: stesso colore del busto (con altre persone vicine il modello può prendere quella sbagliata)
          // (il colore cambia un po' con la posa e la luce: si scartano solo colori ben diversi, es. giacca nera / rossa)
          const c = coloreBusto(src, p.pts);
          if (colore && c && diffColore(c, colore) > SOGLIA_COLORE) continue;
          // sciatore ben agganciato: aggiorno piano il colore di riferimento
          if (colore && c && lost === 0 && m === 1) for (let j = 0; j < 3; j++) colore[j] = 0.9 * colore[j] + 0.1 * c[j];
          found = p;
          vx = 0.5 * vx + 0.5 * ((b.cx - cx) / n); vy = 0.5 * vy + 0.5 * ((b.cy - cy) / n);
          cx = b.cx; cy = b.cy;
          // grandezza stabile: un fotogramma letto male (gambe tagliate) non deve stringere il riquadro
          size = 0.7 * size + 0.3 * b.size;
          break;
        }
      }
      if (found) lost = 0;
      else { lost++; vx *= 0.85; vy *= 0.85; }
      misura(t, found ? scalaPose(found, K) : null);
      // fotogramma "congelato": il decoder ripete sempre la stessa immagine (stessa identica postura, impossibile
      // in una sciata). Tolgo quei fotogrammi e li rileggo spostando il video.
      const firma = metodo === 'file' && src ? impronta(src) : null;
      ripetuti = firma && ultimaFirma && uguali(firma, ultimaFirma) ? ripetuti + 1 : 0;
      ultimaFirma = firma;
      if (ripetuti >= 3) {
        campioni.splice(campioni.length - ripetuti);
        i -= ripetuti; ripetuti = 0; ultimaFirma = null;
        void it.return(null).catch(() => undefined);
        it = dalVideo(video, tempi.slice(i));
        console.info('[analisi] il decoder ripete lo stesso fotogramma: continuo spostando il video');
        scala = K; metodo = 'video';
        opzioni.onMetodo?.('video');
      }
      // sciatore uscito dall'inquadratura o coperto per più di 1,2 s: dopo, chi si ritrova spesso è un'altra persona
      if (lost > fps * 1.2) break;
    }
  } finally {
    void it.return(null).catch(() => undefined);
  }
  onProgress(1);
  return { campioni, fps };
}
