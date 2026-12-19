import { describe, expect, it } from 'vitest';
import { angleAt, lineTilt } from './metrics';
import { punteggioSeduto, puntiSpalle, giudizio7, puntiBasso, puntiAlto, riconosciArco, SOGLIE } from './rules';

describe('misure', () => {
  it('angolo retto', () => {
    expect(angleAt({ x: 1, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 })).toBeCloseTo(90);
  });
  it('spalle in bolla = 0 gradi', () => {
    expect(lineTilt({ x: 0, y: 10, v: 1 }, { x: 10, y: 10, v: 1 })).toBeCloseTo(0);
  });
  it('anche dietro i piedi e busto chiuso = più seduto', () => {
    expect(punteggioSeduto(-40, 93)).toBeGreaterThan(punteggioSeduto(10, 116));
  });
});

import { carvingScore, scalaCarv, fasciaCarv } from './rules';
describe('Carving Score', () => {
  it('pesa 70% maestro e 30% sci', () => {
    const r = carvingScore([{ gruppo: 'maestro', punti: 90 }, { gruppo: 'sci', punti: 80 }], 6);
    // media 87, il criterio peggiore (80) pesa per il 25%: 0,75 x 87 + 0,25 x 80 = 85,25
    expect(r.base).toBe(85);
    expect(r.punti).toBe(scalaCarv(85));
    expect(r.valido).toBe(true);
  });
  it('rigido: un criterio da correggere abbassa il voto anche se la media è alta', () => {
    const tuttiBuoni = carvingScore([90, 90, 90, 90].map((punti) => ({ gruppo: 'maestro' as const, punti })), 6);
    const unoGrave = carvingScore([90, 90, 90, 30].map((punti) => ({ gruppo: 'maestro' as const, punti })), 6);
    expect(tuttiBuoni.base).toBe(90);
    expect(unoGrave.base).toBeLessThanOrEqual(64);
  });
  it('è provvisorio con meno di 4 curve', () => {
    expect(carvingScore([{ gruppo: 'maestro', punti: 80 }], 3).valido).toBe(false);
  });
});

import { punteggioClassifica } from './rules';
describe('classifica', () => {
  it('serve almeno 5 curve', () => {
    expect(punteggioClassifica([80, 80, 80, 80])).toBeNull();
  });
  it('prende le migliori 5 curve di fila', () => {
    expect(punteggioClassifica([20, 90, 90, 90, 90, 90, 20])).toBe(scalaCarv(90));
  });
});

describe('spalle in bolla, tarate sugli istruttori nazionali', () => {
  it('valutazione rigida: a forte inclinazione le spalle a 23-36° sono solo "sufficiente-discreto"', () => {
    // prima (taratura clemente) valevano "buono"; dal 12/12/2026 Michele vuole le spalle davvero in bolla
    const p = [puntiSpalle(36, 63), puntiSpalle(29, 67), puntiSpalle(23, 44), puntiSpalle(35, 39)];
    const media = p.reduce((a, b) => a + b, 0) / p.length;
    expect(media).toBeGreaterThanOrEqual(55);
    expect(media).toBeLessThan(68);
  });
  it('con poca inclinazione resta severo', () => {
    expect(puntiSpalle(30, 10)).toBeLessThan(55);
  });
});

describe('taratura sul livello 7 (riferimento di Michele)', () => {
  it('rigido: perfetto solo sotto un quarto della soglia ok', () => {
    expect(puntiBasso(10, 40, 60)).toBe(100);
    expect(puntiBasso(20, 40, 60)).toBeLessThan(95);
    expect(puntiBasso(40, 40, 60)).toBe(75);
    expect(puntiBasso(60, 40, 60)).toBe(50);
  });
  it('angolo di spigolo: 100 solo al top, il livello 7 (45-50°) è "ottimo/molto buono" e non più perfetto', () => {
    const [ok, att, top] = SOGLIE.inclinazione.avanzato;
    expect(puntiAlto(top, ok, att, top)).toBe(100);
    expect(puntiAlto(ok, ok, att, top)).toBe(75);
    expect(giudizio7(puntiAlto(50, ok, att, top))).not.toBe('perfetto');
  });
});

