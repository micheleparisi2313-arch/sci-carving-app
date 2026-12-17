// Referto letto ad alta voce con la sintesi vocale del telefono (gratis, funziona anche senza rete).
// In pista, coi guanti e il sole, ascoltare è più comodo che leggere.

export type DatiVoce = {
  score: number; fascia: string; curve: number; valido: boolean;
  forza: { voce: string }[];
  focus?: { voce: string; consiglio?: string } | null;
  focusPrima?: { voce: string; prima: number; ora: number; diff: number } | null;
  /** Una riga per curva, per l'ascolto «curva per curva». */
  perCurva?: { lato: string; punti: number; giudizio: string; daCurare?: string | null }[];
};

/** Quanto leggere, come i livelli di coaching di Carv: breve (in seggiovia), completo, curva per curva. */
export type Ascolto = 'breve' | 'completo' | 'curve';
export const ASCOLTI: { id: Ascolto; nome: string }[] = [
  { id: 'breve', nome: 'Breve' }, { id: 'completo', nome: 'Completo' }, { id: 'curve', nome: 'Curva per curva' },
];

/** Il testo da leggere: breve, frasi intere, numeri detti come parole dal telefono. */
export function testoReferto(d: DatiVoce, quanto: Ascolto = 'completo'): string[] {
  const frasi: string[] = [];
  frasi.push(Number.isFinite(d.score)
    ? `Carving Score ${d.score}: ${d.fascia.toLowerCase()}, su ${d.curve} ${d.curve === 1 ? 'curva' : 'curve'}.`
    : `Ho analizzato ${d.curve} ${d.curve === 1 ? 'curva' : 'curve'}.`);
  if (quanto === 'breve') {
    if (d.focus) frasi.push(`Per la prossima discesa pensa a una cosa sola: ${d.focus.voce}.`);
    return frasi;
  }
  if (quanto === 'curve' && d.perCurva?.length) {
    d.perCurva.forEach((c, i) => {
      const voto = Number.isFinite(c.punti) ? `${c.punti}, ${c.giudizio.toLowerCase()}` : 'non valutabile';
      frasi.push(`Curva ${i + 1} a ${c.lato}: ${voto}.${c.daCurare ? ` Da curare: ${c.daCurare}.` : ''}`);
    });
  }
  if (!d.valido) frasi.push('Il punteggio è provvisorio: servono almeno quattro curve.');
  if (d.focusPrima) {
    const { voce, prima, ora, diff } = d.focusPrima;
    frasi.push(diff >= 3 ? `Il focus della volta scorsa, ${voce}, è salito da ${prima} a ${ora}. Stai migliorando.`
      : diff <= -3 ? `Il focus della volta scorsa, ${voce}, è sceso da ${prima} a ${ora}. Insisti ancora.`
      : `Il focus della volta scorsa, ${voce}, è stabile a ${ora}.`);
  }
  if (d.forza.length && quanto === 'completo') frasi.push(`Punti di forza: ${d.forza.map((f) => f.voce).join(' e ')}.`);
  if (d.focus) {
    frasi.push(`Il tuo focus per la prossima discesa: ${d.focus.voce}.`);
    if (d.focus.consiglio && quanto === 'completo') frasi.push(d.focus.consiglio);
  }
  return frasi;
}

export const voceDisponibile = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Legge le frasi una alla volta (su iPhone un testo lungo viene troncato). Restituisce una funzione per fermare. */
export function parla(frasi: string[], fine: () => void): () => void {
  const s = window.speechSynthesis;
  s.cancel();
  const voci = s.getVoices();
  const voce = voci.find((v) => v.lang === 'it-IT' && v.localService) ?? voci.find((v) => v.lang.startsWith('it'));
  let fermato = false;
  frasi.forEach((f, i) => {
    const u = new SpeechSynthesisUtterance(f);
    u.lang = 'it-IT'; u.rate = 1; if (voce) u.voice = voce;
    if (i === frasi.length - 1) { u.onend = () => { if (!fermato) fine(); }; u.onerror = () => fine(); }
    s.speak(u);
  });
  return () => { fermato = true; s.cancel(); fine(); };
}
