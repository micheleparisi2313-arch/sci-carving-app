import { describe, expect, it } from 'vitest';
import { posaPiuVicina, riquadro, sagomaNormalizzata } from './sovrapponi';

const posa = (dx = 0, scala = 1) => {
  const pts = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0 }));
  const set = (i: number, x: number, y: number) => { pts[i] = { x: dx + x * scala, y: y * scala, v: 1 }; };
  set(11, 90, 100); set(12, 110, 100); set(23, 92, 150); set(24, 108, 150); set(27, 80, 250); set(28, 120, 250);
  return pts;
};

describe('sovrapposizione delle curve', () => {
  it('allinea sul bacino e porta il busto a 1, indipendentemente da posizione e distanza', () => {
    const a = sagomaNormalizzata(posa())!, b = sagomaNormalizzata(posa(300, 2))!;
    expect(a[23].x).toBeCloseTo(-0.16); expect(a[11].y).toBeCloseTo(-1);
    for (const i of [11, 12, 23, 24, 27, 28]) { expect(b[i].x).toBeCloseTo(a[i].x); expect(b[i].y).toBeCloseTo(a[i].y); }
  });
  it('lo specchio scambia sinistra e destra', () => {
    const a = sagomaNormalizzata(posa())!, m = sagomaNormalizzata(posa(), true)!;
    expect(m[28].x).toBeCloseTo(-a[27].x); expect(m[27].x).toBeCloseTo(-a[28].x);
  });
  it('niente sagoma se il tronco non si vede', () => {
    const p = posa(); p[24].v = 0.2;
    expect(sagomaNormalizzata(p)).toBeNull();
  });
  it('prende la posa misurata più vicina e contiene tutte le sagome', () => {
    const c = [{ t: 1, pose: null }, { t: 1.05, pose: { pts: posa() } }, { t: 1.5, pose: { pts: posa(5) } }];
    expect(posaPiuVicina(c, 1)).toBe(c[1].pose!.pts);
    expect(posaPiuVicina(c, 3)).toBeNull();
    const r = riquadro([sagomaNormalizzata(posa())!]);
    expect(r.y).toBeLessThan(-1); expect(r.y + r.h).toBeGreaterThan(2);
  });
});
