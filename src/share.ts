// Crea una clip verticale da condividere: video, scheletro, Carving Score e nome dell'app.

import type { Analisi } from './analyze';
import { disegnaPosa, pannello, posaVicina } from './overlay';
import type { Curva, Giudizio } from './rules';
import type { Camera } from './zoom';

/** Per il video analizzato: i giudizi di ogni curva, mostrati nel riquadro mentre la curva scorre. */
export type DatiCurve = { curve: Curva[]; perCurva: number[]; giudizi: Giudizio[][] };

function pickMime(): string {
  const options = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  return options.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) ?? '';
}

export async function creaClip(
  video: HTMLVideoElement,
  analisi: Analisi,
  titolo: string,
  sottotitolo: string,
  onProgress: (p: number) => void,
  dati?: DatiCurve,
  nomeFile = 'sci-carving',
  camera?: Camera | null, // zoom sullo sciatore: video verticale 720x1280 che lo segue ingrandito
): Promise<File> {
  const mime = pickMime();
  if (!mime) throw new Error('Questo browser non può registrare la clip. Prova con Chrome o Safari aggiornati.');
  const vw = video.videoWidth, vh = video.videoHeight;
  // video orizzontale con i giudizi: il riquadro va in una banda sotto il video, così non copre la sciata
  const orizzontale = !camera && !!dati && vw > vh;
  const scale = Math.min(1, (orizzontale ? 960 : 720) / vw);
  const W = camera ? 720 : Math.round(vw * scale), Hv = camera ? 1280 : Math.round(vh * scale);
  const k = Math.max(1, Math.min(W, Hv) / 400); // scala di spessori e scritte rispetto allo schermo del telefono
  const righe = dati ? Math.max(0, ...dati.giudizi.map((g) => g.filter((x) => x.esito !== 'non valutabile').length)) : 0;
  const banda = orizzontale ? Math.round((46 + righe * 19 + 20) * k) : 0;
  const H = Hv + banda + ((Hv + banda) % 2); // dimensioni pari: le richiede il codificatore H.264
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const t0 = analisi.campioni[0]?.t ?? 0;
  const t1 = analisi.campioni[analisi.campioni.length - 1]?.t ?? video.duration;

  const stream = canvas.captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const stopped = new Promise<void>((r) => (rec.onstop = () => r()));

  const fs = Math.round(Math.min(W, Hv) / 16);
  const draw = () => {
    if (banda) { ctx.fillStyle = '#0f1714'; ctx.fillRect(0, Hv, W, banda); }
    const t = video.currentTime;
    const r = camera?.(t, W / Hv, 0.32);
    let mappa = (q: { x: number; y: number }) => ({ x: q.x * scale, y: q.y * scale });
    if (r) {
      ctx.drawImage(video, r.x, r.y, r.w, r.h, 0, 0, W, Hv);
      const z = W / r.w;
      mappa = (q) => ({ x: (q.x - r.x) * z, y: (q.y - r.y) * z });
    } else if (camera) {
      // nessuna posizione dello sciatore: tutto il video, al centro del riquadro verticale
      ctx.fillStyle = '#0b0f0d'; ctx.fillRect(0, 0, W, Hv);
      const s = Math.min(W / vw, Hv / vh);
      ctx.drawImage(video, (W - vw * s) / 2, (Hv - vh * s) / 2, vw * s, vh * s);
      mappa = (q) => ({ x: (W - vw * s) / 2 + q.x * s, y: (Hv - vh * s) / 2 + q.y * s });
    } else ctx.drawImage(video, 0, 0, W, Hv);
    // i puntini dell'allineamento del tronco, sempre
    const pts = posaVicina(analisi, t);
    if (pts) disegnaPosa(ctx, pts, mappa, k);
    if (dati) {
      const i = dati.curve.findIndex((c) => t >= c.inizio - 0.15 && t <= c.fine + 0.15);
      if (i >= 0 && orizzontale) {
        ctx.save(); ctx.translate(0, Hv); ctx.scale(k, k);
        pannello(ctx, W / k, banda / k, 0, false, i, dati.curve[i].lato, dati.perCurva[i], dati.giudizi[i]);
        ctx.restore();
      } else if (i >= 0) {
        const sotto = pts ? mappa({ x: 0, y: (pts[23].y + pts[24].y) / 2 }).y < Hv / 2 : false;
        ctx.save(); ctx.scale(k, k);
        // il riquadro dei giudizi sta sotto il titolo, dal lato opposto allo sciatore
        ctx.translate(0, sotto ? 0 : (fs * 3.2) / k);
        pannello(ctx, W / k, Hv / k - (sotto ? 0 : (fs * 3.2) / k), 0, sotto, i, dati.curve[i].lato, dati.perCurva[i], dati.giudizi[i]);
        ctx.restore();
      }
    }
    const g = ctx.createLinearGradient(0, 0, 0, fs * 3.4);
    g.addColorStop(0, 'rgba(0,0,0,.65)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, fs * 3.4);
    ctx.fillStyle = '#fff'; ctx.font = `700 ${fs}px system-ui, sans-serif`; ctx.fillText(titolo, fs * 0.6, fs * 1.4);
    ctx.font = `500 ${Math.round(fs * 0.6)}px system-ui, sans-serif`; ctx.fillText(sottotitolo, fs * 0.6, fs * 2.3);
    ctx.font = `600 ${Math.round(fs * 0.55)}px system-ui, sans-serif`; ctx.textAlign = 'right';
    ctx.fillText('Sci Carving', W - fs * 0.6, H - fs * 0.6); ctx.textAlign = 'left';
  };

  video.pause();
  await new Promise<void>((r) => { video.addEventListener('seeked', () => r(), { once: true }); video.currentTime = t0; });
  draw();
  rec.start(250);
  await video.play();
  await new Promise<void>((resolve) => {
    const tick = () => {
      draw();
      onProgress((video.currentTime - t0) / Math.max(0.01, t1 - t0));
      if (video.currentTime >= t1 || video.ended) { video.pause(); resolve(); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  rec.stop();
  await stopped;
  onProgress(1);
  const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm';
  return new File(chunks, `${nomeFile}.${ext}`, { type: mime.split(';')[0] });
}

/** Condivide la clip (WhatsApp, Instagram...) o, se non si può, la scarica. */
export async function condividi(file: File): Promise<'condivisa' | 'scaricata'> {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], title: 'La mia sciata', text: 'Il mio Carving Score' }); return 'condivisa'; } catch { /* annullata */ }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  return 'scaricata';
}