describe('arco corto e arco medio', () => {
  const curve = (durate: number[]) => durate.map((d, i) => ({ inizio: i * 2, fine: i * 2 + d })) as unknown as Parameters<typeof riconosciArco>[0];
  it('riconosce l\'arco dalla durata delle curve (valori del livello 7)', () => {
    expect(riconosciArco(curve([0.73, 0.73, 0.6, 0.6, 0.47, 0.6]))).toBe('corto');
    expect(riconosciArco(curve([1.07, 0.93, 0.6, 1.53, 2.07]))).toBe('medio');
  });
  it('nell\'arco medio le spalle hanno più tolleranza', () => {
    expect(puntiSpalle(30, 65, 'medio')).toBeGreaterThan(puntiSpalle(30, 65, 'corto'));
  });
});

describe('robustezza (iPhone)', () => {
  it('giudizio7 non si blocca con valori non validi', () => {
    for (const x of [NaN, undefined, null, -5, Infinity]) expect(giudizio7(x as number)).toBeTypeOf('string');
    expect(giudizio7(-5)).toBe('insufficiente');
  });
  it('carvingScore senza curve non si blocca', () => {
    const sc = carvingScore([], 0);
    expect(sc.fascia).toBe('Non valutabile');
    expect(sc.valido).toBe(false);
  });
});

describe('scala Carv (valutazione rigida dal 12/12/2026)', () => {
  it('il livello 7 (75 su 100 con le regole rigide) vale 140, la soglia dei professionisti', () => {
    expect(scalaCarv(75)).toBe(140);
    expect(fasciaCarv(140)).toBe('Esperto');
  });
  it('rispetta le fasce di Carv: medio ~100, esperto 125-140, professionista 140+', () => {
    expect(scalaCarv(40)).toBe(100);
    expect(scalaCarv(65)).toBe(127);
    expect(scalaCarv(100)).toBeGreaterThan(165);
    expect(fasciaCarv(scalaCarv(85))).toBe('Esperto');
  });
  it('cresce sempre', () => {
    for (let x = 1; x <= 100; x++) expect(scalaCarv(x)).toBeGreaterThanOrEqual(scalaCarv(x - 1));
  });
});

import { trovaCurve } from './turns';
describe('curve', () => {
  const m = (g: number | null) => (g === null ? null : ({ gambeIncl: g } as never));
  const serie = (gs: (number | null)[]) => gs.map((g, i) => ({ t: i / 15, m: m(g) }));
  it('un buco breve non spezza una curva in due', () => {
    const gs = [...Array(10).fill(-30), null, null, null, ...Array(10).fill(-60), ...Array(10).fill(50)];
    const c = trovaCurve(serie(gs));
    expect(c.map((x) => x.lato)).toEqual(['sinistra', 'destra']);
  });
  it("l'arco medio si riconosce dal tempo tra gli apici (video di Michele)", () => {
    const c = [0.8, 2.2, 3.8, 5.1, 6.8].map((a, i) => ({ inizio: a - 0.3, fine: a + 0.3, apice: a, lato: i % 2 ? 'destra' : 'sinistra' }));
    expect(riconosciArco(c as never)).toBe('medio');
  });
});

import { giudicaCurva } from './rules';
describe('valutazione rigida: le misure impossibili non contano', () => {
  const f = (gambeIncl: number) => ({ ginocchio: 150, anca: 120, spalleIncl: 5, gambeIncl, bustoIncl: 10, spalleVsSci: 10, spalleRot: 10, ancheAvanti: 0, tibieDiff: 5, vista: 'misto' as const, visibilita: 1 });
  const curva = (g: number) => ({ inizio: 0, fine: 1, apice: 0.5, lato: 'destra' as const, frames: [f(g), f(g), f(g)], apiceFrame: f(g), costruzioneSpigolo: 0.2 });
  it('gambe a 125° (scheletro letto male) = angolo di spigolo e angolazione non valutabili', () => {
    const gs = giudicaCurva(curva(125), 'avanzato', 'medio');
    expect(gs.find((g) => g.voce === 'Angolo di spigolo')!.esito).toBe('non valutabile');
    expect(gs.find((g) => g.voce === 'Angolazione')!.esito).toBe('non valutabile');
  });
  it('gambe a 60° restano valutate', () => {
    expect(giudicaCurva(curva(60), 'avanzato', 'medio').find((g) => g.voce === 'Angolo di spigolo')!.esito).not.toBe('non valutabile');
  });
});

