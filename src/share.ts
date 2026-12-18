// Crea una clip verticale da condividere: video, scheletro, Carving Score e nome dell'app.

import type { Analisi } from './analyze';
import { disegnaLinee, disegnaPosa, pannello, posaVicina, type Linea } from './overlay';
import { giudizio7, scalaCarv, sequenzaConFasi, type Curva, type Giudizio } from './rules';
import { fotogrammiApice } from './pdf';
import type { Camera } from './zoom';
import { finestraClip } from './taglio';
import { MAESTRO, LOGO_BIANCO, FOTO, immagine } from './brand';

/** Per il video analizzato: i giudizi di ogni curva, mostrati nel riquadro mentre la curva scorre. */
export type DatiCurve = { curve: Curva[]; perCurva: number[]; giudizi: Giudizio[][] };

function pickMime(audio = false): string {
  const options = audio
    ? ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1,opus', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
    : ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  return options.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) ?? '';
}

/** Velocità del video mentre il maestro lo commenta a voce. */
export const RALLENTATO_VOCE = 0.5;

/** Durata del fermo immagine sul disegno del maestro nel video analizzato. */
export const FERMO_DISEGNO_S = 3;

export async function creaClip(
  video: HTMLVideoElement,
  analisi: Analisi,
  titolo: string,
  sottotitolo: string,
  onProgress: (p: number) => void,
  dati?: DatiCurve,
  nomeFile = 'sci-carving',
  camera?: Camera | null, // zoom sullo sciatore: video verticale 720x1280 che lo segue ingrandito
  voce?: MediaStream | null, // commento a voce del maestro, registrato dal microfono mentre il video scorre
  disegno?: { t: number; linee: Linea[] } | null, // linee del maestro su un fermo immagine: il video si ferma lì e le mostra
): Promise<File> {
  const [logo, foto] = await Promise.all([immagine(LOGO_BIANCO), immagine(FOTO)]);
  const audio = voce?.getAudioTracks()[0] ?? null;
  const mime = pickMime(!!audio);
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
  const [t0, t1] = finestraClip(analisi.campioni[0]?.t ?? 0, analisi.campioni[analisi.campioni.length - 1]?.t ?? video.duration, dati?.curve ?? []);

  const stream = canvas.captureStream(30);
  if (audio) stream.addTrack(audio);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const stopped = new Promise<void>((r) => (rec.onstop = () => r()));

  const fs = Math.round(Math.min(W, Hv) / 16);
  // il disegno conta solo se è nel tratto della clip
  const conDisegno = !!disegno && disegno.linee.length > 0 && disegno.t >= t0 && disegno.t <= t1;
  let fermo = false, fermoFatto = !conDisegno;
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
    if (fermo && disegno) disegnaLinee(ctx, disegno.linee, mappa, k);
    const g = ctx.createLinearGradient(0, 0, 0, fs * 3.4);
    g.addColorStop(0, 'rgba(0,0,0,.65)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, fs * 3.4);
    ctx.fillStyle = '#fff'; ctx.font = `700 ${fs}px system-ui, sans-serif`; ctx.fillText(titolo, fs * 0.6, fs * 1.4);
    ctx.font = `500 ${Math.round(fs * 0.6)}px system-ui, sans-serif`; ctx.fillText(sottotitolo, fs * 0.6, fs * 2.3);
    firma();
  };
  // firma di Michele in basso a destra: logo piccolo e nome, discreta per non coprire la sciata
  const firma = () => {
    const h = Math.round(fs * 0.95), m = fs * 0.6;
    const testo = `${MAESTRO.nome} · maestro di sci`;
    ctx.font = `600 ${Math.round(fs * 0.48)}px system-ui, sans-serif`;
    const tw = ctx.measureText(testo).width, lw = logo ? (logo.naturalWidth / logo.naturalHeight) * h : 0;
    const bw = tw + lw + (logo ? fs * 0.5 : 0) + fs * 0.7, bh = h + fs * 0.5;
    ctx.fillStyle = 'rgba(10,16,14,.55)';
    ctx.beginPath(); ctx.roundRect(W - m - bw, H - m - bh, bw, bh, bh / 2); ctx.fill();
    if (logo) ctx.drawImage(logo, W - m - bw + fs * 0.35, H - m - bh + fs * 0.25, lw, h);
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
    ctx.fillText(testo, W - m - tw - fs * 0.35, H - m - bh / 2); ctx.textBaseline = 'alphabetic';
  };
  // cartolina finale (3 secondi): foto di Michele, punteggio, marchio
  const finale = () => {
    ctx.fillStyle = '#111b17'; ctx.fillRect(0, 0, W, H);
    const hf = Math.round(H * 0.5);
    if (foto) {
      const s = Math.max(W / foto.naturalWidth, hf / foto.naturalHeight);
      const fw = foto.naturalWidth * s, fh = foto.naturalHeight * s;
      ctx.drawImage(foto, (W - fw) / 2, (hf - fh) / 2, fw, fh);
      const g = ctx.createLinearGradient(0, hf * 0.55, 0, hf);
      g.addColorStop(0, 'rgba(17,27,23,0)'); g.addColorStop(1, 'rgba(17,27,23,1)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, hf);
    }
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    let y = hf + fs * 0.4;
    ctx.font = `800 ${Math.round(fs * 2.6)}px system-ui, sans-serif`; ctx.fillStyle = '#e0913a';
    ctx.fillText(titolo.replace(/^\D+/, ''), W / 2, (y += fs * 2.4));
    ctx.font = `600 ${Math.round(fs * 0.62)}px system-ui, sans-serif`; ctx.fillStyle = '#fff';
    ctx.fillText(sottotitolo, W / 2, (y += fs * 1.1));
    if (logo) { const h = fs * 1.6, w = (logo.naturalWidth / logo.naturalHeight) * h; ctx.drawImage(logo, (W - w) / 2, (y += fs * 1.3), w, h); y += h; }
    ctx.font = `700 ${Math.round(fs * 0.7)}px system-ui, sans-serif`;
    ctx.fillText(MAESTRO.nome, W / 2, (y += fs * 1.2));
    ctx.font = `500 ${Math.round(fs * 0.5)}px system-ui, sans-serif`; ctx.fillStyle = '#c8d2cc';
    ctx.fillText(MAESTRO.ruolo, W / 2, (y += fs * 0.85));
    ctx.fillStyle = '#e0913a'; ctx.fillText(MAESTRO.tagline, W / 2, (y += fs * 0.9));
    ctx.textAlign = 'left';
  };

  video.pause();
  await new Promise<void>((r) => { video.addEventListener('seeked', () => r(), { once: true }); video.currentTime = t0; });
  // col commento a voce il video va a metà velocità (c'è il tempo di parlare) e senza audio (il microfono non lo riprende)
  const velocita = video.playbackRate, muto = video.muted;
  if (audio) { video.playbackRate = RALLENTATO_VOCE; video.muted = true; }
  draw();
  rec.start(250);
  try { await video.play(); } catch (err) { video.playbackRate = velocita; video.muted = muto; throw err; }
  /** Fermo immagine col disegno del maestro: il video si ferma sull'istante del disegno per FERMO_DISEGNO_S secondi. */
  const fermaSulDisegno = async () => {
    fermoFatto = true;
    video.pause();
    await new Promise<void>((r) => { video.addEventListener('seeked', () => r(), { once: true }); video.currentTime = disegno!.t; });
    fermo = true;
    for (let i = 0; i < FERMO_DISEGNO_S * 30; i++) { draw(); await new Promise((r) => setTimeout(r, 33)); }
    fermo = false;
    await video.play();
  };
  await new Promise<void>((resolve, reject) => {
    const tick = () => {
      if (!fermoFatto && video.currentTime >= disegno!.t - 0.02) {
        fermaSulDisegno().then(() => requestAnimationFrame(tick), reject);
        return;
      }
      draw();
      onProgress((video.currentTime - t0) / Math.max(0.01, t1 - t0));
      if (video.currentTime >= t1 || video.ended) { video.pause(); video.playbackRate = velocita; video.muted = muto; resolve(); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  // 3 secondi di cartolina finale: un fotogramma ogni 1/30 s, così il registratore li conserva
  for (let i = 0; i < 90; i++) { finale(); await new Promise((r) => setTimeout(r, 33)); }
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

/**
 * Fotogramma annotato (idea dagli strumenti degli allenatori, 14/12): l'istante che si sta guardando, con lo scheletro,
 * i giudizi della curva e la firma di Michele, come immagine JPEG da mandare all'allievo su WhatsApp.
 * Con lo zoom acceso è inquadrato sullo sciatore, come nel lettore.
 */
export async function fotogrammaAnnotato(video: HTMLVideoElement, analisi: Analisi, dati: DatiCurve, camera?: Camera | null, linee: Linea[] = []): Promise<File> {
  const logo = await immagine(LOGO_BIANCO);
  const vw = video.videoWidth, vh = video.videoHeight, t = video.currentTime;
  const r = camera?.(t, 3 / 4, 0.4) ?? null;
  const W = r ? 900 : Math.min(1280, vw), H = r ? 1200 : Math.round((vh * W) / vw);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  let mappa = (q: { x: number; y: number }) => ({ x: (q.x * W) / vw, y: (q.y * H) / vh });
  if (r) {
    ctx.drawImage(video, r.x, r.y, r.w, r.h, 0, 0, W, H);
    const z = W / r.w;
    mappa = (q) => ({ x: (q.x - r.x) * z, y: (q.y - r.y) * z });
  } else ctx.drawImage(video, 0, 0, W, H);
  const k = Math.max(1, Math.min(W, H) / 400);
  const pts = posaVicina(analisi, t);
  if (pts) disegnaPosa(ctx, pts, mappa, k);
  // firma in basso a destra (misure prima del riquadro dei giudizi, che le lascia spazio)
  const fs = Math.round(Math.min(W, H) / 34), h = Math.round(fs * 1.5), m = fs;
  const i = dati.curve.findIndex((cv) => t >= cv.inizio - 0.15 && t <= cv.fine + 0.15);
  if (i >= 0) {
    const sotto = pts ? mappa({ x: 0, y: (pts[23].y + pts[24].y) / 2 }).y < H / 2 : false;
    ctx.save(); ctx.scale(k, k);
    // il pannello lascia 64 px per i comandi del lettore: qui li uso per la firma
    pannello(ctx, W / k, (H - h - fs * 0.4 - m * 1.6) / k + 64, 0, sotto, i, dati.curve[i].lato, dati.perCurva[i], dati.giudizi[i]);
    ctx.restore();
  }
  // le linee del maestro sopra a tutto: sono la correzione che vuole far vedere
  if (linee.length) disegnaLinee(ctx, linee, mappa, k);
  const testo = `${MAESTRO.nome} · maestro di sci · ${t.toFixed(2)} s`;
  ctx.font = `600 ${fs}px system-ui, sans-serif`;
  const tw = ctx.measureText(testo).width, lw = logo ? (logo.naturalWidth / logo.naturalHeight) * h * 0.7 : 0;
  const bw = tw + lw + fs * 1.6, bh = h + fs * 0.4;
  ctx.fillStyle = 'rgba(10,16,14,.6)';
  ctx.beginPath(); ctx.roundRect(W - m - bw, H - m - bh, bw, bh, bh / 2); ctx.fill();
  if (logo) ctx.drawImage(logo, W - m - bw + fs * 0.6, H - m - bh + (bh - h * 0.7) / 2, lw, h * 0.7);
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
  ctx.fillText(testo, W - m - tw - fs * 0.5, H - m - bh / 2); ctx.textBaseline = 'alphabetic';
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('immagine non creata'))), 'image/jpeg', 0.9));
  return new File([blob], `fotogramma-${t.toFixed(2).replace('.', '-')}s.jpg`, { type: 'image/jpeg' });
}

/**
 * La curva intera in un'immagine: cinque fotogrammi (inizio, verso l'apice, apice, verso la fine, fine)
 * affiancati e ingranditi sullo sciatore, con lo scheletro, il punteggio della curva e la firma di Michele.
 */
export async function sequenzaCurva(video: HTMLVideoElement, analisi: Analisi, curva: Curva, indice: number, punti: number): Promise<File> {
  const momenti = sequenzaConFasi(curva, analisi.campioni.filter((c) => c.pose && c.m).map((c) => c.t));
  const foto = await fotogrammiApice(video, analisi, momenti.map((m) => m.t), 480);
  if (foto.length !== momenti.length) throw new Error('video non pronto');
  const logo = await immagine(LOGO_BIANCO);
  const fw = foto[0].w, fh = foto[0].h, gap = 8, testa = 64, piede = 54;
  const W = fw * foto.length + gap * (foto.length + 1), H = testa + fh + piede;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#10130f'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.fillText(`Curva ${indice + 1} a ${curva.lato}`, gap * 2, testa / 2);
  ctx.fillStyle = '#e0913a'; ctx.textAlign = 'right';
  ctx.fillText(`${giudizio7(punti)} ${scalaCarv(punti)}`, W - gap * 2, testa / 2);
  ctx.textAlign = 'left';
  const imgs = await Promise.all(foto.map((f) => new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('fotogramma non creato')); im.src = f.img;
  })));
  imgs.forEach((im, i) => {
    const x = gap + i * (fw + gap);
    ctx.drawImage(im, x, testa, fw, fh);
    const m = momenti[i], testo = m.nome ? `${m.nome} · ${m.t.toFixed(1)} s` : `${m.t.toFixed(1)} s`;
    ctx.font = '600 20px system-ui, sans-serif';
    const tw = ctx.measureText(testo).width + 20;
    ctx.fillStyle = m.nome === 'apice' ? '#e0913a' : 'rgba(10,16,14,.7)';
    ctx.beginPath(); ctx.roundRect(x + 10, testa + 10, tw, 32, 16); ctx.fill();
    ctx.fillStyle = m.nome === 'apice' ? '#10130f' : '#fff';
    ctx.fillText(testo, x + 20, testa + 26);
  });
  // firma in basso
  const lh = 30, lw = logo ? (logo.naturalWidth / logo.naturalHeight) * lh : 0;
  if (logo) ctx.drawImage(logo, gap * 2, testa + fh + (piede - lh) / 2, lw, lh);
  ctx.fillStyle = '#fff'; ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText(`${MAESTRO.nome} · maestro di sci`, gap * 2 + lw + (lw ? 14 : 0), testa + fh + piede / 2);
  ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.textAlign = 'right'; ctx.font = '500 18px system-ui, sans-serif';
  ctx.fillText('La curva dall\'inizio alla fine', W - gap * 2, testa + fh + piede / 2);
  const blob = await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('immagine non creata'))), 'image/jpeg', 0.9));
  return new File([blob], `sequenza-curva-${indice + 1}.jpg`, { type: 'image/jpeg' });
}
