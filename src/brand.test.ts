import { describe, expect, it } from 'vitest';
import { linkCorrezione, MAESTRO } from './brand';

describe('messaggio per la correzione su WhatsApp', () => {
  it('contiene punteggio, curve e focus, e niente altro', () => {
    const u = linkCorrezione({ punti: 145.4, curve: 4, focus: 'Spalle in bolla', data: new Date('2026-12-19T10:00:00') });
    expect(u.startsWith(`${MAESTRO.whatsappLink}?text=`)).toBe(true);
    const t = decodeURIComponent(u.split('?text=')[1]);
    expect(t).toBe('Ciao Michele, vorrei una tua correzione video. Analisi del 19 dicembre: Carving Score 145, 4 curve, focus: Spalle in bolla. Ti mando il referto PDF e il video analizzato.');
  });
  it('senza focus e con una curva sola', () => {
    const t = decodeURIComponent(linkCorrezione({ punti: 120, curve: 1, data: new Date('2026-12-19T10:00:00') }).split('?text=')[1]);
    expect(t).toContain('Carving Score 120, 1 curva.');
  });
});