import { rotazioneVersoEsterno } from './rules';
describe('spalle alle punte (Michele, 14/12/2026)', () => {
  const f = (spalleRot: number) => ({ ginocchio: 150, anca: 120, spalleIncl: 5, gambeIncl: 40, bustoIncl: 10, spalleVsSci: 10, spalleRot, ancheAvanti: 0, tibieDiff: 5, vista: 'fronte' as const, visibilita: 1 });
  const curva = (lato: 'destra' | 'sinistra', inizio: number, meta: number) => {
    const frames = [inizio, inizio, inizio, inizio, meta, meta, meta, meta, meta, meta].map(f);
    return { inizio: 0, fine: 1, apice: 0.5, lato, frames, apiceFrame: frames[5], costruzioneSpigolo: 0.2 };
  };
  it('spalle alle punte a inizio curva e sterno verso lo sci esterno da metà curva = nessun errore', () => {
    expect(rotazioneVersoEsterno(curva('destra', 5, 25))!.errore).toBe(0);
    expect(rotazioneVersoEsterno(curva('sinistra', -5, -25))!.errore).toBe(0);
  });
  it('busto che ruota dentro la curva = errore', () => {
    expect(rotazioneVersoEsterno(curva('destra', -20, -30))!.errore).toBeGreaterThan(30);
    expect(giudicaCurva(curva('sinistra', 20, 30), 'avanzato', 'medio').find((g) => g.voce === 'Spalle alle punte')!.esito).toBe('da correggere');
  });
  it('flesso-estensione non è più un criterio', () => {
    expect(giudicaCurva(curva('destra', 5, 25), 'avanzato', 'medio').map((g) => g.voce)).not.toContain('Flesso-estensione');
  });
});

import { puntiDiForza } from './rules';
describe('punti di forza', () => {
  it('i due criteri migliori da 82 in su, prima quelli del maestro', () => {
    const p = [
      { voce: 'A', gruppo: 'sci' as const, punti: 90 }, { voce: 'B', gruppo: 'maestro' as const, punti: 90 },
      { voce: 'C', gruppo: 'maestro' as const, punti: 81 }, { voce: 'D', gruppo: 'sci' as const, punti: NaN },
    ];
    expect(puntiDiForza(p).map((x) => x.voce)).toEqual(['B', 'A']);
    expect(puntiDiForza([{ voce: 'C', gruppo: 'maestro', punti: 70 }])).toEqual([]);
  });
});

import { affidabilita } from './affidabilita';
describe('affidabilità dell\'analisi', () => {
  const m = { ginocchio: 150, anca: 120, spalleIncl: 5, gambeIncl: 40, bustoIncl: 10, spalleVsSci: 10, spalleRot: 10, ancheAvanti: 0, tibieDiff: 5, vista: 'fronte' as const, visibilita: 0.95 };
  const curva = { inizio: 0, fine: 1, apice: 0.5, lato: 'destra' as const, frames: [], apiceFrame: m, costruzioneSpigolo: 0.2 };
  it('tutti i fotogrammi misurati = alta, metà persi = bassa', () => {
    const tutti = Array.from({ length: 10 }, (_, i) => ({ t: i / 10, m }));
    expect(affidabilita(tutti, [curva])!.livello).toBe('alta');
    const meta = tutti.map((c, i) => (i % 2 ? { ...c, m: null } : c));
    expect(affidabilita(meta, [curva])!.livello).toBe('bassa');
  });
});

