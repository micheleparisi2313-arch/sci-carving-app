// Riepilogo di stagione dallo storico (come il riepilogo di Carv e il report di fine stagione dei club di allenamento).
import { scalaCarv } from './rules';
import type { VoceStorico } from './storage';

const scoreCarv = (s: VoceStorico) => (s.scala === 'carv' ? s.score! : scalaCarv(s.score!));

/** Inizio della stagione invernale che contiene la data: dal 1° ottobre. */
export function inizioStagione(d: Date): Date {
  const anno = d.getMonth() >= 9 ? d.getFullYear() : d.getFullYear() - 1;
  return new Date(anno, 9, 1);
}

export type Stagione = {
  nome: string;                                    // es. "2026/27"
  analisi: number;
  giorni: number;                                  // giorni diversi con almeno un'analisi
  migliore: { score: number; data: string } | null;
  primo: number; ultimo: number;                   // Carving Score della prima e dell'ultima analisi
  migliorati: { voce: string; da: number; a: number }[];
  focus: { fatti: number; riusciti: number };      // focus seguiti dall'analisi dopo, e quanti sono saliti
};

/** Serve almeno due analisi nella stagione, se no non c'è niente da riassumere. */
export function riepilogoStagione(storico: VoceStorico[], oggi = new Date()): Stagione | null {
  const da = inizioStagione(oggi);
  const s = storico.filter((x) => typeof x.score === 'number' && new Date(x.data) >= da)
    .sort((a, b) => a.data.localeCompare(b.data));                 // dalla più vecchia
  if (s.length < 2) return null;
  const migliore = s.reduce((m, x) => (scoreCarv(x) > scoreCarv(m) ? x : m), s[0]);
  const voci = new Set(s.flatMap((x) => x.punti.map((p) => p.voce)));
  const migliorati = [...voci].map((voce) => {
    const v = s.map((x) => x.punti.find((p) => p.voce === voce)?.punti).filter((p): p is number => p !== undefined && Number.isFinite(p));
    return { voce, da: v[0], a: v[v.length - 1], n: v.length };
  }).filter((x) => x.n >= 2 && x.a - x.da >= 3).sort((a, b) => b.a - b.da - (a.a - a.da)).slice(0, 3)
    .map(({ voce, da: d, a }) => ({ voce, da: d, a }));
  let fatti = 0, riusciti = 0;
  s.forEach((x, i) => {
    const dopo = s[i + 1];
    if (!x.focus || !dopo) return;
    const a = x.punti.find((p) => p.voce === x.focus)?.punti, b = dopo.punti.find((p) => p.voce === x.focus)?.punti;
    if (a === undefined || b === undefined || !Number.isFinite(a) || !Number.isFinite(b)) return;
    fatti++; if (b - a >= 3) riusciti++;
  });
  const anno = da.getFullYear();
  return {
    nome: `${anno}/${String(anno + 1).slice(2)}`,
    analisi: s.length,
    giorni: new Set(s.map((x) => new Date(x.data).toDateString())).size,
    migliore: { score: scoreCarv(migliore), data: migliore.data },
    primo: scoreCarv(s[0]), ultimo: scoreCarv(s[s.length - 1]),
    migliorati, focus: { fatti, riusciti },
  };
}

export type Variazione = { voce: string; diff: number };
export type Giornata = {
  analisi: number; migliore: number; prima: number; ultima: number; nomeMigliore: string;
  /** Idea dal riassunto del giorno di Carv 26/27 (come è cambiata la sciata e su cosa lavorare): il criterio salito e quello sceso di più
   *  dalla prima all'ultima discesa di oggi, solo se di almeno SOGLIA_GIORNATA punti. */
  su: Variazione | null; giu: Variazione | null;
  /** Il criterio su cui lavorare nella prossima discesa: il focus dell'ultima analisi. */
  prossimo: string | null;
};

/** Variazione minima di un criterio, in punti, per dirla nella giornata (sotto è rumore della misura). */
export const SOGLIA_GIORNATA = 5;

/** La giornata di oggi sulla neve: servono almeno due analisi nello stesso giorno. */
export function riepilogoGiornata(storico: VoceStorico[], oggi = new Date()): Giornata | null {
  const g = storico.filter((x) => typeof x.score === 'number' && new Date(x.data).toDateString() === oggi.toDateString())
    .sort((a, b) => a.data.localeCompare(b.data));                 // dalla prima della giornata
  if (g.length < 2) return null;
  const m = g.reduce((a, x) => (scoreCarv(x) > scoreCarv(a) ? x : a), g[0]);
  const primo = g[0], ultimo = g[g.length - 1];
  const diffs = ultimo.punti
    .map((u) => ({ voce: u.voce, diff: u.punti - (primo.punti.find((p) => p.voce === u.voce)?.punti ?? NaN) }))
    .filter((x) => Number.isFinite(x.diff));
  const su = diffs.reduce<Variazione | null>((a, x) => (x.diff >= SOGLIA_GIORNATA && (!a || x.diff > a.diff) ? x : a), null);
  const giu = diffs.reduce<Variazione | null>((a, x) => (x.diff <= -SOGLIA_GIORNATA && (!a || x.diff < a.diff) ? x : a), null);
  return {
    analisi: g.length, migliore: scoreCarv(m), prima: scoreCarv(primo), ultima: scoreCarv(ultimo), nomeMigliore: m.nome,
    su, giu, prossimo: ultimo.focus ?? null,
  };
}

/** Periodo del grafico dei progressi, come i filtri delle classifiche di Carv. */
export type Periodo = '30' | 'stagione' | 'tutto';
export function filtraPeriodo(storico: VoceStorico[], periodo: Periodo, oggi = new Date()): VoceStorico[] {
  if (periodo === 'tutto') return storico;
  const da = periodo === '30' ? new Date(oggi.getTime() - 30 * 86400e3) : inizioStagione(oggi);
  return storico.filter((s) => new Date(s.data) >= da);
}
