import { describe, expect, it } from 'vitest';
import { finestraClip } from './taglio';

describe('taglio automatico della clip', () => {
  it('va dalla prima all\'ultima curva con 0,8 s di margine', () => {
    expect(finestraClip(2, 20, [{ inizio: 5, fine: 6 }, { inizio: 6.5, fine: 9 }])).toEqual([4.2, 9.8]);
  });
  it('non esce dal tratto analizzato', () => {
    expect(finestraClip(4.5, 9.5, [{ inizio: 5, fine: 9 }])).toEqual([4.5, 9.5]);
  });
  it('senza curve tiene tutto il tratto', () => {
    expect(finestraClip(2, 20, [])).toEqual([2, 20]);
  });
});