import { OBIETTIVI } from './rules';
describe('obiettivi', () => {
  it('ogni criterio ha il suo obiettivo scritto', () => {
    const m = { ginocchio: 150, anca: 120, spalleIncl: 5, gambeIncl: 40, bustoIncl: 10, spalleVsSci: 10, spalleRot: 10, ancheAvanti: 0, tibieDiff: 5, vista: 'misto' as const, visibilita: 1 };
    const c = { inizio: 0, fine: 1, apice: 0.5, lato: 'destra' as const, frames: [m, m, m, m, m], apiceFrame: m, costruzioneSpigolo: 0.2 };
    for (const g of giudicaCurva(c, 'avanzato', 'medio')) expect(OBIETTIVI[g.voce], g.voce).toBeTruthy();
  });
});

import { curveDaConfrontare, differenzeCurve } from './rules';
describe('confronto tra due curve', () => {
  it('propone la migliore e la peggiore, ignorando le curve non valutabili', () => {
    expect(curveDaConfrontare([70, NaN, 90, 60, 90])).toEqual([2, 3]);
    expect(curveDaConfrontare([80])).toBeNull();
  });
  it('ordina le differenze dalla più grande, le non valutabili in fondo', () => {
    const g = (voce: string, punti: number) => ({ voce, gruppo: 'maestro' as const, esito: 'ok' as const, punti, misura: '' });
    const d = differenzeCurve([g('A', 80), g('B', 90), g('C', NaN)], [g('A', 75), g('B', 60), g('C', 50)]);
    expect(d.map((x) => x.voce)).toEqual(['B', 'A', 'C']);
    expect(d[0].diff).toBe(30);
  });
});

describe('spalle alle punte: misure impossibili', () => {
  it('una rotazione di oltre 45° verso l\'interno è un errore del modello, non un voto', () => {
    const m = (r: number) => ({ ginocchio: 150, anca: 120, spalleIncl: 5, gambeIncl: 40, bustoIncl: 10, spalleVsSci: 10, spalleRot: r, ancheAvanti: 0, tibieDiff: 5, vista: 'misto' as const, visibilita: 1 });
    const c = (r: number) => ({ inizio: 0, fine: 1, apice: 0.5, lato: 'sinistra' as const, frames: [m(r), m(r), m(r), m(r), m(r)], apiceFrame: m(r), costruzioneSpigolo: 0.2 });
    expect(rotazioneVersoEsterno(c(70))).toBeNull();
    expect(rotazioneVersoEsterno(c(-20))?.meta).toBe(20);
  });
});

import { angoloLinea } from './linee';
describe('linee di correzione', () => {
  it("l'angolo è rispetto all'orizzontale, da 0 a 90°", () => {
    expect(angoloLinea({ a: { x: 0, y: 0 }, b: { x: 10, y: 0 } })).toBe(0);
    expect(angoloLinea({ a: { x: 10, y: 10 }, b: { x: 0, y: 0 } })).toBe(45);
    expect(angoloLinea({ a: { x: 0, y: 0 }, b: { x: 0, y: -5 } })).toBe(90);
  });
});

import { esitoFocus } from './rules';
describe('focus della volta scorsa', () => {
  it('dice com\'è andato oggi il criterio su cui si lavorava', () => {
    const prima = { focus: 'Spalle in bolla', punti: [{ voce: 'Spalle in bolla', punti: 60 }] };
    expect(esitoFocus(prima, [{ voce: 'Spalle in bolla', punti: 72 }])).toEqual({ voce: 'Spalle in bolla', prima: 60, ora: 72, diff: 12 });
    expect(esitoFocus({ punti: [] }, [{ voce: 'Spalle in bolla', punti: 72 }])).toBeNull();
    expect(esitoFocus(prima, [{ voce: 'Spalle in bolla', punti: NaN }])).toBeNull();
  });
});

