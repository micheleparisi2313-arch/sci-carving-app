// Criteri di valutazione e Carving Score.
// Gruppo "maestro": i 5 criteri di correzione di Michele.
// Gruppo "sci": le metriche che Carv misura con i sensori, ricavate qui dal video.
// Le soglie sono una prima taratura sui video di prova del 19/11/2026: si cambiano qui.
// 12/12/2026: Michele chiede una valutazione MOLTO PIÙ RIGIDA (prima aveva chiesto clemenza):
// soglie più strette, niente "zona perfetta" larga, giudizi a 7 livelli più esigenti e il criterio peggiore pesa sul voto.

import type { FrameMetrics } from './metrics';

export type Livello = 'avanzato' | 'intermedio';
export type Esito = 'ok' | 'attenzione' | 'da correggere' | 'non valutabile';
export type Gruppo = 'maestro' | 'sci';

export type Curva = {
  inizio: number;            // secondi
  fine: number;
  apice: number;             // secondi, momento di massima inclinazione
  lato: 'destra' | 'sinistra';
  frames: FrameMetrics[];
  apiceFrame: FrameMetrics;
  costruzioneSpigolo: number; // 0..1: quando l'inclinazione arriva al 70% del massimo (presto = basso)
};

export type Giudizio = { voce: string; gruppo: Gruppo; esito: Esito; punti: number; misura: string; consiglio?: string };

export const SOGLIE = {
  // Spalle alle punte (14/12/2026, Michele): a inizio curva spalle verso le punte; da metà curva sterno verso il centro
  // degli sci o leggermente verso la punta dello sci esterno. Si misura l'errore in gradi: la rotazione verso l'interno
  // della curva pesa una volta e mezza; verso l'esterno è giusta fino a una tolleranza (la stima 3D sul Livello 7
  // dà 8-27° a inizio curva e 22-50° da metà curva, sempre verso l'esterno: la stima legge angoli più grandi del vero).
  // 14/12 Michele: verso la punta esterna solo "leggermente, pochi gradi" → tolleranze strette (10° e 25° di stima).
  punte: { ok: 6, attenzione: 18, esternoInizio: 10, esternoMeta: 25, pesoInterno: 1.5,
    // oltre 45° verso l'interno non è una rotazione vera: è il modello 3D che sbaglia (sciatore di schiena o di lato, es. IMG_5305 a 10,8 s)
    maxInterno: 45 },
  // gradi. Livello 7 (riferimento di Michele): in cambio di curva il ginocchio arriva a 145-165°
  ginocchioMax: { attenzione: 155, errore: 168 },
  anca: { min: 100, max: 155 },                  // gradi
  // gradi dall'orizzontale; la tolleranza cresce con l'inclinazione delle gambe
  // (tarato con Michele sui video degli istruttori nazionali: spalle a 23-36° con gambe a 40-67° = "buono, quasi molto buono")
  spalle: { ok: 10, attenzione: 20, perGradoGambe: { ok: 0.22, attenzione: 0.35 } },
  seduto: { ok: 20, attenzione: 40 },            // punteggio: anche dietro i piedi + busto-coscia chiuso (tarato sul livello 7)
  spigolo: { ok: 0.4, attenzione: 0.55 },        // frazione della curva
  ritmo: { ok: 0.18, attenzione: 0.32 },         // variazione della durata delle curve
  // gradi all'apice: [ok, attenzione, top = 100 punti]. Livello 7: 45-50°
  inclinazione: { avanzato: [45, 32, 56], intermedio: [36, 24, 48] } as Record<Livello, [number, number, number]>,
  // gradi di differenza tra le tibie: da davanti la gamba interna è più piegata, livello 7 = 8-13°.
  // La misura dal video è rumorosa: resta un po' di margine, ma meno di prima (era 18/30).
  tibie: { ok: 14, attenzione: 25 },
  angolazione: { ok: 20, attenzione: 8 },        // gambe più inclinate del busto, in gradi
  simmetria: { ok: 8, attenzione: 15 },          // punti di differenza tra curve a destra e a sinistra
};

/**
 * Tipo di arco. Michele: due parametri diversi per arco corto e arco medio.
 * L'arco medio è il riferimento principale (livello 7: gambe a 60-69°, ginocchio fino a 170° in cambio curva).
 * Le soglie qui sotto sostituiscono quelle di SOGLIE per l'arco medio; l'arco corto usa SOGLIE così com'è.
 */
