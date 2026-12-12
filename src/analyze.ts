// Analisi del video: segue lo sciatore toccato dall'utente e misura ogni fotogramma.

import { bodyBox, detectIn, fotogrammaNero, loadPose, ultimoRitaglioNero, type Pose } from './pose';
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

/** Il browser mostra il video ma i fotogrammi letti sono neri: va convertito. */
export class FotogrammiNeri extends Error {}

/** Quanti secondi di sciata analizzare al massimo: bastano per 8-15 curve e tengono l'attesa sotto controllo. */
export const DURATA_MAX_S = 25;

/**
 * Grandezza minima dello sciatore (in pixel) per misurarne la postura.
 * Si guarda il lato corto del video, così un video verticale da telefono vale quanto uno orizzontale:
 * nel video di Michele dell'11/12 (verticale 1080x1920) lo sciatore lontano è alto 45-65 px e lo scheletro è ancora affidabile.
 */
export const dimMinima = (w: number, h: number) => Math.max(40, 0.045 * Math.min(w, h));

export async function analizza(
  video: HTMLVideoElement,
  tap: { x: number; y: number; t: number },
  onProgress: (p: number) => void,
  fps = 15,
  onPosa?: (pts: Pose['pts'] | null) => void, // per mostrare i puntini del tronco mentre l'analisi procede
): Promise<Analisi> {
  await loadPose();
  const w = video.videoWidth, h = video.videoHeight;
  // ritaglio direttamente dal video: niente copia del fotogramma intero (un video 4K da iPhone pesa 33 MB a fotogramma)
  // se dopo lo spostamento il fotogramma è ancora nero (Safari non l'ha ancora presentato), aspetto un po' di più
  const grab = async (t: number) => {
    await seek(video, t);
    for (let i = 0; i < 4 && (video.readyState < 2 || fotogrammaNero(video)); i++) await new Promise((r) => setTimeout(r, 120));
  };
  const box = (cx: number, cy: number, half: number) => ({ x0: cx - half, y0: cy - half, x1: cx + half, y1: cy + half });
  const minDim = Math.min(w, h);

  // 1. aggancio: provo riquadri di grandezza crescente attorno al punto toccato
  await grab(tap.t);
  if (!video.videoWidth || video.readyState < 2 || fotogrammaNero(video)) {
    // ultimo tentativo: un attimo di riproduzione senza audio sblocca la decodifica su iPhone
    video.muted = true;
    try { await video.play(); } catch { /* bloccato */ }
    video.pause();
    await grab(tap.t);
    if (!video.videoWidth || fotogrammaNero(video))
      throw new FotogrammiNeri("Il browser mostra il video nero e non riesco a leggere i fotogrammi, nemmeno dopo averlo convertito. Prova a scegliere di nuovo il video o ad aggiornare il browser.");
  }
  let prev: { cx: number; cy: number; size: number } | null = null;
  let best = Infinity;
  for (const f of [0.12, 0.2, 0.32, 0.5]) {
    const p = detectIn(video, w, h, box(tap.x, tap.y, (minDim * f) / 2 + 20));
    if (!p || visib(p) < 0.4) continue;
    const b = bodyBox(p.pts);
    const d = Math.hypot(b.cx - tap.x, b.cy - tap.y);
    if (d < b.size * 0.8 && d < best) { best = d; prev = b; }
  }
  // ritaglio nero: il browser mostra il video ma non lo lascia leggere (va convertito)
  if (!prev && ultimoRitaglioNero()) throw new FotogrammiNeri('Il browser non riesce a leggere i fotogrammi di questo video, nemmeno dopo averlo convertito. Prova a scegliere di nuovo il video o ad aggiornare il browser.');
  if (!prev) throw new Error('Non trovo lo sciatore nel punto toccato. Tocca il centro del corpo, in un momento in cui si vede bene e intero. Se nel video è molto piccolo o lontano, il programma non riesce a leggerne la postura: serve una ripresa più vicina (sciatore alto almeno un terzo dello schermo, vedi "Come filmare").');

  // 2. inseguimento in avanti dal momento toccato
  const campioni: Analisi['campioni'] = [];
  const end = Math.min(video.duration, tap.t + DURATA_MAX_S);
  let lost = 0;
  for (let t = tap.t; t < end; t += 1 / fps) {
    await grab(t);
    let found: Pose | null = null;
    const mults = lost >= 6 ? [0.9, 1.6, 2.5, 4] : [0.9, 1.6, 2.5];
    for (const m of mults) {
      const p = detectIn(video, w, h, box(prev.cx, prev.cy, prev.size * m + 20));
      if (!p || visib(p) < 0.4) continue;
      const b = bodyBox(p.pts);
      const jump = Math.hypot(b.cx - prev.cx, b.cy - prev.cy);
      const maxJump = (0.8 + lost * 0.3) * prev.size + 15;
      if (jump > maxJump || b.size < 0.4 * prev.size || b.size > 2.5 * prev.size) continue;
      found = p; prev = b; break;
    }
    if (found) lost = 0; else lost++;
    const usable = found && bodyBox(found.pts).size >= dimMinima(w, h) && visib(found) >= 0.5;
    campioni.push({ t, pose: found, m: usable ? frameMetrics(found!.pts, found!.world) : null });
    onPosa?.(found?.pts ?? null);
    onProgress((t - tap.t) / Math.max(0.001, end - tap.t));
    if (lost > fps * 2) break; // sciatore uscito dall'inquadratura per più di 2 secondi
  }
  onProgress(1);
  return { campioni, fps };
}