import { riepilogoStagione } from './stagione';
describe('riepilogo di stagione', () => {
  const v = (data: string, score: number, spalle: number, focus?: string) =>
    ({ data, nome: 'x', curve: 6, score, scala: 'carv' as const, punti: [{ voce: 'Spalle in bolla', punti: spalle }, { voce: 'Sci paralleli', punti: 80 }], focus });
  it('conta solo la stagione in corso e trova miglioramenti e focus riusciti', () => {
    const st = [v('2026-12-14T10:00:00Z', 141, 72), v('2026-12-12T10:00:00Z', 136, 60, 'Spalle in bolla'), v('2026-03-01T10:00:00Z', 150, 90)];
    const r = riepilogoStagione(st, new Date('2026-12-15T10:00:00Z'))!;
    expect(r.nome).toBe('2026/27');
    expect(r.analisi).toBe(2);
    expect(r.migliore?.score).toBe(141);
    expect(r.primo).toBe(136); expect(r.ultimo).toBe(141);
    expect(r.migliorati).toEqual([{ voce: 'Spalle in bolla', da: 60, a: 72 }]);
    expect(r.focus).toEqual({ fatti: 1, riusciti: 1 });
  });
  it('con una sola analisi non c\'è riepilogo', () => {
    expect(riepilogoStagione([v('2026-12-14T10:00:00Z', 141, 72)], new Date('2026-12-15'))).toBeNull();
  });
});

import { apicePulito } from './turns';
describe("apice pulito", () => {
  it("una lettura sbagliata all'apice non cambia la misura", () => {
    const m = (s: number) => ({ ginocchio: 150, anca: 120, spalleIncl: s, gambeIncl: 40, bustoIncl: 10, spalleVsSci: 10, spalleRot: 10, ancheAvanti: 0, tibieDiff: 5, vista: 'misto' as const, visibilita: 1 });
    const seg = [4, 5, 25, 6, 5].map((s, i) => ({ t: i / 15, m: m(s) }));
    const a = apicePulito(seg, 2);
    expect(a.spalleIncl).toBe(5);
    expect(a.vista).toBe('misto');
  });
});

import { testoReferto } from './voce';
describe('referto a voce', () => {
  it('dice punteggio, focus e punti di forza in frasi intere', () => {
    const f = testoReferto({ score: 143, fascia: 'Esperto', curve: 7, valido: true, forza: [{ voce: 'Angolazione' }],
      focus: { voce: 'Posizione di base', consiglio: 'Gambe sempre flesse.' }, focusPrima: { voce: 'Posizione di base', prima: 60, ora: 68, diff: 8 } });
    expect(f[0]).toBe('Carving Score 143: esperto, su 7 curve.');
    expect(f.join(' ')).toContain('salito da 60 a 68');
    expect(f.at(-2)).toBe('Il tuo focus per la prossima discesa: Posizione di base.');
    expect(f.at(-1)).toBe('Gambe sempre flesse.');
  });
});

import { creaLinkSfida, esitoSfida, leggiSfida, nomePulito } from './sfida';
describe('sfida un amico', () => {
  it('il link porta solo nome pulito e punteggio, e si rilegge', () => {
    const l = creaLinkSfida('https://x.github.io/sci-carving-app/?debug#guida', 144, ' Marco <script> 123 ');
    expect(l).toBe('https://x.github.io/sci-carving-app/?sfida=144&da=Marco+script');
    expect(leggiSfida(new URL(l).search)).toEqual({ punti: 144, da: 'Marco script' });
  });
  it('ignora sfide fuori scala e dà un nome di ripiego', () => {
    expect(leggiSfida('?sfida=999')).toBeNull();
    expect(leggiSfida('?sfida=abc')).toBeNull();
    expect(leggiSfida('?sfida=130')).toEqual({ punti: 130, da: 'Un amico' });
    expect(nomePulito("D'Angelo-Rossi Maria Teresa Lunga")).toBe("D'Angelo-Rossi Maria");
  });
  it('dice chi ha vinto', () => {
    expect(esitoSfida(146, 144).testo).toBe('Hai vinto di 2');
    expect(esitoSfida(139, 144)).toEqual({ vinta: false, diff: -5, testo: 'Ti mancano 5 punti' });
    expect(esitoSfida(144, 144).vinta).toBeNull();
  });
});

import { angoloTraLinee } from './linee';
describe('angolo tra due linee', () => {
  it('non dipende dal verso in cui si traccia', () => {
    const o = { a: { x: 0, y: 0 }, b: { x: 10, y: 0 } };
    expect(angoloTraLinee(o, { a: { x: 0, y: 0 }, b: { x: 10, y: 10 } })).toBe(45);
    expect(angoloTraLinee(o, { a: { x: 10, y: 10 }, b: { x: 0, y: 0 } })).toBe(45);
    expect(angoloTraLinee(o, { a: { x: 0, y: 0 }, b: { x: -10, y: 2 } })).toBe(11);
  });
});

