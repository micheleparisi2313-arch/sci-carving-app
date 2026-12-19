// Il marchio di Michele Parisi, maestro di sci: logo, foto e due righe su di lui.
// Usato nel referto PDF, nel video analizzato e nell'app. I testi seguono il suo tono: pochi, densi, giusti.

export const MAESTRO = {
  nome: 'Michele Parisi',
  ruolo: 'Maestro di sci · ex agonista di sci alpino',
  tagline: 'Metodo, cura, costanza.',
  chi: "Sono Michele, maestro di sci ed ex agonista di sci alpino. Questa app è mia: i criteri con cui giudica la tua sciata sono gli stessi che uso in pista con i miei allievi, dalla posizione di base alle spalle in bolla. L'analisi automatica ti indica subito la via; il lavoro in pista, curva dopo curva, fa il resto.",
  correzione: 'Vuoi una correzione video fatta da me? Scrivimi su WhatsApp e mandami questo referto e il video analizzato.',
  whatsapp: '+39 370 318 2495',
  whatsappLink: 'https://wa.me/393703182495',
};

/** Link WhatsApp per chiedere la correzione con un messaggio già scritto (idea dai servizi di correzione video:
 *  il maestro sa subito di che sciata si parla). Contiene solo punteggio, curve e focus; l'allievo lo vede e lo può
 *  cambiare in WhatsApp prima di inviarlo. Il video e il PDF li allega lui. */
export function linkCorrezione(d: { punti: number; curve: number; focus?: string | null; data?: Date }): string {
  const giorno = (d.data ?? new Date()).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
  const testo = `Ciao Michele, vorrei una tua correzione video. Analisi del ${giorno}: Carving Score ${Math.round(d.punti)}, ${d.curve} ${d.curve === 1 ? 'curva' : 'curve'}`
    + (d.focus ? `, focus: ${d.focus}` : '') + '. Ti mando il referto PDF e il video analizzato.';
  return `${MAESTRO.whatsappLink}?text=${encodeURIComponent(testo)}`;
}

const base = import.meta.env.BASE_URL;
export const LOGO_BIANCO = `${base}brand/logo-mp-bianco.png`;
export const LOGO_NERO = `${base}brand/logo-mp-nero.png`;
export const FOTO = `${base}brand/michele.webp`;

const cache = new Map<string, Promise<HTMLImageElement | null>>();
/** Carica un'immagine del marchio (una volta sola); se manca, il referto si fa lo stesso senza. */
export function immagine(src: string): Promise<HTMLImageElement | null> {
  if (!cache.has(src)) {
    cache.set(src, new Promise((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = src;
    }));
  }
  return cache.get(src)!;
}

/** Immagine come JPEG/PNG in data URL, per il PDF. */
export async function dataUrl(src: string, tipo: 'image/png' | 'image/jpeg', lato = 900): Promise<{ url: string; w: number; h: number } | null> {
  const im = await immagine(src);
  if (!im) return null;
  const s = Math.min(1, lato / Math.max(im.naturalWidth, im.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
  c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
  return { url: c.toDataURL(tipo, 0.85), w: c.width, h: c.height };
}