export type Arco = 'corto' | 'medio';
export const SOGLIE_ARCO_MEDIO = {
  ginocchioMax: { attenzione: 165, errore: 176 },
  anca: { min: 95, max: 160 },
  seduto: { ok: 35, attenzione: 60 },
  spalle: { ok: 11, attenzione: 22, perGradoGambe: { ok: 0.22, attenzione: 0.38 } },
  inclinazione: { avanzato: [56, 42, 68], intermedio: [45, 32, 58] } as Record<Livello, [number, number, number]>,
};
/** Durata mediana di una curva (da quando lo spigolo è caricato a quando si molla) oltre la quale l'arco è medio.
 *  Livello 7: arco corto 0,5-0,7 s, arco medio 0,9-2,3 s. La durata è più robusta della distanza tra curve,
 *  che salta quando il tracciamento perde una curva. */
export const SOGLIA_ARCO_MEDIO_S = 0.85;

/** Tempo tra due apici di curve consecutive (destra-sinistra) oltre il quale l'arco è medio.
 *  Livello 7: arco corto 0,7-0,9 s, arco medio da 1,2 s in su. */
export const SOGLIA_CICLO_MEDIO_S = 1.05;

/** Riconosce il tipo di arco dal ritmo: tempo tra un apice e l'altro se ci sono curve di fila,
 *  altrimenti la durata mediana delle curve (la durata da sola è ingannevole: la parte di curva
 *  con lo spigolo poco caricato non conta, e un arco medio sembrava corto). */
export function riconosciArco(curve: Curva[]): Arco {
  const d = curve.map((c) => c.fine - c.inizio);
  if (!d.length) return 'medio';
  const cicli = curve.slice(1)
    .map((c, i) => (c.lato !== curve[i].lato ? c.apice - curve[i].apice : NaN))
    .filter((x) => Number.isFinite(x) && x < 3);
  if (cicli.length >= 2) return median(cicli) > SOGLIA_CICLO_MEDIO_S ? 'medio' : 'corto';
  return median(d) > SOGLIA_ARCO_MEDIO_S ? 'medio' : 'corto';
}

/** Inclinazione oltre la quale la misura è un errore di lettura (gambe o busto quasi orizzontali). */
export const INCLINAZIONE_MAX_CREDIBILE = 85;

export function soglie(arco: Arco) {
  return arco === 'medio' ? { ...SOGLIE, ...SOGLIE_ARCO_MEDIO } : SOGLIE;
}

const median = (a: number[]) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)] : NaN;
};

const TESTI: Record<string, Record<Livello, string>> = {
  punte: {
    avanzato: "Spalle alle punte: a inizio curva le spalle guardano le punte degli sci; da metà curva lo sterno va verso il centro degli sci o, ancora meglio, leggermente verso la punta dello sci esterno. Non ruotare il busto dentro la curva.",
    intermedio: 'Tieni il petto verso le punte degli sci, non verso dove gira la curva: sono le gambe che girano, non le spalle.',
  },
  posizione: {
    avanzato: "Tieni la posizione di base per tutto l'arco: busto leggermente in avanti, gambe sempre flesse, senza distenderti in uscita.",
    intermedio: "Piega un po' di più le gambe e porta il busto leggermente in avanti, come se fossi pronto a saltare.",
  },
  spalle: {
    avanzato: "Spalle in bolla, orizzontali come una livella: non buttare la spalla interna dentro la curva, l'inclinazione la fanno le gambe.",
    intermedio: "Tieni le spalle dritte, orizzontali: non abbassare la spalla verso l'interno della curva.",
  },
  seduto: {
    avanzato: "Porta il bacino sopra i piedi: sei un po' seduto. Spingi le anche avanti in entrata di curva per caricare la punta dello sci.",
    intermedio: 'Non sederti dietro: tieni il bacino sopra i piedi, come quando stai in piedi.',
  },
  tempismo: {
    avanzato: "Metti lo sci sullo spigolo prima: l'inclinazione va costruita nella prima metà della curva, non solo dopo la linea di massima pendenza.",
    intermedio: 'Inizia a inclinarti prima nella curva, appena cambi direzione.',
  },
  inclinazione: {
    avanzato: "Cerca più angolo di spigolo: lascia andare le gambe verso l'interno della curva mantenendo le spalle in bolla.",
    intermedio: "Inclina di più le gambe verso l'interno della curva, così lo sci taglia invece di derapare.",
  },
  tibie: {
    avanzato: 'Tibie parallele: accompagna il ginocchio interno, così i due sci lavorano sullo stesso angolo di spigolo.',
    intermedio: 'Tieni le ginocchia parallele: il ginocchio interno segue quello esterno.',
  },
  angolazione: {
    avanzato: 'Più angolazione: le gambe si inclinano, il busto resta più verticale. Separa la parte alta da quella bassa.',
    intermedio: 'Non inclinare tutto il corpo come un palo: piega di lato le anche e tieni il busto più dritto.',
  },
};