describe('affidabilità: sciatore piccolo', () => {
  const m = { ginocchio: 150, anca: 120, spalleIncl: 5, gambeIncl: 40, bustoIncl: 10, spalleVsSci: 10, spalleRot: 10, ancheAvanti: 0, tibieDiff: 5, vista: 'fronte' as const, visibilita: 0.95 };
  const curva = { inizio: 0, fine: 1, apice: 0.5, lato: 'destra' as const, frames: [], apiceFrame: m, costruzioneSpigolo: 0.2 };
  const posa = (alto: number) => ({ pts: Array.from({ length: 33 }, (_, i) => ({ y: i >= 11 && i <= 28 ? ((i - 11) / 17) * alto : 0 })) });
  it('sotto 70 px avvisa e scende a media, sopra resta alta', () => {
    const piccolo = Array.from({ length: 10 }, (_, i) => ({ t: i / 10, m, pose: posa(55) }));
    const a = affidabilita(piccolo, [curva])!;
    expect(a.livello).toBe('media'); expect(a.altezza).toBe(55); expect(a.motivo).toContain('sciatore piccolo');
    const grande = Array.from({ length: 10 }, (_, i) => ({ t: i / 10, m, pose: posa(140) }));
    expect(affidabilita(grande, [curva])!.livello).toBe('alta');
  });
});

describe('cerchi sul fermo immagine', () => {
  it('i cerchi non contano per gli angoli tra le linee', async () => {
    const { soloLinee } = await import('./linee');
    const l = { a: { x: 0, y: 0 }, b: { x: 10, y: 0 } };
    const c = { a: { x: 5, y: 5 }, b: { x: 9, y: 5 }, forma: 'cerchio' as const };
    expect(soloLinee([l, c, l])).toHaveLength(2);
    expect(soloLinee([c])).toHaveLength(0);
  });
});

describe('frecce sul fermo immagine', () => {
  it('la punta sta dietro la fine, simmetrica, e la freccia non conta negli angoli', async () => {
    const { puntaFreccia, soloLinee } = await import('./linee');
    const [p1, p2] = puntaFreccia({ x: 0, y: 0 }, { x: 100, y: 0 }, 10);
    expect(p1.x).toBeLessThan(100); expect(p2.x).toBeCloseTo(p1.x);
    expect(p1.y).toBeCloseTo(-p2.y);
    expect(soloLinee([{ a: { x: 0, y: 0 }, b: { x: 1, y: 1 }, forma: 'freccia' }])).toHaveLength(0);
  });
});

describe('sequenza della curva', () => {
  it('cinque momenti in ordine, apice al centro', async () => {
    const { tempiSequenza } = await import('./rules');
    const m = tempiSequenza({ inizio: 2, apice: 3, fine: 5 });
    expect(m.map((x) => x.t)).toEqual([2, 2.5, 3, 4, 5]);
    expect(m[2].nome).toBe('apice');
    // apice fuori dalla curva (dato sporco): resta dentro
    expect(tempiSequenza({ inizio: 2, apice: 9, fine: 5 })[2].t).toBe(5);
  });
});

describe('sequenza sui fotogrammi misurati', () => {
  it('aggancia al misurato più vicino entro 0,25 s', async () => {
    const { agganciaMisurati } = await import('./rules');
    const m = agganciaMisurati([{ t: 1, nome: 'inizio' }, { t: 2, nome: '' }], [0.9, 1.5, 2.4]);
    expect(m[0]).toEqual({ t: 0.9, nome: 'inizio' });
    expect(m[1].t).toBe(2); // 2.4 è troppo lontano
  });
});

