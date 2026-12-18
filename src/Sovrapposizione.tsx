import { EDGES } from './pose';
import { riquadro, sagomaNormalizzata, type Sagoma } from './sovrapponi';
import type { P2 } from './metrics';

type Lato = { pts: P2[] | null; nome: string; lato: string; sagoma?: Sagoma | null };

/** Le due sagome all'apice una sopra l'altra: A piena, B tratteggiata. */
export function Sovrapposizione({ a, b, nota }: { a: Lato; b: Lato; nota?: string }) {
  const specchia = a.lato !== b.lato;
  const sa = a.pts && sagomaNormalizzata(a.pts);
  const sb = b.sagoma ?? (b.pts && sagomaNormalizzata(b.pts, specchia));
  if (!sa || !sb) return <p className="sub">Non riesco a sovrapporre {b.sagoma ? 'la curva al Livello 7' : 'queste due curve'}: all'apice il busto non si vede abbastanza bene.</p>;
  const r = riquadro([sa, sb]);
  const linee = (s: Sagoma, cls: string) => [
    ...EDGES.filter(([i, j]) => s[i] && s[j]).map(([i, j]) => (
      <line key={`${cls}${i}-${j}`} className={cls} x1={s[i].x} y1={s[i].y} x2={s[j].x} y2={s[j].y} />
    )),
    s[0] && <circle key={`${cls}testa`} className={cls} cx={s[0].x} cy={s[0].y} r={0.16} />,
  ];
  return (
    <figure className="sovrapponi">
      <svg viewBox={`${r.x} ${r.y} ${r.w} ${r.h}`} role="img"
        aria-label={`${a.nome} e ${b.nome} all'apice, sovrapposte e allineate sul bacino`}>
        <line className="sv-bolla" x1={r.x} x2={r.x + r.w} y1={0} y2={0} />
        {linee(sb, 'sv-b')}
        {linee(sa, 'sv-a')}
      </svg>
      <figcaption>
        <span><i className="sv-seg sv-seg-a" /> {a.nome}</span>
        <span><i className="sv-seg sv-seg-b" /> {b.nome}{specchia ? ' (specchiata)' : ''}</span>
        <small>Sagome all'apice allineate sul bacino e alla stessa altezza del busto: conta solo la postura, non la distanza. La riga orizzontale è l'altezza del bacino.{specchia ? ' Le curve sono su lati diversi, quindi la B è ribaltata per confrontarle.' : ''}{nota ? ` ${nota}` : ''}</small>
      </figcaption>
    </figure>
  );
}