function grade(x: number, ok: number, att: number): Esito {
  return x <= ok ? 'ok' : x <= att ? 'attenzione' : 'da correggere';
}

/** Punti 0-100 quando "meno è meglio": alla soglia ok = 75, alla soglia di attenzione = 50.
 *  Valutazione rigida (12/12/2026): il 100 si prende solo sotto un quarto della soglia ok. */
export function puntiBasso(x: number, ok: number, att: number): number {
  const v = Math.max(0, x);
  // sotto un quarto della soglia "ok" la misura dal video non distingue di più
  if (v <= ok / 4) return 100;
  if (v <= ok) return 100 - 25 * ((v - ok / 4) / (ok * 0.75));
  if (v <= att) return 75 - 25 * ((v - ok) / (att - ok));
  return Math.max(5, 50 - 40 * ((v - att) / (att - ok)));
}
/** Spalle in bolla: più le gambe sono inclinate, più tolleranza sulle spalle. */
export function puntiSpalle(spalle: number, gambe: number, arco: Arco = 'corto'): number {
  const { ok, attenzione, perGradoGambe: k } = soglie(arco).spalle;
  return puntiBasso(spalle, ok + k.ok * gambe, attenzione + k.attenzione * gambe);
}
/** Punti 0-100 quando "più è meglio": alla soglia ok = 75, al top = 100, alla soglia di attenzione = 50. */
export function puntiAlto(x: number, ok: number, att: number, top = 2 * ok): number {
  if (x >= ok) return Math.min(100, 75 + 25 * ((x - ok) / (top - ok)));
  if (x >= att) return 50 + 25 * ((x - att) / (ok - att));
  return Math.max(5, 50 - 40 * ((att - x) / (ok - att)));
}
/** Esito di un criterio: "ok" solo da 80 in su, sotto 60 è da correggere. */
const esitoDa = (p: number): Esito => (p >= 80 ? 'ok' : p >= 60 ? 'attenzione' : 'da correggere');

/** La scala a 7 giudizi del maestro. */
export const SCALA = [
  { min: 97, nome: 'perfetto' },
  { min: 90, nome: 'ottimo' },
  { min: 82, nome: 'molto buono' },
  { min: 72, nome: 'buono' },
  { min: 62, nome: 'discreto' },
  { min: 50, nome: 'sufficiente' },
  { min: 0, nome: 'insufficiente' },
];
const valido = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
export const giudizio7 = (punti: number) =>
  valido(punti) ? (SCALA.find((g) => punti >= g.min) ?? SCALA[SCALA.length - 1]).nome : 'non valutabile';

/** Punteggio "seduto": più alto = più seduto. Combina anche dietro i piedi e busto-coscia chiuso. */
export function punteggioSeduto(ancheAvanti: number, anca: number): number {
  return -ancheAvanti + Math.max(0, 110 - anca) * 0.5;
}