describe('fasi della curva', () => {
  it('impostazione fino al 70% dello spigolo, conduzione fino all\'apice, poi chiusura', async () => {
    const { fasiCurva, faseA } = await import('./rules');
    const c = { inizio: 0, fine: 2, apice: 1.2, costruzioneSpigolo: 0.3 };
    expect(fasiCurva(c).map((f) => [f.fase, f.da, f.a])).toEqual([['impostazione', 0, 0.6], ['conduzione', 0.6, 1.2], ['chiusura', 1.2, 2]]);
    expect(faseA(c, 0.1)).toBe('impostazione');
    expect(faseA(c, 1)).toBe('conduzione');
    expect(faseA(c, 1.9)).toBe('chiusura');
    expect(faseA(c, 2.5)).toBeNull();
    // spigolo pieno dopo l'apice (dato sporco): la conduzione non va oltre l'apice
    expect(fasiCurva({ ...c, costruzioneSpigolo: 0.9 })[0].a).toBe(1.2);
  });
});

describe('sequenza con le fasi e cambio tra curve', () => {
  it('nomina i fotogrammi con la fase', async () => {
    const { sequenzaConFasi, cambioTraCurve } = await import('./rules');
    const c = { inizio: 0, fine: 2, apice: 1.2, costruzioneSpigolo: 0.3, lato: 'destra', frames: [], apiceFrame: {} } as never;
    expect(sequenzaConFasi(c, []).map((m) => m.nome)).toEqual(['impostazione', 'conduzione', 'apice', 'chiusura', 'chiusura']);
    const curve = [{ inizio: 0, fine: 2 }, { inizio: 2.6, fine: 4 }, { inizio: 8, fine: 9 }];
    expect(cambioTraCurve(curve, 2.3)).toBe(0);
    expect(cambioTraCurve(curve, 5)).toBe(-1); // pausa lunga: non è un cambio
  });
});

describe('variazioni rispetto alla volta scorsa', () => {
  it('solo cambi di almeno 3 punti, niente senza analisi precedente', async () => {
    const { variazioni } = await import('./rules');
    const ora = [{ voce: 'A', punti: 80 }, { voce: 'B', punti: 70 }, { voce: 'C', punti: NaN }, { voce: 'D', punti: 60 }];
    const v = variazioni(ora, { punti: [{ voce: 'A', punti: 72 }, { voce: 'B', punti: 69 }, { voce: 'C', punti: 50 }, { voce: 'D', punti: 66 }] });
    expect([...v]).toEqual([['A', 8], ['D', -6]]);
    expect(variazioni(ora, null).size).toBe(0);
  });
});

describe('tasti rapidi del lettore', () => {
  it('mappa i tasti e trova la curva vicina', async () => {
    const { azioneTasto, apiceVicino } = await import('./tasti');
    expect(azioneTasto(' ', false)).toBe('play');
    expect(azioneTasto('ArrowRight', false)).toBe('avanti');
    expect(azioneTasto('ArrowRight', true)).toBe('curvaDopo');
    expect(azioneTasto('x', false)).toBeNull();
    expect(apiceVicino([3, 1, 5], 3, 1)).toBe(5);
    expect(apiceVicino([3, 1, 5], 3, -1)).toBe(1);
    expect(apiceVicino([3, 1, 5], 5, 1)).toBeNull();
  });
});

describe('la giornata sulla neve', () => {
  it('migliore, prima e ultima di oggi; niente con una sola analisi', async () => {
    const { riepilogoGiornata } = await import('./stagione');
    const oggi = new Date('2026-12-16T15:00:00');
    const v = (ora: string, score: number, nome = 'x') => ({ data: new Date(`2026-12-16T${ora}`).toISOString(), nome, curve: 6, score, scala: 'carv' as const, punti: [] });
    const g = riepilogoGiornata([v('14:00:00', 138, 'c'), v('10:00:00', 130, 'a'), v('12:00:00', 141, 'b'), { ...v('09:00:00', 150), data: '2026-12-10T09:00:00Z' }], oggi);
    expect(g).toMatchObject({ analisi: 3, migliore: 141, prima: 130, ultima: 138, nomeMigliore: 'b', su: null, giu: null, prossimo: null });
    expect(riepilogoGiornata([v('10:00:00', 130)], oggi)).toBeNull();
  });
  it('dice il criterio salito e quello sceso di più, e su cosa lavorare dopo', async () => {
    const { riepilogoGiornata } = await import('./stagione');
    const oggi = new Date('2026-12-16T15:00:00');
    const v = (ora: string, punti: [string, number][], focus?: string) => ({ data: new Date(`2026-12-16T${ora}`).toISOString(), nome: 'x', curve: 6, score: 140, scala: 'carv' as const, punti: punti.map(([voce, p]) => ({ voce, punti: p })), focus });
    const g = riepilogoGiornata([
      v('10:00:00', [['Spalle in bolla', 60], ['Angolazione', 80], ['Sci paralleli', 70]]),
      v('14:00:00', [['Spalle in bolla', 75], ['Angolazione', 72], ['Sci paralleli', 73]], 'Angolazione'),
    ], oggi)!;
    expect(g.su).toEqual({ voce: 'Spalle in bolla', diff: 15 });
    expect(g.giu).toEqual({ voce: 'Angolazione', diff: -8 });
    expect(g.prossimo).toBe('Angolazione');
  });
});

