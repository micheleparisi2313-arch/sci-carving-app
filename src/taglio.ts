// Taglio automatico della clip scaricata (funzione pura, senza DOM: si prova nei test).

/** Margine tenuto prima della prima curva e dopo l'ultima nella clip scaricata. */
export const MARGINE_CLIP_S = 0.8;

/** Taglio automatico della clip (come l'«Auto Trim» delle app concorrenti): dalla prima all'ultima curva
 *  con un piccolo margine, senza mai uscire dal tratto analizzato. Senza curve resta tutto il tratto. */
export function finestraClip(t0: number, t1: number, curve: { inizio: number; fine: number }[]): [number, number] {
  if (!curve.length) return [t0, t1];
  const a = Math.max(t0, Math.min(...curve.map((c) => c.inizio)) - MARGINE_CLIP_S);
  const b = Math.min(t1, Math.max(...curve.map((c) => c.fine)) + MARGINE_CLIP_S);
  return b > a ? [a, b] : [t0, t1];
}
