import { describe, expect, it } from 'vitest';
import { testoReferto, type DatiVoce } from './voce';

const d: DatiVoce = {
  score: 145, fascia: 'Esperto', curve: 2, valido: true,
  forza: [{ voce: 'Sci paralleli' }], focus: { voce: 'Spalle in bolla', consiglio: 'Tieni le spalle orizzontali.' },
  perCurva: [{ lato: 'destra', punti: 148, giudizio: 'Ottimo', daCurare: null }, { lato: 'sinistra', punti: 125, giudizio: 'Discreto', daCurare: 'Posizione del bacino' }],
};

describe('referto letto ad alta voce', () => {
  it('breve: punteggio e una cosa sola', () => {
    const f = testoReferto(d, 'breve');
    expect(f).toHaveLength(2);
    expect(f[1]).toContain('Spalle in bolla');
  });
  it('completo: punti di forza e consiglio, senza le curve', () => {
    const f = testoReferto(d).join(' ');
    expect(f).toContain('Punti di forza'); expect(f).toContain('Tieni le spalle'); expect(f).not.toContain('Curva 1');
  });
  it('curva per curva: una frase per curva con cosa curare', () => {
    const f = testoReferto(d, 'curve');
    expect(f[1]).toBe('Curva 1 a destra: 148, ottimo.');
    expect(f[2]).toBe('Curva 2 a sinistra: 125, discreto. Da curare: Posizione del bacino.');
    expect(f.join(' ')).not.toContain('Punti di forza');
  });
});
