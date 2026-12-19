// Conversione del video in un MP4 H.264 leggero (lato corto 720 px, niente audio) che ogni browser sa leggere.
// Serve quando il browser non riesce a mostrare il video originale: tipico dei video HEVC/HDR (Dolby Vision)
// dell'iPhone. Tutto avviene sul telefono: il video non viene caricato da nessuna parte.
//
// 1. WebCodecs (Mediabunny): usa il decoder hardware del telefono, è veloce.
// 2. FFmpeg in WebAssembly: più lento ma legge qualsiasi formato, anche dove il telefono non ha il decoder.

/** Oltre questa durata converto solo l'inizio: l'analisi usa comunque al massimo 25 s dal momento toccato. */
import { DURATA_MAX_CONVERSIONE_S } from './analyze';
export { DURATA_MAX_CONVERSIONE_S };
const LATO_CORTO = 1080;
const FPS_MAX = 30;

export type Avanzamento = (p: number, metodo: 'veloce' | 'compatibile') => void;

export async function convertiVideo(file: Blob, onProgress: Avanzamento): Promise<Blob> {
  const errori: string[] = [];
  if (typeof VideoDecoder !== 'undefined' && typeof VideoEncoder !== 'undefined') {
    try {
      return await conWebCodecs(file, (p) => onProgress(p, 'veloce'));
    } catch (e) {
      errori.push(`webcodecs: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  try {
    return await conFfmpeg(file, (p) => onProgress(p, 'compatibile'));
  } catch (e) {
    errori.push(`ffmpeg: ${e instanceof Error ? e.message : String(e)}`);
  }
  throw new Error(`conversione non riuscita (${errori.join(' · ')})`);
}

async function conWebCodecs(file: Blob, onProgress: (p: number) => void): Promise<Blob> {
  const mb = await import('mediabunny');
  const input = new mb.Input({ formats: mb.ALL_FORMATS, source: new mb.BlobSource(file) });
  const traccia = await input.getPrimaryVideoTrack();
  if (!traccia) throw new Error('nessuna traccia video');
  if (!(await traccia.canDecode())) throw new Error(`decoder ${traccia.codec ?? '?'} non disponibile`);
  const w = traccia.displayWidth, h = traccia.displayHeight;
  const s = Math.min(1, LATO_CORTO / Math.min(w, h));
  // dimensioni pari, come vuole l'H.264
  const ow = 2 * Math.round((w * s) / 2), oh = 2 * Math.round((h * s) / 2);
  const durata = await input.computeDuration();
  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mb.BufferTarget() });
  const conv = await mb.Conversion.init({
    input, output, showWarnings: false,
    video: { width: ow, height: oh, fit: 'fill', codec: 'avc', frameRate: Math.min(FPS_MAX, Math.round((await traccia.computePacketStats(60)).averagePacketRate) || FPS_MAX),
      quality: mb.QUALITY_HIGH, keyFrameInterval: 1, allowTransformationMetadata: false, forceTranscode: true },
    audio: { discard: true },
    trim: durata > DURATA_MAX_CONVERSIONE_S ? { start: 0, end: DURATA_MAX_CONVERSIONE_S } : undefined,
  });
  if (!conv.isValid) throw new Error(conv.discardedTracks.map((d) => d.reason).join(', ') || 'conversione non valida');
  conv.onProgress = (p) => onProgress(p);
  await conv.execute();
  const buf = (output.target as InstanceType<typeof mb.BufferTarget>).buffer;
  if (!buf || buf.byteLength < 1000) throw new Error('video convertito vuoto');
  return new Blob([buf], { type: 'video/mp4' });
}

async function conFfmpeg(file: Blob, onProgress: (p: number) => void): Promise<Blob> {
  const { FFmpeg } = await import('@ffmpeg/ffmpeg');
  const ff = new FFmpeg();
  const base = `${new URL(import.meta.env.BASE_URL, location.href).href}ffmpeg/`;
  await ff.load({ coreURL: `${base}ffmpeg-core.js`, wasmURL: `${base}ffmpeg-core.wasm` });
  let durata = 0;
  ff.on('log', ({ message }) => {
    const m = /Duration: (\d+):(\d+):(\d+\.?\d*)/.exec(message);
    if (m) durata = Math.min(DURATA_MAX_CONVERSIONE_S, +m[1] * 3600 + +m[2] * 60 + +m[3]);
    const t = /time=(\d+):(\d+):(\d+\.?\d*)/.exec(message);
    if (t && durata > 0) onProgress(Math.min(0.99, (+t[1] * 3600 + +t[2] * 60 + +t[3]) / durata));
  });
  try {
    // WORKERFS legge il file a pezzi, senza copiarlo tutto in memoria (un video da iPhone può pesare centinaia di MB)
    const nome = 'video' + (/\.\w+$/.exec((file as File).name ?? '')?.[0] ?? '.mov');
    await ff.createDir('/in');
    await ff.mount('WORKERFS' as never, { blobs: [{ name: nome, data: file }] }, '/in');
    const codice = await ff.exec([
      '-i', `/in/${nome}`, '-t', String(DURATA_MAX_CONVERSIONE_S), '-an',
      // lato corto 720 px, massimo 30 fotogrammi al secondo, colori a 8 bit (l'HDR a 10 bit diventa normale)
      '-vf', `scale='if(lt(iw,ih),min(${LATO_CORTO},iw),-2)':'if(lt(iw,ih),-2,min(${LATO_CORTO},ih))',fps=${FPS_MAX},format=yuv420p`,
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23', '-g', '15', '-movflags', '+faststart', 'out.mp4',
    ]);
    if (codice !== 0) throw new Error(`ffmpeg ha restituito ${codice}`);
    const dati = await ff.readFile('out.mp4');
    if (typeof dati === 'string' || dati.byteLength < 1000) throw new Error('video convertito vuoto');
    onProgress(1);
    return new Blob([dati as Uint8Array<ArrayBuffer>], { type: 'video/mp4' });
  } finally {
    ff.terminate();
  }
}