export function giudicaCurva(c: Curva, livello: Livello, arco: Arco = 'corto'): Giudizio[] {
  const S = soglie(arco);
  const f = c.frames;
  const viste = f.map((x) => x.vista);
  const lato = viste.filter((v) => v === 'lato').length > f.length / 2;
  const fronte = viste.filter((v) => v === 'fronte').length > f.length / 2;
  const out: Giudizio[] = [];
  const add = (voce: string, gruppo: Gruppo, key: string, punti: number | null, misura: string) => {
    if (punti === null) { out.push({ voce, gruppo, esito: 'non valutabile', punti: NaN, misura }); return; }
    const p = Math.round(punti), esito = esitoDa(p);
    out.push({ voce, gruppo, esito, punti: p, misura, consiglio: esito === 'ok' ? undefined : TESTI[key][livello] });
  };

  // --- I 5 criteri del maestro ---
  const rot = rotazioneVersoEsterno(c);
  add('Spalle alle punte', 'maestro', 'punte', rot ? puntiBasso(rot.errore, SOGLIE.punte.ok, SOGLIE.punte.attenzione) : null,
    rot ? `stima: inizio curva ${segno(rot.inizio)}°, da metà curva ${segno(rot.meta)}° (+ = verso lo sci esterno)` : 'misura non affidabile in questa curva');

  const ginocchi = f.map((x) => x.ginocchio);
  const gMax = Math.max(...ginocchi);
  const an = median(f.map((x) => x.anca));
  const pG = puntiBasso(gMax - 120, S.ginocchioMax.attenzione - 120, S.ginocchioMax.errore - 120);
  const fuori = an < S.anca.min ? S.anca.min - an : an > S.anca.max ? an - S.anca.max : 0;
  const pA = fuori === 0 ? 90 : Math.max(5, 75 - fuori * 3);
  add('Posizione di base', 'maestro', 'posizione', Math.min(pG, pA), `ginocchio fino a ${gMax.toFixed(0)}°, busto-coscia ${an.toFixed(0)}°`);

  const sp = Math.abs(c.apiceFrame.spalleIncl);
  add('Spalle in bolla', 'maestro', 'spalle', lato ? null : puntiSpalle(sp, Math.abs(c.apiceFrame.gambeIncl), arco),
    lato ? 'ripresa di lato' : `spalle inclinate di ${sp.toFixed(0)}°`);

  add('Tempismo di curva', 'maestro', 'tempismo', puntiBasso(c.costruzioneSpigolo, SOGLIE.spigolo.ok, SOGLIE.spigolo.attenzione),
    `spigolo pieno al ${(c.costruzioneSpigolo * 100).toFixed(0)}% della curva`);

  const sed = punteggioSeduto(median(f.map((x) => x.ancheAvanti)), an);
  add('Posizione del bacino', 'maestro', 'seduto', fronte ? null : puntiBasso(sed, S.seduto.ok, S.seduto.attenzione),
    fronte ? 'ripresa esattamente frontale' : sed > S.seduto.ok ? 'bacino dietro i piedi' : 'bacino sopra i piedi');

  // --- Le metriche degli sci (quelle di Carv), stimate dal corpo ---
  const incl = Math.abs(c.apiceFrame.gambeIncl);
  // oltre 85° le gambe sarebbero sdraiate sulla neve: è un errore di lettura dello scheletro, non dello sciatore.
  // Con la valutazione rigida il criterio peggiore pesa sul voto, quindi una misura impossibile non deve contare.
  const inclAffidabile = incl <= INCLINAZIONE_MAX_CREDIBILE;
  const [iOk, iAtt, iTop] = S.inclinazione[livello];
  add('Angolo di spigolo', 'sci', 'inclinazione', inclAffidabile ? puntiAlto(incl, iOk, iAtt, iTop) : null,
    inclAffidabile ? `gambe inclinate di ${incl.toFixed(0)}° all'apice` : 'misura non affidabile in questa curva');

  const tib = median(f.map((x) => x.tibieDiff));
  add('Sci paralleli', 'sci', 'tibie', lato ? null : puntiBasso(tib, SOGLIE.tibie.ok, SOGLIE.tibie.attenzione),
    lato ? 'ripresa di lato' : `tibie diverse di ${tib.toFixed(0)}°`);

  const ango = incl - Math.abs(c.apiceFrame.bustoIncl);
  const angoAffidabile = inclAffidabile && Math.abs(c.apiceFrame.bustoIncl) <= INCLINAZIONE_MAX_CREDIBILE;
  add('Angolazione', 'sci', 'angolazione', angoAffidabile ? puntiAlto(ango, SOGLIE.angolazione.ok, SOGLIE.angolazione.attenzione) : null,
    angoAffidabile ? `gambe ${ango >= 0 ? 'più' : 'meno'} inclinate del busto di ${Math.abs(ango).toFixed(0)}°` : 'misura non affidabile in questa curva');

  return out;
}

const segno = (x: number) => `${x > 0 ? '+' : ''}${x.toFixed(0)}`;

/**
 * Rotazione delle spalle verso l'esterno della curva, a inizio curva (primo 35%) e da metà curva in poi.
 * Positivo = sterno verso lo sci esterno (giusto), negativo = busto che ruota dentro la curva (errore).
 * L'errore combina le due fasi: 40% inizio, 60% da metà curva, dove Michele guarda di più.
 */
