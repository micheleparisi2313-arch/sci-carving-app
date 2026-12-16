// Linee di correzione disegnate a mano sul fermo immagine (nessuna dipendenza: si prova coi test).
export type Punto = { x: number; y: number };
/** Tratto a mano: una linea (con il suo angolo) o un cerchio (centro a, raggio fino a b) per evidenziare un punto. */
export type Linea = { a: Punto; b: Punto; forma?: 'linea' | 'cerchio' };
/** Linee disegnate a mano su un fotogramma (coordinate del video) e il tempo del fotogramma. */
export type Tratti = { t: number; linee: Linea[] };

/** Angolo di una linea rispetto all'orizzontale del video, da 0 a 90 gradi. */
export function angoloLinea(l: Linea): number {
  const a = Math.abs((Math.atan2(l.b.y - l.a.y, l.b.x - l.a.x) * 180) / Math.PI);
  return Math.round(a > 90 ? 180 - a : a);
}


/** Angolo tra due linee (senza verso), da 0 a 90 gradi: es. tibia e busto per l'angolazione. */
export function angoloTraLinee(p: Linea, q: Linea): number {
  const d = (l: Linea) => Math.atan2(l.b.y - l.a.y, l.b.x - l.a.x);
  let a = Math.abs(((d(p) - d(q)) * 180) / Math.PI) % 180;
  if (a > 90) a = 180 - a;
  return Math.round(a);
}

/** Solo le linee vere (i cerchi non hanno un angolo). */
export function soloLinee(tratti: Linea[]): Linea[] {
  return tratti.filter((l) => l.forma !== 'cerchio');
}
