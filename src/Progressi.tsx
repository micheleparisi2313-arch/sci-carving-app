import { scalaCarv } from './rules';
import { useState } from 'react';
import { filtraPeriodo, riepilogoGiornata, riepilogoStagione, type Periodo } from './stagione';
import type { VoceStorico } from './storage';

/** Carving Score sulla scala Carv: le analisi salvate prima dell'11/12/2026 erano su 100 e vengono convertite. */
const scoreCarv = (s: VoceStorico) => (s.scala === 'carv' ? s.score! : scalaCarv(s.score!));

/** Grafico del Carving Score nel tempo, sulla scala dello Ski:IQ di Carv. */
const PERIODI: [Periodo, string][] = [['30', 'Ultimi 30 giorni'], ['stagione', 'Stagione'], ['tutto', 'Tutto']];

export function Progressi({ storico }: { storico: VoceStorico[] }) {
  const [periodo, setPeriodo] = useState<Periodo>('tutto');
  const tutti = storico.filter((s) => typeof s.score === 'number');
  if (tutti.length < 2) return <p className="sub">Il grafico dei progressi compare dalla seconda analisi.</p>;
  const pts = [...filtraPeriodo(storico, periodo)].reverse().filter((s) => typeof s.score === 'number');
  const scelta = (
    <span className="ascolto-scelta periodo" role="radiogroup" aria-label="Periodo del grafico">
      {PERIODI.map(([v, t]) => (
        <button key={v} type="button" role="radio" aria-checked={periodo === v} className={periodo === v ? 'on' : ''} onClick={() => setPeriodo(v)}>{t}</button>
      ))}
    </span>
  );
  if (pts.length < 2) return <>{scelta}<p className="sub">In questo periodo ci sono meno di due analisi: scegli un periodo più lungo.</p></>;
  return <>{scelta}<Grafico pts={pts} /></>;
}

function Grafico({ pts }: { pts: VoceStorico[] }) {
  const W = 420, H = 200, L = 34, R = 6, T = 12, B = 26, MIN = 60, MAX = 180;
  const x = (i: number) => L + (i / (pts.length - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - (Math.min(MAX, Math.max(MIN, v)) - MIN) / (MAX - MIN)) * (H - T - B);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(scoreCarv(p)).toFixed(1)}`).join(' ');
  const passo = Math.ceil(pts.length / 6); // al massimo ~6 date sotto il grafico, se no si sovrappongono
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Carving Score nel tempo, sulla scala Carv">
      {[60, 90, 120, 150, 180].map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--line)" />
          <text x={L - 8} y={y(v) + 4} textAnchor="end" fontSize="13" fill="var(--muted)">{v}</text>
        </g>
      ))}
      <path d={line} fill="none" stroke="var(--larice)" strokeWidth="2.5" />
      {pts.map((p, i) => (
        <g key={p.data}>
          <circle cx={x(i)} cy={y(scoreCarv(p))} r="4" fill="var(--larice)" />
          {(i % passo === 0 || i === pts.length - 1) && <text x={x(i)} y={H - 6} textAnchor={pts.length > 1 && i === pts.length - 1 ? "end" : i === 0 ? "start" : "middle"} fontSize="13" fill="var(--muted)">
            {new Date(p.data).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}
          </text>}
        </g>
      ))}
    </svg>
  );
}

/** La tua stagione in poche righe: quanto hai sciato, il punteggio migliore, cosa è migliorato. */
export function RiepilogoStagione({ storico }: { storico: VoceStorico[] }) {
  const r = riepilogoStagione(storico);
  if (!r) return null;
  const d = r.ultimo - r.primo;
  return (
    <div className="stagione">
      <span className="stagione-eti">La tua stagione {r.nome}</span>
      <div className="stagione-numeri">
        <p><b>{r.analisi}</b><small>analisi</small></p>
        <p><b>{r.giorni}</b><small>{r.giorni === 1 ? 'giorno' : 'giorni'} sulla neve</small></p>
        {r.migliore && <p><b>{r.migliore.score}</b><small>migliore, {new Date(r.migliore.data).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}</small></p>}
        <p><b className={d >= 3 ? 'su' : d <= -3 ? 'giu' : ''}>{d > 0 ? `+${d}` : d}</b><small>dalla prima analisi</small></p>
      </div>
      {r.migliorati.length > 0 && (
        <p className="stagione-riga">Migliorati: {r.migliorati.map((m, i) => <span key={m.voce}>{i ? ', ' : ''}<b>{m.voce}</b> {m.da} → {m.a}</span>)}</p>
      )}
      {r.focus.fatti > 0 && <p className="stagione-riga">Focus riusciti: <b>{r.focus.riusciti} su {r.focus.fatti}</b></p>}
    </div>
  );
}

/** La giornata di oggi: con più discese analizzate, la migliore e come è cambiato il punteggio dalla prima. */
export function RiepilogoGiornata({ storico }: { storico: VoceStorico[] }) {
  const g = riepilogoGiornata(storico);
  if (!g) return null;
  const d = g.ultima - g.prima;
  return (
    <div className="stagione giornata">
      <span className="stagione-eti">La tua giornata</span>
      <div className="stagione-numeri">
        <p><b>{g.analisi}</b><small>discese analizzate</small></p>
        <p><b>{g.migliore}</b><small>la migliore{g.nomeMigliore ? `: ${g.nomeMigliore}` : ''}</small></p>
        <p><b className={d >= 3 ? 'su' : d <= -3 ? 'giu' : ''}>{d > 0 ? `+${d}` : d}</b><small>dalla prima di oggi</small></p>
      </div>
      <p className="stagione-riga">{d >= 3 ? 'Stai entrando nella giornata: continua così.' : d <= -3 ? 'Il punteggio è sceso dalla prima discesa di oggi: se senti la stanchezza, fai una pausa.' : 'Giornata costante.'}</p>
      {(g.su || g.giu) && (
        <p className="stagione-riga">
          {g.su && <>Dalla prima discesa è salito di più <b>{g.su.voce}</b> (+{g.su.diff}). </>}
          {g.giu && <>È sceso di più <b>{g.giu.voce}</b> (−{Math.abs(g.giu.diff)}).</>}
        </p>
      )}
      {g.prossimo && <p className="stagione-riga">Nella prossima discesa pensa a <b>{g.prossimo}</b>.</p>}
    </div>
  );
}
