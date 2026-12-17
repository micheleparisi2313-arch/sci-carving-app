// "Metti l'app nella schermata Home": su iPhone si spiega il percorso di Safari (iOS 26), su Android/Chrome
// si usa il prompt di installazione del browser. Si mostra solo a chi ha già fatto un'analisi, e si può chiudere.
import { useEffect, useState } from 'react';

const leggi = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const scrivi = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* navigazione privata */ } };

type PromptInstallazione = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
const IPHONE = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);

/** Già aperta come app dalla schermata Home? */
export function apertaComeApp(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function Installa({ visibile }: { visibile: boolean }) {
  const [prompt, setPrompt] = useState<PromptInstallazione | null>(null);
  const [chiuso, setChiuso] = useState(() => leggi('installa-chiuso') === 'si');
  useEffect(() => {
    const h = (e: Event) => { e.preventDefault(); setPrompt(e as PromptInstallazione); };
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);
  if (!visibile || chiuso || apertaComeApp() || (!IPHONE && !prompt)) return null;
  const chiudi = () => { scrivi('installa-chiuso', 'si'); setChiuso(true); };
  return (
    <aside className="installa" aria-label="Metti l'app nella schermata Home">
      <div>
        <b>Mettila nella schermata Home</b>
        {IPHONE
          ? <p>In Safari tocca i <b>tre puntini</b> accanto all'indirizzo, poi <b>Condividi</b> e <b>Aggiungi alla schermata Home</b>, con <b>Apri come app web</b> attivo. Si apre a tutto schermo e funziona anche senza rete.</p>
          : <p>Si apre a tutto schermo come un'app e funziona anche senza rete.</p>}
      </div>
      <div className="installa-azioni">
        {prompt && <button type="button" onClick={async () => { await prompt.prompt(); await prompt.userChoice.catch(() => null); setPrompt(null); }}>Installa</button>}
        <button type="button" className="installa-chiudi" onClick={chiudi}>Non ora</button>
      </div>
    </aside>
  );
}
