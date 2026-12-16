// Quanto ci si può fidare dell'analisi (idea dalla ricerca del 14/12: AlpineAI mostra la "confidenza" del tracciamento).
// Regola di Michele: se una stima è approssimativa, l'interfaccia lo deve dire.

import type { Curva } from './rules';
import type { Campione } from './turns';

export type Affidabilita = { livello: 'alta' | 'media' | 'bassa'; misurati: number; visibilita: number; frontale: number; motivo: string; altezza?: number };

/** Sotto questa altezza (spalle-caviglie, in pixel del video) lo scheletro è meno preciso: gli studi sulla posa
 *  mostrano che le persone piccole nell'immagine hanno molti più errori. Video di prova: Michele 87 px, L7 141,
 *  IMG_5305 177; sciatori lontani 54-61 px. */
export const ALTEZZA_MINIMA_PX = 70;

/**
 * Tre misure semplici, nel tratto di video con le curve:
 * - misurati: parte dei fotogrammi in cui lo scheletro è stato letto bene;
 * - visibilita: quanto il modello vede spalle, anche, ginocchia e caviglie (0-1);
 * - frontale: parte dei fotogrammi ripresi da davanti o quasi (lo standard della guida).
 */
export function affidabilita(campioni: (Campione & { pose?: { pts: { y: number }[] } | null })[], curve: Curva[]): Affidabilita | null {
  if (!curve.length) return null;
  const t0 = curve[0].inizio, t1 = curve[curve.length - 1].fine;
  const tratto = campioni.filter((c) => c.t >= t0 && c.t <= t1);
  if (!tratto.length) return null;
  const m = tratto.map((c) => c.m).filter((x): x is NonNullable<typeof x> => !!x);
  const misurati = m.length / tratto.length;
  const visibilita = m.length ? m.reduce((s, x) => s + x.visibilita, 0) / m.length : 0;
  const frontale = m.length ? m.filter((x) => x.vista !== 'lato').length / m.length : 0;
  let livello: Affidabilita['livello'] = 'alta';
  const motivi: string[] = [];
  const alt = tratto.filter((c) => c.m && c.pose).map((c) => { const ys = c.pose!.pts.slice(11, 29).map((p) => p.y); return Math.max(...ys) - Math.min(...ys); })
    .sort((a, b) => a - b);
  const altezza = alt.length ? Math.round(alt[alt.length >> 1]) : undefined;
  if (misurati < 0.85) { livello = 'media'; motivi.push('lo sciatore si perde in qualche tratto'); }
  if (misurati < 0.6) livello = 'bassa';
  if (visibilita < 0.8) { if (livello === 'alta') livello = 'media'; motivi.push('parti del corpo poco visibili'); }
  if (frontale < 0.7) { if (livello === 'alta') livello = 'media'; motivi.push('ripresa spesso di lato'); }
  if (altezza !== undefined && altezza < ALTEZZA_MINIMA_PX) { if (livello === 'alta') livello = 'media'; motivi.push(`sciatore piccolo nel video (${altezza} px): misure meno precise, riprendi più da vicino`); }
  return { livello, misurati, visibilita, frontale, motivo: motivi.join(', ') || 'sciatore seguito bene in tutte le curve', altezza };
}
