// Tasti rapidi del lettore, per chi corregge i video dal computer (Michele): nessuna dipendenza, si prova coi test.
export type AzioneTasto = 'play' | 'indietro' | 'avanti' | 'curvaPrima' | 'curvaDopo' | 'zoom' | 'velocita';

/** Il tasto premuto diventa un'azione del lettore (null = tasto non usato). */
export function azioneTasto(key: string, shift: boolean): AzioneTasto | null {
  switch (key) {
    case ' ': case 'k': case 'K': return 'play';
    case 'ArrowLeft': return shift ? 'curvaPrima' : 'indietro';
    case 'ArrowRight': return shift ? 'curvaDopo' : 'avanti';
    case ',': return 'indietro';
    case '.': return 'avanti';
    case 'z': case 'Z': return 'zoom';
    case 'v': case 'V': return 'velocita';
    default: return null;
  }
}

/** L'apice della curva successiva (dir 1) o precedente (dir -1) rispetto al tempo t, o null se non c'è. */
export function apiceVicino(apici: number[], t: number, dir: 1 | -1): number | null {
  const ord = [...apici].sort((a, b) => a - b);
  if (dir > 0) return ord.find((a) => a > t + 0.05) ?? null;
  return [...ord].reverse().find((a) => a < t - 0.05) ?? null;
}