export function rotazioneVersoEsterno(c: Curva): { inizio: number; meta: number; errore: number } | null {
  const v = c.frames.map((x) => x.spalleRot).filter((x) => Number.isFinite(x));
  if (v.length < 4) return null;
  const k = c.lato === 'destra' ? 1 : -1;
  const n = v.length;
  const inizio = k * median(v.slice(0, Math.max(2, Math.ceil(n * 0.35))));
  const meta = k * median(v.slice(Math.floor(n * 0.5)));
  const P = SOGLIE.punte;
  if (inizio < -P.maxInterno || meta < -P.maxInterno) return null;
  const err = (x: number, tol: number) => Math.max(0, -x) * P.pesoInterno + Math.max(0, x - tol);
  return { inizio, meta, errore: 0.4 * err(inizio, P.esternoInizio) + 0.6 * err(meta, P.esternoMeta) };
}

/** Regolarità del ritmo tra le curve: coefficiente di variazione delle durate. */
export function giudicaRitmo(curve: Curva[]): Giudizio | null {
  if (curve.length < 3) return null;
  const d = curve.map((c) => c.fine - c.inizio);
  const m = d.reduce((a, b) => a + b, 0) / d.length;
  const cv = Math.sqrt(d.reduce((a, b) => a + (b - m) ** 2, 0) / d.length) / m;
  const esito = grade(cv, SOGLIE.ritmo.ok, SOGLIE.ritmo.attenzione);
  return {
    voce: 'Ritmo tra le curve', gruppo: 'sci', esito, punti: Math.round(puntiBasso(cv, SOGLIE.ritmo.ok, SOGLIE.ritmo.attenzione)), misura: `durata media ${m.toFixed(1)} s, variazione ${(cv * 100).toFixed(0)}%`,
    consiglio: esito === 'ok' ? undefined : 'Cerca curve tutte della stessa durata: conta il ritmo ad alta voce, uno-due, uno-due.',
  };
}

const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);

/** Punteggio 0-100 per voce, media su tutte le curve valutabili. */
export function punteggi(curve: Giudizio[][]): { voce: string; gruppo: Gruppo; punti: number }[] {
  const voci = curve[0] ?? [];
  return voci.map(({ voce, gruppo }) => {
    const v = curve.map((gs) => gs.find((g) => g.voce === voce)!.punti).filter((x) => !Number.isNaN(x));
    return { voce, gruppo, punti: v.length ? Math.round(avg(v)) : NaN };
  });
}

/** Simmetria: confronta il punteggio medio delle curve a destra con quelle a sinistra. */
export function simmetria(curve: Curva[], giudizi: Giudizio[][]): { destra: number; sinistra: number; esito: Esito } | null {
  const media = (lato: Curva['lato']) =>
    avg(curve.flatMap((c, i) => (c.lato === lato ? giudizi[i].map((g) => g.punti).filter((x) => !Number.isNaN(x)) : [])));
  const destra = media('destra'), sinistra = media('sinistra');
  if (Number.isNaN(destra) || Number.isNaN(sinistra)) return null;
  return { destra: Math.round(destra), sinistra: Math.round(sinistra),
    esito: grade(Math.abs(destra - sinistra), SOGLIE.simmetria.ok, SOGLIE.simmetria.attenzione) };
}

/**
 * Scala Carv. Il punteggio interno 0-100 (media dei criteri) viene riportato sulla scala dello Ski:IQ di Carv,
 * così gli allievi che usano Carv leggono numeri confrontabili.
 * Scala Carv (getcarv.com): sciatore medio ~100, mediana degli utenti Carv 115-120, intermedio 110-125,
 * esperto 125-140, professionista 140+.
 * Prima ancora (11/12/2026): video di Michele = Carv 156. Dal 12/12/2026 la valutazione è molto più rigida
 * (richiesta di Michele): il Livello 7 (dimostrazione nazionale, quasi perfetta) vale 75 interno = 140,
 * la soglia dei professionisti; per andare oltre serve una sciata senza errori in ogni curva.
 * Sopra gli 85 la scala sale più ripida: le misure dal video si saturano vicino al 100, mentre Carv distingue ancora.
 */
