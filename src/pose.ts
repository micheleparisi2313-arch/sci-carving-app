// Riconoscimento della postura con MediaPipe, interamente nel browser.

// MediaPipe si carica solo quando serve: la prima pagina dell'app resta leggera
import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import type { P2, P3 } from './metrics';

const BASE = import.meta.env.BASE_URL;

// MediaPipe prova a mandare statistiche d'uso a Google: la pagina le blocca già (privacy), ma il browser
// scriveva due errori in console a ogni analisi. Le fermo prima che partano: nessun dato esce dal telefono.
if (typeof window !== 'undefined' && window.fetch) {
  const fetchOriginale = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.startsWith('https://odml.pa.googleapis.com/')) return Promise.resolve(new Response(null, { status: 204 }));
    return fetchOriginale(input, init);
  };
}
let landmarker: PoseLandmarker | null = null;

/** Vero quando il modello è già pronto (dopo il primo uso resta in memoria finché la pagina è aperta). */
export const modelloCaricato = () => landmarker !== null;

/** Una sola preparazione del modello alla volta, anche se la chiedono più parti dell'app insieme. */
let inCorso: Promise<PoseLandmarker> | null = null;
export function loadPose(): Promise<PoseLandmarker> {
  if (landmarker) return Promise.resolve(landmarker);
  if (!inCorso) inCorso = prepara().finally(() => { inCorso = null; });
  return inCorso;
}

async function prepara(): Promise<PoseLandmarker> {
  const { FilesetResolver, PoseLandmarker } = await import('@mediapipe/tasks-vision');
  const fileset = await FilesetResolver.forVisionTasks(`${BASE}wasm`);
  const make = (delegate: 'GPU' | 'CPU') =>
    PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: `${BASE}models/pose_landmarker_full.task`, delegate },
      runningMode: 'IMAGE',
      numPoses: 1,
      minPoseDetectionConfidence: 0.3,
      minPosePresenceConfidence: 0.3,
    });
  // la scheda grafica di alcuni telefoni si blocca nel preparare il modello: dopo 12 s uso il processore
  const conTempo = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error('tempo scaduto')), ms))]);
  if (!soloCPU) {
    try {
      landmarker = await conTempo(make('GPU'), 12_000);
      return landmarker;
    } catch { soloCPU = true; }
  }
  landmarker = await make('CPU');
  return landmarker;
}

/** Dopo un errore della scheda grafica (es. app tornata in primo piano su iPhone) il modello riparte sul processore. */
let soloCPU = false;
let riavvio: Promise<PoseLandmarker> | null = null;
function riavviaSuCPU() {
  if (riavvio) return;
  soloCPU = true;
  try { landmarker?.close(); } catch { /* già chiuso */ }
  landmarker = null;
  riavvio = loadPose().finally(() => { riavvio = null; });
}
/** Dove gira il modello adesso: serve a capire la velocità sui telefoni veri. */
export function motore(): 'scheda grafica' | 'processore' {
  return soloCPU ? 'processore' : 'scheda grafica';
}

/** Aspetta che il modello sia pronto dopo un riavvio. */
export async function modelloPronto(): Promise<void> {
  if (riavvio) await riavvio.catch(() => undefined);
  if (!landmarker) await loadPose();
}

export type Box = { x0: number; y0: number; x1: number; y1: number };
export type Pose = { pts: P2[]; world: P3[] };

const crop = document.createElement('canvas');
const sonda = document.createElement('canvas');

/** true se il fotogramma attuale del video, disegnato su canvas, è tutto nero (non ancora presentato o non decodificato). */
export function fotogrammaNero(v: HTMLVideoElement): boolean {
  try {
    sonda.width = 32; sonda.height = 32;
    const ctx = sonda.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(v, 0, 0, 32, 32);
    const d = ctx.getImageData(0, 0, 32, 32).data;
    let max = 0;
    for (let i = 0; i < d.length; i += 4) max = Math.max(max, d[i], d[i + 1], d[i + 2]);
    return max < 12;
  } catch { return false; }
}

/** true se l'ultimo ritaglio passato al modello era tutto nero (fotogramma non leggibile). */
export function ultimoRitaglioNero(): boolean {
  if (!crop.width || !crop.height) return false;
  try {
    sonda.width = 32; sonda.height = 32;
    const ctx = sonda.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(crop, 0, 0, 32, 32);
    const d = ctx.getImageData(0, 0, 32, 32).data;
    for (let i = 0; i < d.length; i += 4) if (d[i] >= 12 || d[i + 1] >= 12 || d[i + 2] >= 12) return false;
    return true;
  } catch { return false; }
}