describe('salvare e riprendere lo storico', () => {
  it('unisce senza doppioni e scarta voci rotte', async () => {
    const { unisciStorico, fileStorico } = await import('./storage');
    const v = (data: string, score: number) => ({ data, nome: 'x', curve: 5, score, scala: 'carv' as const, punti: [] });
    const attuale = [v('2026-12-15T10:00:00Z', 140)];
    const salvato = JSON.stringify({ app: 'sci-carving', storico: [v('2026-12-15T10:00:00Z', 140), v('2026-12-10T10:00:00Z', 132), { data: 'boh' }, v('2026-12-16T10:00:00Z', 145)] });
    const r = unisciStorico(attuale, salvato);
    expect(r.aggiunte).toBe(2);
    expect(r.storico.map((x) => x.score)).toEqual([145, 140, 132]);
    expect(() => unisciStorico(attuale, 'ciao')).toThrow();
    expect(fileStorico(attuale, new Date('2026-12-17T00:00:00Z')).name).toBe('storico-sci-carving-2026-12-17.json');
  });
});

import { curvaModello, type Esito, type Giudizio } from './rules';
describe('curva modello per il focus', () => {
  const g = (voce: string, esito: Esito, punti: number): Giudizio => ({ voce, gruppo: 'maestro', esito, punti, misura: '' });
  it('sceglie la curva dove il criterio è fatto meglio, solo se ok', () => {
    const gs = [[g('Spalle in bolla', 'attenzione', 70)], [g('Spalle in bolla', 'ok', 88)], [g('Spalle in bolla', 'ok', 95)], [g('Spalle in bolla', 'da correggere', 40)]];
    expect(curvaModello(gs, 'Spalle in bolla')).toEqual({ indice: 2, punti: 95 });
    expect(curvaModello([[g('Spalle in bolla', 'attenzione', 70)]], 'Spalle in bolla')).toBeNull();
    expect(curvaModello(gs, 'Angolazione')).toBeNull();
  });
});

import { filtraPeriodo } from './stagione';
describe('periodo del grafico dei progressi', () => {
  it('ultimi 30 giorni, stagione (dal 1° ottobre) e tutto', () => {
    const oggi = new Date('2026-12-17T12:00:00Z');
    const st = ['2026-12-10', '2026-11-01', '2026-03-01'].map((d) => ({ data: `${d}T10:00:00Z`, nome: '', curve: 6, score: 140, scala: 'carv' as const, valido: true, punti: [] }));
    expect(filtraPeriodo(st, '30', oggi)).toHaveLength(1);
    expect(filtraPeriodo(st, 'stagione', oggi)).toHaveLength(2);
    expect(filtraPeriodo(st, 'tutto', oggi)).toHaveLength(3);
  });
});

import { CHIAVI_PERSONALI } from './storage';
describe('cancella i miei dati', () => {
  it('copre storico, nome per le sfide e preferenze', () => {
    for (const k of ['storico-v1', 'nome-sfida', 'livello', 'sole', 'ascolto', 'installa-chiuso']) expect(CHIAVI_PERSONALI).toContain(k);
  });
});