export const ANCORE_CARV: [number, number][] = [
  [0, 60], [40, 100], [55, 115], [65, 127], [75, 140], [85, 153], [100, 172],
];
export function scalaCarv(x: number): number {
  if (!valido(x)) return NaN;
  const v = Math.max(0, Math.min(100, x));
  for (let i = 1; i < ANCORE_CARV.length; i++) {
    const [x0, y0] = ANCORE_CARV[i - 1], [x1, y1] = ANCORE_CARV[i];
    if (v <= x1) return Math.round(y0 + ((v - x0) / (x1 - x0)) * (y1 - y0));
  }
  return ANCORE_CARV[ANCORE_CARV.length - 1][1];
}

/** Fasce sulla scala Carv (stessi confini dello Ski:IQ). */
export const FASCE = [
  { min: 155, nome: 'Maestro' },
  { min: 140, nome: 'Esperto' },
  { min: 125, nome: 'Avanzato' },
  { min: 110, nome: 'Intermedio' },
  { min: 0, nome: 'In crescita' },
];
export const fasciaCarv = (punti: number) =>
  valido(punti) ? (FASCE.find((f) => punti >= f.min) ?? FASCE[FASCE.length - 1]).nome : 'Non valutabile';
export const CURVE_MINIME = 4;        // Carving Score valido
export const CURVE_CLASSIFICA = 5;    // punteggio per la classifica con gli amici

/**
 * Carving Score: 70% i criteri del maestro, 30% le metriche degli sci, col criterio peggiore che pesa per il 25%, sulla scala Carv.
 * `base` è lo stesso punteggio su 0-100 (serve per il giudizio a 7 livelli).
 * È "valido" solo con almeno 4 curve analizzate: il video è la prova, niente punteggi gonfiati.
 */
export function carvingScore(p: { gruppo: Gruppo; punti: number }[], nCurve: number) {
  const base = Math.round(conAnelloDebole(p));
  const punti = scalaCarv(base);
  // senza curve non c'è punteggio: niente fascia, invece di bloccare l'app
  return { punti, base, fascia: fasciaCarv(punti), valido: nCurve >= CURVE_MINIME };
}

/** Punteggio di una singola curva su 0-100, con lo stesso peso del Carving Score. */
export function punteggioCurva(gs: Giudizio[]): number {
  return Math.round(conAnelloDebole(gs));
}

/** Quanto pesa il criterio peggiore sul voto (valutazione rigida): un errore grave non si nasconde nella media. */
export const PESO_PEGGIORE = 0.25;

/** 70% criteri del maestro + 30% sci, poi il criterio peggiore pesa per PESO_PEGGIORE. */
export function conAnelloDebole(p: { gruppo: Gruppo; punti: number }[]): number {
  const v = (g: Gruppo) => avg(p.filter((x) => x.gruppo === g && !Number.isNaN(x.punti)).map((x) => x.punti));
  const m = v('maestro'), s = v('sci');
  const media = Number.isNaN(s) ? m : Number.isNaN(m) ? s : 0.7 * m + 0.3 * s;
  const tutti = p.map((x) => x.punti).filter((x) => !Number.isNaN(x));
  if (!tutti.length || Number.isNaN(media)) return media;
  const peggiore = Math.min(...tutti);
  return peggiore < media ? (1 - PESO_PEGGIORE) * media + PESO_PEGGIORE * peggiore : media;
}

/**
 * Punteggio per la classifica, sulla scala Carv: la media delle migliori 5 curve consecutive.
 * Con meno di 5 curve non si entra in classifica.
 */
export function punteggioClassifica(perCurva: number[]): number | null {
  if (perCurva.length < CURVE_CLASSIFICA) return null;
  let best = -Infinity;
  for (let i = 0; i + CURVE_CLASSIFICA <= perCurva.length; i++) {
    best = Math.max(best, avg(perCurva.slice(i, i + CURVE_CLASSIFICA)));
  }
  return scalaCarv(Math.round(best));
}

