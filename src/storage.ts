// Storico delle analisi. Per il prototipo resta nel browser; poi passerà al database (Supabase).

export type VoceStorico = {
  data: string;
  nome: string;
  curve: number;
  score?: number;          // Carving Score
  scala?: 'carv';          // dall'11/12/2026 score e classifica sono sulla scala Carv; prima erano su 100
  valido?: boolean;
  classifica?: number;     // migliori 5 curve di fila: vale per la classifica con gli amici
  punti: { voce: string; punti: number }[];
  focus?: string;          // dal 15/12/2026: il criterio su cui lavorare nella discesa dopo
};
const KEY = 'storico-v1';

export function caricaStorico(): VoceStorico[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}

function scrivi(s: VoceStorico[]): VoceStorico[] {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* spazio esaurito o navigazione privata */ }
  return s;
}

export function salvaNelloStorico(v: VoceStorico): VoceStorico[] {
  return scrivi([v, ...caricaStorico()].slice(0, 50));
}


/** Lo storico in un file da tenere (cambio di telefono, browser svuotato): resta tutto sul telefono, niente account. */
export function fileStorico(s: VoceStorico[], oggi = new Date()): File {
  const testo = JSON.stringify({ app: 'sci-carving', versione: 1, salvato: oggi.toISOString(), storico: s }, null, 1);
  return new File([testo], `storico-sci-carving-${oggi.toISOString().slice(0, 10)}.json`, { type: 'application/json' });
}

const valida = (v: unknown): v is VoceStorico => {
  const x = v as VoceStorico;
  return !!x && typeof x.data === 'string' && !Number.isNaN(Date.parse(x.data)) && typeof x.curve === 'number' && Array.isArray(x.punti)
    && (x.score === undefined || typeof x.score === 'number');
};

/** Unisce uno storico salvato a quello attuale: niente doppioni (stessa data), dal più recente, massimo 50. */
export function unisciStorico(attuale: VoceStorico[], testo: string): { storico: VoceStorico[]; aggiunte: number } {
  let dati: unknown;
  try { dati = JSON.parse(testo); } catch { throw new Error('Il file non è uno storico di Sci Carving.'); }
  const lista = Array.isArray(dati) ? dati : (dati as { storico?: unknown })?.storico;
  if (!Array.isArray(lista)) throw new Error('Il file non è uno storico di Sci Carving.');
  const date = new Set(attuale.map((x) => x.data));
  const nuove = lista.filter(valida).filter((x) => !date.has(x.data));
  const storico = [...attuale, ...nuove].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 50);
  return { storico, aggiunte: nuove.filter((x) => storico.includes(x)).length };
}

/** Sostituisce lo storico salvato sul telefono. */
export function salvaStorico(s: VoceStorico[]): VoceStorico[] {
  return scrivi(s);
}

/** Tutto ciò che l'app tiene sul telefono di personale: storico, nome per le sfide, preferenze. */
export const CHIAVI_PERSONALI = [KEY, 'nome-sfida', 'livello', 'sole', 'ascolto', 'installa-chiuso'];

/** «Cancella i miei dati»: toglie storico, nome e preferenze, e un eventuale video condiviso rimasto in attesa.
 *  Restano solo i file del programma (nessun dato personale), che servono a usarlo senza rete. */
export async function cancellaDatiLocali(): Promise<void> {
  for (const k of CHIAVI_PERSONALI) { try { localStorage.removeItem(k); } catch { /* navigazione privata */ } }
  try { if ('caches' in window) await caches.delete('condivisi'); } catch { /* niente da cancellare */ }
}
