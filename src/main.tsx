import { Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
// caratteri ospitati dall'app (non da Google Fonts): nessun dato del visitatore va a Google (GDPR); licenza SIL OFL
import '@fontsource/besley/latin-500.css';
import '@fontsource/besley/latin-600.css';
import '@fontsource/besley/latin-700.css';
import '@fontsource/besley/latin-500-italic.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import '@fontsource/instrument-sans/latin-400.css';
import '@fontsource/instrument-sans/latin-500.css';
import '@fontsource/instrument-sans/latin-600.css';
import './styles.css';

/** Se qualcosa si rompe, mostra cosa è successo invece di una pagina vuota. */
class Paracadute extends Component<{ children: ReactNode }, { errore: string | null }> {
  state = { errore: null as string | null };
  static getDerivedStateFromError(e: unknown) { return { errore: e instanceof Error ? e.message : String(e) }; }
  render() {
    if (!this.state.errore) return this.props.children;
    return (
      <main>
        <section className="card">
          <h2>Qualcosa non ha funzionato</h2>
          <p className="err">{this.state.errore}</p>
          <p className="note">Fai uno screenshot di questa schermata e mandalo a Michele, poi ricarica la pagina.</p>
          <button onClick={() => location.reload()}>Ricarica</button>
        </section>
      </main>
    );
  }
}

// in pista spesso non c'è rete: dopo il primo uso l'app e il modello restano sul telefono
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then(() => {
      // a pagina ferma scarico anche le parti che servono solo durante l'analisi e il PDF,
      // così restano sul telefono e funzionano anche senza rete
      setTimeout(() => {
        void import('mediabunny').catch(() => undefined); void import('jspdf').catch(() => undefined);
        for (const m of [() => import('./pdf'), () => import('./share'), () => import('./converti')]) void m().catch(() => undefined);
        // tutti i caratteri usati dal referto, così in pista senza rete non manca nessun peso
        for (const f of ['500 1em Besley', '600 1em Besley', '700 1em Besley', 'italic 500 1em Besley', '400 1em "IBM Plex Mono"', '500 1em "IBM Plex Mono"',
          '600 1em "IBM Plex Mono"', '400 1em "Instrument Sans"', '500 1em "Instrument Sans"', '600 1em "Instrument Sans"']) void document.fonts?.load(f).catch(() => undefined);
      }, 4000);
    }).catch(() => { /* senza: funziona solo online */ });
  });
}

createRoot(document.getElementById('root')!).render(<StrictMode><Paracadute><App /></Paracadute></StrictMode>);
