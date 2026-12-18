// Sagoma di riferimento del Livello 7 (il video di taratura che Michele ha indicato come sciata quasi perfetta).
// Solo i punti dello scheletro, già normalizzati come in sovrapponi.ts (bacino in 0,0, busto lungo 1):
// nessuna immagine del video. Ricavata il 18/12/2026 dalle curve migliori di ciascun arco, mediana dei
// fotogrammi entro 0,09 s dall'apice: arco medio a destra 9,84 s e a sinistra 13,37 s; arco corto
// (ritmo 0,73 s) a destra 4,67 s e a sinistra 5,40 s.
import type { Sagoma } from './sovrapponi';
import type { Arco } from './rules';

type Coppie = Record<number, [number, number]>;

const MEDIO: Record<'destra' | 'sinistra', Coppie> = {
  destra: { 0: [0.495, -0.824], 11: [0.97, -0.561], 12: [0.159, -1.05], 13: [1.148, 0.037], 14: [-0.447, -1.2], 15: [1.174, 0.575], 16: [-1.029, -1.188], 23: [0.195, 0.137], 24: [-0.195, -0.137], 25: [-0.317, 0.502], 26: [-0.896, 0.324], 27: [-0.907, 0.814], 28: [-1.922, 0.643], 29: [-0.946, 0.829], 30: [-2.003, 0.722], 31: [-1.236, 0.92], 32: [-2.198, 0.817] },
  sinistra: { 0: [-0.319, -1.06], 11: [0.067, -1.01], 12: [-0.771, -0.785], 13: [0.538, -0.754], 14: [-1.218, -0.496], 15: [0.92, -0.468], 16: [-1.396, -0.093], 23: [0.183, -0.109], 24: [-0.176, 0.115], 25: [0.946, 0.422], 26: [0.534, 0.681], 27: [1.704, 0.827], 28: [1.174, 1.013], 29: [1.771, 0.89], 30: [1.24, 1.023], 31: [1.972, 0.941], 32: [1.387, 1.147] },
};

const CORTO: Record<'destra' | 'sinistra', Coppie> = {
  destra: { 0: [0.168, -1.151], 11: [0.657, -0.882], 12: [-0.157, -1.055], 13: [1.037, -0.389], 14: [-0.541, -0.797], 15: [1.379, 0.062], 16: [-0.798, -0.726], 23: [0.215, 0.122], 24: [-0.215, -0.122], 25: [-0.198, 0.467], 26: [-0.742, 0.379], 27: [-0.857, 1.145], 28: [-1.518, 0.919], 29: [-0.951, 1.263], 30: [-1.58, 1.011], 31: [-1.113, 1.34], 32: [-1.744, 1.077] },
  sinistra: { 0: [-0.311, -1.099], 11: [0.058, -1.014], 12: [-0.711, -0.874], 13: [0.503, -0.763], 14: [-1.038, -0.502], 15: [0.597, -0.751], 16: [-1.188, -0.157], 23: [0.184, -0.084], 24: [-0.184, 0.084], 25: [0.557, 0.423], 26: [0.227, 0.659], 27: [1.073, 0.856], 28: [0.674, 0.963], 29: [1.134, 0.996], 30: [0.732, 1.093], 31: [1.228, 1.015], 32: [0.866, 1.19] },
};

/** Sagoma all'apice del Livello 7 per una curva dallo stesso lato e nello stesso tipo di arco. */
export function sagomaLivello7(lato: string, arco: Arco = 'medio'): Sagoma | null {
  const c = (arco === 'corto' ? CORTO : MEDIO)[lato as 'destra' | 'sinistra'];
  if (!c) return null;
  const s: Sagoma = {};
  for (const [k, [x, y]] of Object.entries(c)) s[Number(k)] = { x, y };
  return s;
}