/** Cosa si vuole vedere per ogni criterio, in parole di Michele (gli istruttori chiedono "qual è il valore giusto?"). */
export const OBIETTIVI: Record<string, string> = {
  'Spalle alle punte': 'inizio curva spalle verso le punte; da metà curva sterno verso lo sci esterno, di pochi gradi',
  'Posizione di base': 'gambe sempre flesse, anche in cambio curva; busto leggermente in avanti',
  'Spalle in bolla': `spalle orizzontali entro ${SOGLIE.spalle.ok}°, un po' di più se le gambe sono molto inclinate`,
  'Tempismo di curva': `spigolo pieno entro il ${SOGLIE.spigolo.ok * 100}% della curva`,
  'Posizione del bacino': 'bacino sopra i piedi, mai seduto dietro',
  'Angolo di spigolo': `gambe inclinate all'apice: da ${SOGLIE_ARCO_MEDIO.inclinazione.avanzato[0]}° nell'arco medio, da ${SOGLIE.inclinazione.avanzato[0]}° nell'arco corto`,
  'Sci paralleli': `tibie con la stessa inclinazione, entro ${SOGLIE.tibie.ok}°`,
  'Angolazione': `gambe più inclinate del busto di almeno ${SOGLIE.angolazione.ok}°`,
};

/** Punti di forza: i criteri migliori (almeno "molto buono", 82), i criteri del maestro prima a pari punteggio. */
export function puntiDiForza(p: { voce: string; gruppo: Gruppo; punti: number }[], max = 2): { voce: string; punti: number }[] {
  return p.filter((x) => Number.isFinite(x.punti) && x.punti >= 82)
    .sort((a, b) => b.punti - a.punti || (a.gruppo === 'maestro' ? -1 : 1))
    .slice(0, max).map(({ voce, punti }) => ({ voce, punti }));
}

/** Confronto tra due curve: di default la migliore e la peggiore (servono almeno 2 curve valutate). */
export function curveDaConfrontare(perCurva: number[]): [number, number] | null {
  const ok = perCurva.map((p, i) => ({ p, i })).filter((x) => Number.isFinite(x.p));
  if (ok.length < 2) return null;
  const ord = ok.slice().sort((a, b) => b.p - a.p || a.i - b.i);
  return [ord[0].i, ord[ord.length - 1].i];
}

/** Differenze criterio per criterio tra due curve, dalla più grande. Le voci non valutabili in una delle due restano in fondo. */
export function differenzeCurve(a: Giudizio[], b: Giudizio[]): { voce: string; a: number; b: number; diff: number }[] {
  const mb = new Map(b.map((g) => [g.voce, g.punti]));
  return a.map((g) => ({ voce: g.voce, a: g.punti, b: mb.get(g.voce) ?? NaN }))
    .map((x) => ({ ...x, diff: x.a - x.b }))
    .sort((x, y) => (Number.isNaN(y.diff) ? -1 : Math.abs(y.diff)) - (Number.isNaN(x.diff) ? -1 : Math.abs(x.diff)));
}

/** Il focus della volta scorsa (Carv: "un solo focus" per discesa): com'è andato oggi quel criterio. */
export function esitoFocus(prima: { focus?: string; punti: { voce: string; punti: number }[] } | undefined,
  ora: { voce: string; punti: number }[]): { voce: string; prima: number; ora: number; diff: number } | null {
  if (!prima?.focus) return null;
  const a = prima.punti.find((x) => x.voce === prima.focus)?.punti, b = ora.find((x) => x.voce === prima.focus)?.punti;
  if (a === undefined || b === undefined || !Number.isFinite(a) || !Number.isFinite(b)) return null;
  return { voce: prima.focus, prima: a, ora: b, diff: b - a };
}

/** Le 2-3 correzioni più importanti: prima i criteri del maestro, poi le voci peggiori. */
export function priorita(curve: Giudizio[][], max = 3): Giudizio[] {
  const conta = new Map<string, { g: Giudizio; peso: number }>();
  for (const g of curve.flat().filter((x) => x.consiglio)) {
    const p = (g.esito === 'da correggere' ? 2 : 1) * (g.gruppo === 'maestro' ? 1.5 : 1);
    const c = conta.get(g.voce);
    conta.set(g.voce, { g: c && c.g.esito === 'da correggere' ? c.g : g, peso: (c?.peso ?? 0) + p });
  }
  return [...conta.values()].sort((a, b) => b.peso - a.peso).slice(0, max).map((x) => x.g);
}

/** I momenti di una curva per la "sequenza" in un'immagine: inizio, metà verso l'apice, apice, metà verso la fine, fine. */
export function tempiSequenza(c: Pick<Curva, 'inizio' | 'apice' | 'fine'>): { t: number; nome: string }[] {
  const apice = Math.min(Math.max(c.apice, c.inizio), c.fine);
  return [
    { t: c.inizio, nome: 'inizio' },
    { t: (c.inizio + apice) / 2, nome: '' },
    { t: apice, nome: 'apice' },
    { t: (apice + c.fine) / 2, nome: '' },
    { t: c.fine, nome: 'fine' },
  ];
}

