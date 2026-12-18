// Sagoma di riferimento del Livello 7 (il video di taratura che Michele ha indicato come sciata quasi perfetta).
// Solo i punti dello scheletro, già normalizzati come in sovrapponi.ts (bacino in 0,0, busto lungo 1):
// nessuna immagine del video. Ricavata il 18/12/2026 dalle curve migliori in arco medio
// (curva a destra con apice a 9,84 s, a sinistra a 13,37 s), mediana dei fotogrammi entro 0,09 s dall'apice.
import type { Sagoma } from './sovrapponi';

type Coppie = Record<number, [number, number]>;

const L7: Record<'destra' | 'sinistra', Coppie> = {
  destra: { 0: [0.495, -0.824], 11: [0.97, -0.561], 12: [0.159, -1.05], 13: [1.148, 0.037], 14: [-0.447, -1.2], 15: [1.174, 0.575], 16: [-1.029, -1.188], 23: [0.195, 0.137], 24: [-0.195, -0.137], 25: [-0.317, 0.502], 26: [-0.896, 0.324], 27: [-0.907, 0.814], 28: [-1.922, 0.643], 29: [-0.946, 0.829], 30: [-2.003, 0.722], 31: [-1.236, 0.92], 32: [-2.198, 0.817] },
  sinistra: { 0: [-0.319, -1.06], 11: [0.067, -1.01], 12: [-0.771, -0.785], 13: [0.538, -0.754], 14: [-1.218, -0.496], 15: [0.92, -0.468], 16: [-1.396, -0.093], 23: [0.183, -0.109], 24: [-0.176, 0.115], 25: [0.946, 0.422], 26: [0.534, 0.681], 27: [1.704, 0.827], 28: [1.174, 1.013], 29: [1.771, 0.89], 30: [1.24, 1.023], 31: [1.972, 0.941], 32: [1.387, 1.147] },
};

/** Sagoma all'apice del Livello 7 per una curva dallo stesso lato. */
export function sagomaLivello7(lato: string): Sagoma | null {
  const c = L7[lato as 'destra' | 'sinistra'];
  if (!c) return null;
  const s: Sagoma = {};
  for (const [k, [x, y]] of Object.entries(c)) s[Number(k)] = { x, y };
  return s;
}
