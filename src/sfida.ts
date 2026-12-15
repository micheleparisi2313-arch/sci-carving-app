// "Sfida un amico": il punteggio della classifica viaggia dentro il link, senza account e senza server.
// Nel link ci sono solo il nome scelto da chi sfida (facoltativo) e il punteggio: nessun video, nessun dato personale.
// Regola di Michele: la classifica con gli amici vale dalle 5 curve di fila (punteggioClassifica).

export type Sfida = { punti: number; da: string };

/** Solo lettere, spazi, apostrofi e trattini, al massimo 20 caratteri. */
export function nomePulito(s: string): string {
  return s.normalize('NFC').replace(/[^\p{L}\s'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 20);
}

export function creaLinkSfida(base: string, punti: number, nome: string): string {
  const u = new URL(base);
  u.search = '';
  u.hash = '';
  u.searchParams.set('sfida', String(Math.round(punti)));
  const n = nomePulito(nome);
  if (n) u.searchParams.set('da', n);
  return u.toString();
}

/** Legge la sfida dal link; ignora valori fuori dalla scala (40-250). */
export function leggiSfida(search: string): Sfida | null {
  const p = new URLSearchParams(search);
  const punti = Number(p.get('sfida'));
  if (!Number.isFinite(punti) || punti < 40 || punti > 250) return null;
  return { punti: Math.round(punti), da: nomePulito(p.get('da') ?? '') || 'Un amico' };
}

export function esitoSfida(mio: number, suo: number): { vinta: boolean | null; diff: number; testo: string } {
  const diff = Math.round(mio - suo);
  if (diff === 0) return { vinta: null, diff, testo: 'Pareggio' };
  return diff > 0 ? { vinta: true, diff, testo: `Hai vinto di ${diff}` } : { vinta: false, diff, testo: `Ti mancano ${-diff} punti` };
}

export function testoSfida(punti: number, nome: string): string {
  const n = nomePulito(nome);
  return `${n ? `${n} ti sfida` : 'Ti sfido'} a carving: ${punti} nella classifica con gli amici (5 curve di fila). Carica un tuo video e vediamo chi scia meglio.`;
}