/** Cerca la postura dentro un riquadro del fotogramma, ingrandito a `size` pixel. */
export function detectIn(src: CanvasImageSource, w: number, h: number, box: Box, size = 384): Pose | null {
  const x0 = Math.max(0, Math.floor(box.x0)), y0 = Math.max(0, Math.floor(box.y0));
  const x1 = Math.min(w, Math.ceil(box.x1)), y1 = Math.min(h, Math.ceil(box.y1));
  const bw = x1 - x0, bh = y1 - y0;
  if (bw < 8 || bh < 8) return null;
  const s = size / Math.max(bw, bh);
  // la tela si ridimensiona solo se cambia misura (ridimensionarla la svuota e la rialloca)
  const cw = Math.round(bw * s), chh = Math.round(bh * s);
  if (crop.width !== cw || crop.height !== chh) { crop.width = cw; crop.height = chh; }
  const ctx = crop.getContext('2d')!;
  ctx.drawImage(src, x0, y0, bw, bh, 0, 0, crop.width, crop.height);
  if (!landmarker) return null;
  let r: ReturnType<PoseLandmarker['detect']>;
  try { r = landmarker.detect(crop); } catch { riavviaSuCPU(); return null; }
  if (!r.landmarks.length) return null;
  const pts = r.landmarks[0].map((p) => ({ x: x0 + p.x * bw, y: y0 + p.y * bh, v: p.visibility ?? 0 }));
  const world = r.worldLandmarks[0].map((p) => ({ x: p.x, y: p.y, z: p.z }));
  return { pts, world };
}

export function bodyBox(pts: P2[]): { cx: number; cy: number; size: number } {
  const body = pts.slice(11, 29);
  const xs = body.map((p) => p.x), ys = body.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, size: Math.max(x1 - x0, y1 - y0) };
}

/** Colore medio del busto (tra spalle e anche): serve a riconoscere lo sciatore scelto e a non saltare su un altro. */
export function coloreBusto(src: CanvasImageSource, pts: P2[]): [number, number, number] | null {
  const xs = [11, 12, 23, 24].map((i) => pts[i].x), ys = [11, 12, 23, 24].map((i) => pts[i].y);
  let x0 = Math.min(...xs), x1 = Math.max(...xs);
  const y0 = Math.min(...ys), y1 = Math.max(...ys);
  // busto visto di lato: le spalle sono quasi sovrapposte, allargo un po' il riquadro
  const minW = (y1 - y0) * 0.35;
  if (x1 - x0 < minW) { const c = (x0 + x1) / 2; x0 = c - minW / 2; x1 = c + minW / 2; }
  // solo la parte centrale, per non prendere la neve ai bordi
  const bx = x0 + (x1 - x0) * 0.2, by = y0 + (y1 - y0) * 0.15, bw = (x1 - x0) * 0.6, bh = (y1 - y0) * 0.7;
  if (!(bw >= 2 && bh >= 2)) return null;
  try {
    sonda.width = 6; sonda.height = 6;
    const ctx = sonda.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(src, bx, by, bw, bh, 0, 0, 6, 6);
    const d = ctx.getImageData(0, 0, 6, 6).data;
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const n = d.length / 4;
    return [r / n, g / n, b / n];
  } catch { return null; }
}

/** Differenza tra due colori del busto (0 = uguali, ~1 = molto diversi), poco sensibile a luce e ombra. */
export function diffColore(a: [number, number, number], b: [number, number, number]): number {
  const la = a[0] + a[1] + a[2] + 30, lb = b[0] + b[1] + b[2] + 30;
  // tinta: proporzioni tra rosso, verde e blu (non cambia con l'ombra)
  const tinta = Math.hypot(a[0] / la - b[0] / lb, a[1] / la - b[1] / lb, a[2] / la - b[2] / lb) * 4;
  // luminosità: rapporto, così nero e bianco restano diversi ma l'ombra pesa poco
  const luce = Math.abs(Math.log(la / lb)) / 1.5;
  return Math.max(tinta, luce);
}

export const EDGES: [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27],
  [24, 26], [26, 28], [27, 29], [29, 31], [27, 31], [28, 30], [30, 32], [28, 32],
];