/**
 * Sposta ogni momento della sequenza sul fotogramma misurato più vicino (stessa curva, max 0,25 s):
 * così ogni immagine ha lo scheletro e l'inquadratura giusta. Se non ce n'è, il momento resta com'è.
 */
export function agganciaMisurati(momenti: { t: number; nome: string }[], misurati: number[], max = 0.25): { t: number; nome: string }[] {
  return momenti.map((m) => {
    let best = m.t, d = Infinity;
    for (const t of misurati) { const x = Math.abs(t - m.t); if (x < d) { d = x; best = t; } }
    return d <= max ? { ...m, t: best } : m;
  });
}

export type Fase = 'impostazione' | 'conduzione' | 'chiusura';
/**
 * Le tre fasi di una curva, stimate dall'inclinazione misurata: impostazione finché lo spigolo
 * non arriva al 70% del massimo, conduzione fino all'apice (massimo spigolo), poi chiusura.
 */
export function fasiCurva(c: Pick<Curva, 'inizio' | 'fine' | 'apice' | 'costruzioneSpigolo'>): { fase: Fase; da: number; a: number }[] {
  const apice = Math.min(Math.max(c.apice, c.inizio), c.fine);
  const t70 = Math.min(apice, c.inizio + Math.min(1, Math.max(0, c.costruzioneSpigolo)) * (c.fine - c.inizio));
  return [
    { fase: 'impostazione', da: c.inizio, a: t70 },
    { fase: 'conduzione', da: t70, a: apice },
    { fase: 'chiusura', da: apice, a: c.fine },
  ];
}
/** In che fase della curva si trova il tempo t (null se fuori dalla curva). */
export function faseA(c: Pick<Curva, 'inizio' | 'fine' | 'apice' | 'costruzioneSpigolo'>, t: number): Fase | null {
  if (t < c.inizio || t > c.fine) return null;
  return fasiCurva(c).find((f) => t < f.a)?.fase ?? 'chiusura';
}

/** La sequenza pronta: momenti agganciati ai fotogrammi misurati e chiamati con la loro fase (l'apice resta "apice"). */
export function sequenzaConFasi(c: Curva, misurati: number[]): { t: number; nome: string }[] {
  return agganciaMisurati(tempiSequenza(c), misurati).map((m, i) => ({ t: m.t, nome: i === 2 ? 'apice' : faseA(c, m.t) ?? '' }));
}

/** Tra due curve (spigoli che cambiano): l'indice della curva appena finita, o -1. */
export function cambioTraCurve(curve: Pick<Curva, 'inizio' | 'fine'>[], t: number): number {
  for (let i = 0; i + 1 < curve.length; i++) if (t > curve[i].fine && t < curve[i + 1].inizio && curve[i + 1].inizio - curve[i].fine <= 1.5) return i;
  return -1;
}

/**
 * Di quanto è cambiato ogni criterio rispetto all'analisi precedente (solo variazioni di almeno 3 punti:
 * sotto è rumore della misura). Vuoto se non c'è un'analisi precedente.
 */
export function variazioni(ora: { voce: string; punti: number }[], prima?: { punti: { voce: string; punti: number }[] } | null, soglia = 3): Map<string, number> {
  const m = new Map<string, number>();
  if (!prima) return m;
  for (const p of ora) {
    const q = prima.punti.find((x) => x.voce === p.voce);
    if (!q || !Number.isFinite(p.punti) || !Number.isFinite(q.punti)) continue;
    const d = Math.round(p.punti - q.punti);
    if (Math.abs(d) >= soglia) m.set(p.voce, d);
  }
  return m;
}

/** La curva «modello» per un criterio: quella dove l'allievo lo fa meglio, solo se lì è giudicato ok.
 *  Rivedersi quando si fa bene (autoosservazione) aiuta a ripetere il gesto. Null se nessuna curva è ok. */
export function curvaModello(giudizi: Giudizio[][], voce: string): { indice: number; punti: number } | null {
  let best: { indice: number; punti: number } | null = null;
  giudizi.forEach((gs, indice) => {
    const g = gs.find((x) => x.voce === voce);
    if (g && g.esito === 'ok' && Number.isFinite(g.punti) && (!best || g.punti > best.punti)) best = { indice, punti: g.punti };
  });
  return best;
}
