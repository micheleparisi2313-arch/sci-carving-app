import { MAESTRO, LOGO_NERO, LOGO_BIANCO, FOTO, linkCorrezione } from './brand';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Sovrapposizione } from './Sovrapposizione';
import { sagomaLivello7 } from './riferimento';
import { prendiVideoCondiviso } from './condiviso';
import { posaPiuVicina, sagomaNormalizzata } from './sovrapponi';
import { analizza, Annullata, DURATA_MAX_CONVERSIONE_S, DURATA_MAX_S, FotogrammiNeri, MSG_NON_TROVATO, trovaSciatore, type Analisi } from './analyze';
import { fotogrammaNero, loadPose, modelloCaricato, motore } from './pose';
import { disegnaLinee, disegnaPosa, pannello, posaVicina, type Punto, type Tratti } from './overlay';
import type { Forma } from './linee';
import { azioneTasto, apiceVicino } from './tasti';
import { scarica } from './file';
// PDF, immagini e video da condividere si caricano solo quando servono: la prima pagina resta leggera
const modPdf = () => import('./pdf');
const modShare = () => import('./share');
import type { P2 } from './metrics';
import { trovaCurve } from './turns';
import { creaCamera } from './zoom';
import { CURVE_CLASSIFICA, CURVE_MINIME, carvingScore, giudizio7, punteggioClassifica, punteggioCurva, giudicaCurva, giudicaRitmo, priorita, puntiDiForza, OBIETTIVI, curveDaConfrontare, differenzeCurve, esitoFocus, punteggi, riconosciArco, scalaCarv, simmetria, sequenzaConFasi, cambioTraCurve, curvaModello, fasiCurva, faseA, variazioni, type Curva, type Esito, type Giudizio, type Livello } from './rules';
import { affidabilita } from './affidabilita';
import { ASCOLTI, parla, testoReferto, voceDisponibile, type Ascolto } from './voce';
import { riepilogoGiornata, riepilogoStagione } from './stagione';
import { creaLinkSfida, esitoSfida, leggiSfida, testoSfida } from './sfida';
import { cancellaDatiLocali, caricaStorico, fileStorico, salvaNelloStorico, salvaStorico, unisciStorico, type VoceStorico } from './storage';
import { Progressi, RiepilogoGiornata, RiepilogoStagione } from './Progressi';
import { Installa } from './Installa';
import { Traccia } from './Traccia';
import { Guida } from './Guida';

type Fase = 'scelta' | 'tocco' | 'analisi' | 'referto';

const COLORE: Record<Esito, string> = {
  ok: 'var(--ok)', attenzione: 'var(--warn)', 'da correggere': 'var(--bad)', 'non valutabile': 'var(--muted)',
};

export default function App() {
  const [guida, setGuida] = useState(() => location.hash === '#guida');
  useEffect(() => {
    const on = () => { setGuida(location.hash === '#guida'); scrollTo(0, 0); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  const [livello, setLivello] = useState<Livello>(() => leggi('livello', ['avanzato', 'intermedio'], 'avanzato'));
  const [fase, setFase] = useState<Fase>('scelta');
  // modalità Sole: contrasto massimo per leggere in pista col sole sulla neve
  const [sole, setSole] = useState(() => leggi('sole', ['si', 'no'], 'no') === 'si');
  useEffect(() => { document.documentElement.classList.toggle('sole', sole); scrivi('sole', sole ? 'si' : 'no'); }, [sole]);
  const [url, setUrl] = useState<string | null>(null);
  const [nome, setNome] = useState('');
  const [tap, setTap] = useState<{ x: number; y: number; t: number } | null>(null);
  // esito del tocco: lo sciatore viene cercato subito, così si vede se è quello giusto prima di analizzare
  const [selezione, setSelezione] = useState<{ stato: 'cerco' | 'trovato' | 'non trovato'; pts?: P2[]; nero?: boolean; preparo?: boolean } | null>(null);
  const [progress, setProgress] = useState(0);
  const [inizioAnalisi, setInizioAnalisi] = useState(0);
  // quanto ha impiegato l'analisi su questo telefono (per capire la velocità sugli iPhone veri)
  const [tempoAnalisi, setTempoAnalisi] = useState<{ sec: number; video: number; motore: string } | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [annullata, setAnnullata] = useState(false);
  const [analisi, setAnalisi] = useState<Analisi | null>(null);
  const [durata, setDurata] = useState(1);
  // stato del video caricato: 'pronto' = si vede un fotogramma, 'fermo' = il browser non lo mostra da solo,
  // 'illeggibile' = il browser non sa decodificare il video (tipico dei video HEVC dell'iPhone su PC/Android)
  const annullaRef = useRef<AbortController | null>(null);
  const curvaRipetuta = useRef<Curva | null>(null);
  // «Guardati quando lo fai bene»: quante volte è già ripartita la curva modello (null = non attivo)
  const giriModello = useRef<number | null>(null);
  const [notaModello, setNotaModello] = useState<Curva | null>(null);
  const [statoVideo, setStatoVideo] = useState<'carico' | 'pronto' | 'fermo' | 'converto' | 'illeggibile'>('carico');
  const [conversione, setConversione] = useState<{ p: number; metodo: string }>({ p: 0, metodo: '' });
  const [dettaglio, setDettaglio] = useState('');
  // il file scelto e i tentativi fatti per mostrarlo: 0 = file così com'è, 1 = stesso file dichiarato come mp4,
  // 2 = video convertito sul telefono in un MP4 H.264 che ogni browser legge
  const fileRef = useRef<File | null>(null);
  // il file da cui l'analisi legge i fotogrammi: l'originale o, se è stato convertito, quello convertito
  const sorgenteRef = useRef<Blob | null>(null);
  const toccoRef = useRef(0);
  const tentativoRef = useRef(0);
  const [storico, setStorico] = useState<VoceStorico[]>(caricaStorico);
  // l'analisi precedente, per dire com'è andato il focus della volta scorsa
  const [precedente, setPrecedente] = useState<VoceStorico | null>(null);
  const [msgStorico, setMsgStorico] = useState<string | null>(null);
  const [confermaCancella, setConfermaCancella] = useState(false);
  // download: referto PDF e video analizzato, creati sul telefono
  const [conL7, setConL7] = useState(false);
  const [scarico, setScarico] = useState<{ cosa: 'pdf' | 'video' | 'sequenza' | null; p: number; msg?: string }>({ cosa: null, p: 0 });
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const refertoRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLElement>(null);
  const posaLive = useRef<{ pts: P2[] | null; t: number } | null>(null);

  useEffect(() => { scrivi('livello', livello); }, [livello]);

  // zoom automatico sullo sciatore nel lettore del referto (si può spegnere)
  const [zoom, setZoom] = useState(true);
  const [conVoce, setConVoce] = useState(false);
  const [lettore, setLettore] = useState({ ora: 0, inPlay: false, vel: 1, ripeti: false });
  // confronto affiancato tra due curve (di default la migliore e la peggiore)
  // disegno sul fermo immagine (linee con l'angolo), per le correzioni di Michele
  const [disegna, setDisegna] = useState(false);
  // sfida ricevuta con un link (?sfida=144&da=Marco) e nome di chi sfida, ricordato sul telefono
  const [sfida] = useState(() => leggiSfida(location.search));
  const [mioNome, setMioNome] = useState(() => { try { return localStorage.getItem('nome-sfida') ?? ''; } catch { return ''; } });
  const [msgSfida, setMsgSfida] = useState<string | null>(null);
  // referto letto ad alta voce
  const [inAscolto, setInAscolto] = useState(false);
  const [ascolto, setAscolto] = useState<Ascolto>(() => leggi('ascolto', ['breve', 'completo', 'curve'], 'completo'));
  useEffect(() => { scrivi('ascolto', ascolto); }, [ascolto]);
  const fermaVoce = useRef<(() => void) | null>(null);
  useEffect(() => () => fermaVoce.current?.(), []);
  const [nLinee, setNLinee] = useState(0);
  const [strumento, setStrumento] = useState<Forma>('linea');
  const tratti = useRef<Tratti>({ t: -1, linee: [] });
  const inversa = useRef<((sx: number, sy: number) => Punto) | null>(null);
  const [confronto, setConfronto] = useState<[number, number] | null>(null);
  const [fotoConfronto, setFotoConfronto] = useState<{ chiave: string; img: string[] } | null>(null);
  const [caricoConfronto, setCaricoConfronto] = useState(false);
  const camera = useMemo(() => {
    const v = videoRef.current;
    return analisi && v?.videoWidth ? creaCamera(analisi, v.videoWidth, v.videoHeight) : null;
  }, [analisi, durata]);
  const referto = useMemo(() => {
    if (!analisi) return null;
    const curve = trovaCurve(analisi.campioni);
    const arco = riconosciArco(curve);
    const giudizi = curve.map((c) => giudicaCurva(c, livello, arco));
    const punti = punteggi(giudizi);
    const perCurva = giudizi.map(punteggioCurva);
    return {
      perCurva, classifica: punteggioClassifica(perCurva),
      curve, giudizi, punti, ritmo: giudicaRitmo(curve), top: priorita(giudizi),
      simm: simmetria(curve, giudizi), score: carvingScore(punti, curve.length), arco,
      aff: affidabilita(analisi.campioni, curve),
    };
  }, [analisi, livello]);

  // Michele 14/12: "tante volte il video non riesce a caricarsi". Se dopo 10 s il telefono non ha ancora letto
  // nemmeno la durata del video, non resto ad aspettare: passo al tentativo successivo (fino alla conversione).
  useEffect(() => {
    if (statoVideo !== 'carico' || !url) return;
    const v = videoRef.current, src = v?.currentSrc ?? '';
    const id = window.setTimeout(() => {
      if (videoRef.current === v && v && v.readyState < 1 && (!src || v.currentSrc === src)) nonLeggibile(v, v.currentSrc);
    }, 10_000);
    return () => clearTimeout(id);
  }, [statoVideo, url]);

  // disegna lo scheletro sopra il video, sincronizzato con il tempo
  useEffect(() => {
    const v = videoRef.current, c = overlayRef.current;
    if (!v || !c) return;
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const r = v.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const cw = Math.round(r.width), ch = Math.round(r.height);
      if (c.width !== Math.round(cw * dpr) || c.height !== Math.round(ch * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
      const ctx = c.getContext('2d')!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);
      const { s, ox, oy } = fit(v, cw, ch);
      if (fase === 'tocco' && tap && Math.abs(v.currentTime - tap.t) < 0.05) {
        const pulse = 22 + 4 * Math.sin(performance.now() / 180);
        ctx.strokeStyle = '#e0913a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(ox + tap.x * s, oy + tap.y * s, pulse, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#e0913a';
        ctx.beginPath(); ctx.arc(ox + tap.x * s, oy + tap.y * s, 4, 0, Math.PI * 2); ctx.fill();
        if (selezione?.pts) disegnaPosa(ctx, selezione.pts, (q) => ({ x: ox + q.x * s, y: oy + q.y * s }));
      }
      const map = (q: { x: number; y: number }) => ({ x: ox + q.x * s, y: oy + q.y * s });
      // durante l'analisi: i puntini sul fotogramma mostrato (solo se è proprio quello analizzato)
      if (fase === 'analisi' && posaLive.current?.pts && Math.abs(posaLive.current.t - v.currentTime) < 0.05) disegnaPosa(ctx, posaLive.current.pts, map);
      if (fase === 'referto' && analisi) {
        // zoom: disegno solo la parte del video attorno allo sciatore, ingrandita su tutto il riquadro
        const r = zoom && camera ? camera(v.currentTime, cw / ch, POS_Y_ZOOM) : null;
        let mappa = map, alto = oy;
        if (r && v.readyState >= 2) {
          ctx.drawImage(v, r.x, r.y, r.w, r.h, 0, 0, cw, ch);
          const z = cw / r.w;
          mappa = (q) => ({ x: (q.x - r.x) * z, y: (q.y - r.y) * z });
          alto = 0;
        }
        inversa.current = r && v.readyState >= 2
          ? (sx, sy) => ({ x: r.x + (sx * r.w) / cw, y: r.y + (sy * r.w) / cw })
          : (sx, sy) => ({ x: (sx - ox) / s, y: (sy - oy) / s });
        // i puntini dell'allineamento del tronco restano sempre sopra il video
        const pts = posaVicina(analisi, v.currentTime);
        const skierY = pts ? mappa({ x: 0, y: (pts[23].y + pts[24].y) / 2 }).y : NaN;
        if (pts) disegnaPosa(ctx, pts, mappa);
        // giudizi in tempo reale sulla curva in corso
        if (referto) {
          const t = v.currentTime;
          const i = referto.curve.findIndex((c) => t >= c.inizio - 0.15 && t <= c.fine + 0.15);
          // il pannello va dal lato opposto allo sciatore, per non coprirlo
          if (i >= 0) pannello(ctx, cw, ch, alto, skierY < ch / 2, i, referto.curve[i].lato, referto.perCurva[i], referto.giudizi[i]);
        }
        if (tratti.current.linee.length && Math.abs(v.currentTime - tratti.current.t) < 0.04) disegnaLinee(ctx, tratti.current.linee, mappa, 1);
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [fase, tap, analisi, url, referto, selezione, zoom, camera]);

  // iPhone (Safari) non disegna il video finché non parte o non viene spostato: resta nero.
  // Lo avvio un attimo senza audio e lo fermo su un fotogramma, così lo sciatore si vede subito.
  // Se il telefono blocca l'avvio automatico (es. risparmio energetico), compare il bottone "Mostra il video".
  function mostraPrimoFotogramma(v: HTMLVideoElement) {
    setDurata(Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 1);
    v.muted = true; // React non sempre imposta l'attributo: senza, iPhone rifiuta l'avvio automatico
    const t = Math.min(0.05, v.duration / 2 || 0);
    const ferma = () => { v.pause(); try { v.currentTime = t; } catch { /* ignore */ } };
    const p = v.play();
    if (p && typeof p.then === 'function') p.then(ferma, ferma); else ferma();
    // dopo un attimo verifico che il video si veda davvero; altrimenti spiego cosa fare
    const src = v.currentSrc;
    window.setTimeout(() => {
      if (videoRef.current !== v || v.currentSrc !== src) return;
      const stato = diagnosi(v);
      if (stato === 'illeggibile') return nonLeggibile(v, src);
      setStatoVideo((s) => (s === 'pronto' || s === 'converto' || s === 'illeggibile' ? s : stato));
    }, 2500);
  }

  /** Il video attuale non si legge: passo al tentativo successivo, fino alla conversione sul telefono. */
  function nonLeggibile(v: HTMLVideoElement | null, src: string) {
    const f = fileRef.current;
    if (!v || !f || (src && v.currentSrc && v.currentSrc !== src)) return;
    const err = v.error ? `errore ${v.error.code}${v.error.message ? ` ${v.error.message}` : ''}` : 'nessun errore';
    setDettaglio(`${f.type || 'tipo ?'} · ${(f.size / 1e6).toFixed(1)} MB · ${err} · ${v.videoWidth}x${v.videoHeight} · stato ${v.readyState}`);
    if (tentativoRef.current === 0) {
      tentativoRef.current = 1;
      setStatoVideo('carico');
      cambiaUrl(URL.createObjectURL(new Blob([f], { type: 'video/mp4' })));
    } else if (tentativoRef.current === 1) {
      void converti();
    } else if (tentativoRef.current >= 2) {
      setStatoVideo('illeggibile');
    }
  }

  function cambiaUrl(nuovo: string | null) {
    const vecchio = url;
    setUrl(nuovo);
    // libero la memoria del vecchio video quando il nuovo è già al suo posto
    if (vecchio?.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(vecchio), 2000);
  }

  /** Converte il video sul telefono (HEVC/HDR → MP4 H.264 720p) e lo rimette nel lettore. */
  async function converti(): Promise<boolean> {
    const f = fileRef.current;
    if (!f || tentativoRef.current >= 2) return false;
    tentativoRef.current = 2;
    setStatoVideo('converto'); setConversione({ p: 0, metodo: '' });
    const lock = await schermoAcceso();
    try {
      const { convertiVideo } = await import('./converti');
      const b = await convertiVideo(f, (p, metodo) => setConversione({ p, metodo }));
      if (fileRef.current !== f) return false; // nel frattempo è stato scelto un altro video
      setStatoVideo('carico');
      sorgenteRef.current = b;
      cambiaUrl(URL.createObjectURL(b));
      return true;
    } catch (err) {
      if (fileRef.current === f) {
        setDettaglio((d) => `${d}${d ? ' · ' : ''}${err instanceof Error ? err.message : String(err)}`);
        setStatoVideo('illeggibile');
      }
      return false;
    } finally {
      lock?.release().catch(() => { /* già rilasciato */ });
    }
  }

  function videoPronto(v: HTMLVideoElement) {
    if (v.videoWidth > 0 && v.readyState >= 2 && !fotogrammaNero(v)) setStatoVideo('pronto');
  }

  /** Avvio dentro un tocco dell'utente: su iPhone funziona anche quando l'avvio automatico è bloccato. */
  function sbloccaVideo() {
    const v = videoRef.current;
    if (!v) return;
    v.muted = true;
    const t = v.currentTime || 0.05;
    // se anche dopo il tocco il video resta nero, lo converto
    const verifica = () => { const d = diagnosi(v); if (d === 'pronto') setStatoVideo('pronto'); else nonLeggibileDopoTocco(v); };
    const ferma = () => { v.pause(); try { v.currentTime = t; } catch { /* ignore */ } window.setTimeout(verifica, 800); };
    const p = v.play();
    if (p && typeof p.then === 'function') p.then(ferma, () => window.setTimeout(verifica, 300)); else ferma();
  }

  function nonLeggibileDopoTocco(v: HTMLVideoElement) {
    if (!fileRef.current) { setStatoVideo(diagnosi(v)); return; }
    if (tentativoRef.current < 2) { tentativoRef.current = 1; nonLeggibile(v, ''); } else setStatoVideo('illeggibile');
  }

  /** Il fotogramma che si sta guardando, annotato, da mandare all'allievo (su iPhone si apre il foglio di condivisione). */
  async function esportaFotogramma() {
    const v = videoRef.current;
    if (!v || !analisi || !referto || scarico.cosa) return;
    v.pause();
    try {
      const { fotogrammaAnnotato, condividi } = await modShare();
      const f = await fotogrammaAnnotato(v, analisi, { curve: referto.curve, perCurva: referto.perCurva, giudizi: referto.giudizi }, zoom ? camera : null,
        Math.abs(v.currentTime - tratti.current.t) < 0.04 ? tratti.current.linee : []);
      const esito = await condividi(f);
      setScarico({ cosa: null, p: 0, msg: esito === 'condivisa' ? 'Fotogramma condiviso.' : 'Fotogramma scaricato.' });
    } catch (err) {
      setScarico({ cosa: null, p: 0, msg: `Non riesco a creare il fotogramma: ${err instanceof Error ? err.message : String(err)}` });
    }
  }

  /** La curva che si sta guardando (o la più vicina) in un'unica immagine: dall'inizio alla fine, cinque fotogrammi. */
  async function esportaSequenza() {
    const v = videoRef.current;
    if (!v || !analisi || !referto || scarico.cosa || !referto.curve.length) return;
    v.pause();
    const t = v.currentTime;
    const i = referto.curve.map((c, j) => ({ j, d: t >= c.inizio && t <= c.fine ? 0 : Math.min(Math.abs(t - c.inizio), Math.abs(t - c.fine)) }))
      .sort((a, b) => a.d - b.d)[0].j;
    setScarico({ cosa: 'sequenza', p: 0 });
    try {
      const { sequenzaCurva, condividi } = await modShare();
      const f = await sequenzaCurva(v, analisi, referto.curve[i], i, referto.perCurva[i]);
      v.currentTime = t;
      const esito = await condividi(f);
      setScarico({ cosa: null, p: 0, msg: esito === 'condivisa' ? `Sequenza della curva ${i + 1} condivisa.` : `Sequenza della curva ${i + 1} scaricata.` });
    } catch (err) {
      setScarico({ cosa: null, p: 0, msg: `Non riesco a creare la sequenza: ${err instanceof Error ? err.message : String(err)}` });
    }
  }

  /** Riprende uno storico salvato (es. dal telefono vecchio) e lo unisce a quello di questo telefono. */
  async function riprendiStorico(f: File | undefined) {
    if (!f) return;
    try {
      const r = unisciStorico(caricaStorico(), await f.text());
      setStorico(salvaStorico(r.storico));
      setMsgStorico(r.aggiunte ? `Ripresi ${r.aggiunte} ${r.aggiunte === 1 ? 'risultato' : 'risultati'}.` : 'Nessun risultato nuovo: erano già tutti qui.');
    } catch (err) {
      setMsgStorico(err instanceof Error ? err.message : String(err));
    }
  }

  /** Manda il link della sfida: foglio di condivisione su iPhone (WhatsApp), altrimenti lo copia. */
  async function mandaSfida(punti: number) {
    scrivi('nome-sfida', mioNome);
    const url = creaLinkSfida(location.href, punti, mioNome), text = testoSfida(punti, mioNome);
    try {
      if (navigator.share) { await navigator.share({ title: 'Sfida di carving', text, url }); setMsgSfida('Sfida inviata.'); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setMsgSfida('Link copiato: incollalo in WhatsApp.');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return; // condivisione annullata
      setMsgSfida(`Copia questo link: ${url}`);
    }
  }

  /** Fotogrammi all'apice delle due curve confrontate, ingranditi sullo sciatore. */
  /** Sagome all'apice della curva migliore e della peggiore, per il PDF. */
  function sagomePdf() {
    if (!analisi || !referto) return null;
    const cf = curveDaConfrontare(referto.perCurva);
    if (!cf) return null;
    const [ca, cb] = cf.map((i) => referto.curve[i]);
    const pa = posaPiuVicina(analisi.campioni, ca.apice), pb = posaPiuVicina(analisi.campioni, cb.apice);
    const a = pa && sagomaNormalizzata(pa), b = pb && sagomaNormalizzata(pb, ca.lato !== cb.lato);
    const l7 = sagomaLivello7(ca.lato, referto.arco);
    return a && b ? { a, b, specchiata: ca.lato !== cb.lato, l7: l7 ? { s: l7, arco: referto.arco } : null } : null;
  }

  async function mostraConfronto(sel: [number, number]) {
    const v = videoRef.current;
    if (!v || !analisi || !referto || caricoConfronto) return;
    setCaricoConfronto(true);
    try {
      const { fotogrammiApice } = await modPdf();
      const f = await fotogrammiApice(v, analisi, sel.map((i) => referto.curve[i].apice), 480);
      setFotoConfronto({ chiave: sel.join('-'), img: f.map((x) => x.img) });
    } finally { setCaricoConfronto(false); }
  }

  /** Disegno: si traccia una linea col dito e compare il suo angolo rispetto all'orizzontale del video. */
  function puntoVideo(e: React.PointerEvent<HTMLCanvasElement>): Punto | null {
    const r = e.currentTarget.getBoundingClientRect();
    return inversa.current?.(e.clientX - r.left, e.clientY - r.top) ?? null;
  }
  function iniziaLinea(e: React.PointerEvent<HTMLCanvasElement>) {
    const v = videoRef.current, p = puntoVideo(e);
    if (!v || !p) return;
    v.pause();
    if (Math.abs(v.currentTime - tratti.current.t) >= 0.04) tratti.current = { t: v.currentTime, linee: [] };
    tratti.current.linee.push({ a: p, b: p, forma: strumento });
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function muoviLinea(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const p = puntoVideo(e), l = tratti.current.linee.at(-1);
    if (p && l) l.b = p;
  }
  function chiudiLinea(e: React.PointerEvent<HTMLCanvasElement>) {
    const l = tratti.current.linee.at(-1);
    if (l && Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y) < 6) tratti.current.linee.pop(); // un tocco non è un tratto
    setNLinee(tratti.current.linee.length);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  }

  /** Play/pausa; a fine video riparte dall'inizio della parte analizzata. */
  function playPausa() {
    const v = videoRef.current; if (!v || !analisi) return;
    setNotaModello(null);
    if (v.paused) { if (v.currentTime >= (analisi.campioni.at(-1)?.t ?? v.duration) - 0.05) v.currentTime = analisi.campioni[0]?.t ?? 0; void v.play(); } else v.pause();
  }
  /** Rallentatore a tre velocità: per le correzioni di Michele serve anche 0,25x. */
  /** Rivedersi quando si fa bene: la curva in loop a metà velocità, col video in vista. */
  function guardaCurva(c: Curva) {
    const v = videoRef.current; if (!v) return;
    curvaRipetuta.current = c; giriModello.current = 0; setNotaModello(null);
    v.playbackRate = 0.5;
    setLettore((l) => ({ ...l, ripeti: true, vel: 0.5 }));
    v.currentTime = Math.max(0, c.inizio - 0.25);
    stageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    void v.play().catch(() => { /* il telefono può chiedere un tocco */ });
  }

  function cambiaVelocita() {
    const vel = lettore.vel === 1 ? 0.5 : lettore.vel === 0.5 ? 0.25 : 1;
    const v = videoRef.current; if (v) v.playbackRate = vel; setLettore((l) => ({ ...l, vel }));
  }

  // tasti rapidi nel referto (dal computer): spazio, frecce, Maiusc + frecce per saltare di curva, Z, V
  const tastiRef = useRef<(e: KeyboardEvent) => void>(() => {});
  tastiRef.current = (e: KeyboardEvent) => {
    if (fase !== 'referto' || !analisi || e.metaKey || e.ctrlKey || e.altKey) return;
    const el = e.target as HTMLElement | null;
    if (el && (el.closest('input, textarea, select, [contenteditable="true"]') || (el.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')))) return;
    const a = azioneTasto(e.key, e.shiftKey);
    if (!a) return;
    e.preventDefault();
    const v = videoRef.current; if (!v) return;
    if (a === 'play') playPausa();
    else if (a === 'indietro') passo1(-1);
    else if (a === 'avanti') passo1(1);
    else if (a === 'zoom') setZoom((z) => !z);
    else if (a === 'velocita') cambiaVelocita();
    else {
      const t = apiceVicino(referto?.curve.map((c) => c.apice) ?? [], v.currentTime, a === 'curvaDopo' ? 1 : -1);
      if (t !== null) { v.pause(); v.currentTime = t; }
    }
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => tastiRef.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  /** Avanti o indietro di un fotogramma (1/30 s), col video fermo: per guardare un momento preciso della curva. */
  function passo1(dir: 1 | -1) {
    const v = videoRef.current; if (!v) return;
    v.pause();
    v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + dir / 30));
  }

  // video condiviso dalla galleria verso l'app installata (Android)
  useEffect(() => {
    void prendiVideoCondiviso(import.meta.env.BASE_URL).then((f) => { if (f) scegliFile(f); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function scegliFile(f: File | undefined) {
    if (!f) return;
    // un file che non è un video (foto, documento) darebbe il messaggio sbagliato sui video HEVC
    if (!/^video\//.test(f.type) && !/\.(mov|mp4|m4v|webm|3gp|avi|mkv)$/i.test(f.name)) {
      fileRef.current = null;
      cambiaUrl(null); setAnalisi(null); setTap(null); setFase('scelta');
      setErrore('Il file scelto non è un video. Scegli un video della sciata (.mp4 o .mov).'); return;
    }
    fileRef.current = f; tentativoRef.current = 0; setDettaglio('');
    cambiaUrl(URL.createObjectURL(f)); setNome(f.name); setStatoVideo('carico'); sorgenteRef.current = f;
    setTap(null); setSelezione(null); setAnalisi(null); setErrore(null); setAnnullata(false); setScarico({ cosa: null, p: 0 }); setFase('tocco');
    loadPose().catch(() => { /* riprovo quando parte l'analisi */ }); // il modello si scarica mentre si sceglie il momento
    setTimeout(() => stageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 200);
  }

  function tocca(e: React.PointerEvent<HTMLCanvasElement>) {
    if (fase !== 'tocco') return;
    setAnnullata(false);
    const v = videoRef.current!, c = overlayRef.current!;
    v.pause();
    const r = c.getBoundingClientRect();
    const { s, ox, oy } = fit(v, r.width, r.height);
    const x = (e.clientX - r.left - ox) / s, y = (e.clientY - r.top - oy) / s;
    if (x < 0 || y < 0 || x > v.videoWidth || y > v.videoHeight) return;
    const t = v.currentTime;
    setTap({ x, y, t });
    void cercaSciatore(v, { x, y, t });
  }

  /** Cerca subito lo sciatore toccato e lo mostra (scheletro), oppure spiega perché non lo trova. */
  async function cercaSciatore(v: HTMLVideoElement, punto: { x: number; y: number; t: number }) {
    const n = ++toccoRef.current;
    setSelezione({ stato: 'cerco', preparo: !modelloCaricato() }); setErrore(null);
    try { await loadPose(); } catch (err) {
      if (n === toccoRef.current) { setSelezione(null); setErrore(`Non riesco a caricare il modello: ${err instanceof Error ? err.message : String(err)}. Controlla la connessione e riprova.`); }
      return;
    }
    if (n !== toccoRef.current) return;
    setSelezione({ stato: 'cerco' });
    // il telefono mostra il video ma non lascia leggere il fotogramma (HDR dell'iPhone): lo cercherà l'analisi
    if (fotogrammaNero(v)) { setSelezione({ stato: 'non trovato', nero: true }); return; }
    const trovato = trovaSciatore(v, v.videoWidth, v.videoHeight, punto);
    setSelezione(trovato ? { stato: 'trovato', pts: trovato.pose.pts } : { stato: 'non trovato' });
  }

  async function avvia(scelto = tap) {
    const tap = scelto;
    if (!tap || !videoRef.current) return;
    if (statoVideo === 'illeggibile' || statoVideo === 'converto') return;
    let riprova = false;
    const ctrl = new AbortController(); annullaRef.current = ctrl;
    const t0 = performance.now();
    setFase('analisi'); setProgress(0); setErrore(null); setAnnullata(false); setInizioAnalisi(t0);
    const lock = await schermoAcceso();
    try {
      posaLive.current = null;
      const a = await analizza(videoRef.current, tap, setProgress, { file: sorgenteRef.current, annulla: ctrl.signal, onPosa: (pts, t) => { if (Math.abs((videoRef.current?.currentTime ?? -1) - t) < 0.02) posaLive.current = { pts, t }; } });
      setAnalisi(a); setFase('referto'); setConfronto(null); setFotoConfronto(null); setConL7(false);
      setTempoAnalisi({ sec: Math.round((performance.now() - t0) / 1000), video: Math.round((a.campioni.at(-1)?.t ?? 0) - (a.campioni[0]?.t ?? 0)), motore: motore() });
      if (location.search.includes('debug')) (window as unknown as { __analisi: unknown }).__analisi = a; // banco di prova
      videoRef.current.currentTime = tap.t;
      const curve = trovaCurve(a.campioni);
      const arco = riconosciArco(curve);
      const gs = curve.map((c) => giudicaCurva(c, livello, arco));
      const p = punteggi(gs);
      const sc = carvingScore(p, curve.length);
      const cl = punteggioClassifica(gs.map(punteggioCurva));
      setPrecedente(caricaStorico()[0] ?? null);
      if (curve.length && Number.isFinite(sc.punti)) setStorico(salvaNelloStorico({ data: new Date().toISOString(), nome, curve: curve.length, score: sc.punti, scala: 'carv', valido: sc.valido, classifica: cl ?? undefined, punti: p, focus: priorita(gs)[0]?.voce }));
      setTimeout(() => refertoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
    } catch (err) {
      // fotogrammi neri: il browser mostra il video ma non lo lascia leggere (succede con l'HDR dell'iPhone).
      // Lo converto e riparto da solo dallo stesso punto.
      riprova = err instanceof FotogrammiNeri && !!fileRef.current && tentativoRef.current < 2;
      if (err instanceof Annullata) setAnnullata(true);
      else if (!riprova) setErrore(err instanceof Error ? err.message : String(err));
      setFase('tocco');
    } finally {
      lock?.release().catch(() => { /* già rilasciato */ });
    }
    if (riprova) {
      const v = videoRef.current!;
      const w0 = v.videoWidth || 1, h0 = v.videoHeight || 1;
      if (!(await converti())) return;
      const pronto = await new Promise<boolean>((res) => {
        const ok = () => { pulisci(); res(v.videoWidth > 0); };
        const ko = () => { pulisci(); res(false); };
        const pulisci = () => { v.removeEventListener('loadedmetadata', ok); v.removeEventListener('error', ko); clearTimeout(t); };
        const t = setTimeout(ko, 15000);
        v.addEventListener('loadedmetadata', ok); v.addEventListener('error', ko);
      });
      if (!pronto) { setStatoVideo('illeggibile'); return; }
      const nuovo = { x: (tap.x * v.videoWidth) / w0, y: (tap.y * v.videoHeight) / h0, t: Math.min(tap.t, DURATA_MAX_CONVERSIONE_S - 1) };
      setTap(nuovo); setStatoVideo('pronto');
      await avvia(nuovo);
    }
  }

  async function scaricaPdf() {
    const v = videoRef.current;
    if (!v || !analisi || !referto || scarico.cosa) return;
    setScarico({ cosa: 'pdf', p: 0 });
    try {
      // un fotogramma all'apice di ogni curva (al massimo 12), con i puntini del tronco
      const curve = referto.curve.slice(0, 12);
      const { creaPdf, fotogrammiApice } = await modPdf();
      const foto = await fotogrammiApice(v, analisi, curve.map((c) => c.apice));
      // la curva migliore in sequenza (inizio, apice, fine), se ci sono almeno due curve
      let sequenza = null;
      if (referto.curve.length >= 2) {
        const best = referto.perCurva.indexOf(Math.max(...referto.perCurva));
        const momenti = sequenzaConFasi(referto.curve[best], analisi.campioni.filter((c) => c.pose && c.m).map((c) => c.t));
        const fs = await fotogrammiApice(v, analisi, momenti.map((m) => m.t), 400);
        if (fs.length === momenti.length) sequenza = { curva: best, foto: fs, momenti };
      }
      const f = await creaPdf({
        nome: nome || 'video', data: new Date(), livello, arco: referto.arco,
        score: referto.score, aff: referto.aff, classifica: referto.classifica, curve: referto.curve, perCurva: referto.perCurva,
        giudizi: referto.giudizi, punti: referto.punti, top: referto.top, ritmo: referto.ritmo, simm: referto.simm,
        stagione: riepilogoStagione(storico), giornata: riepilogoGiornata(storico), sequenza, variazioni: Object.fromEntries(variazioni(referto.punti, precedente)), sagome: sagomePdf(),
      }, foto.map((x, i) => ({ ...x, didascalia: `Curva ${i + 1} a ${curve[i].lato} · ${giudizio7(referto.perCurva[i])} ${scalaCarv(referto.perCurva[i])}` })));
      scarica(f);
      setScarico({ cosa: null, p: 1, msg: `Referto salvato: ${f.name}` });
    } catch (err) {
      setScarico({ cosa: null, p: 0, msg: `Non riesco a creare il PDF: ${err instanceof Error ? err.message : String(err)}` });
    }
  }

  async function scaricaVideo() {
    const v = videoRef.current;
    if (!v || !analisi || !referto || scarico.cosa) return;
    setScarico({ cosa: 'video', p: 0 });
    let voce: MediaStream | null = null;
    try {
      if (conVoce) {
        try {
          voce = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        } catch {
          setScarico({ cosa: null, p: 0, msg: 'Non posso usare il microfono: permettilo al browser per questo sito, oppure togli «Con il mio commento a voce».' });
          return;
        }
      }
      const { creaClip } = await modShare();
      const f = await creaClip(v, analisi, `Carving Score ${referto.score.punti}`,
        `${referto.score.fascia} · ${giudizio7(referto.score.base)} · ${referto.curve.length} ${referto.curve.length === 1 ? 'curva' : 'curve'}`,
        (p) => setScarico({ cosa: 'video', p }),
        { curve: referto.curve, perCurva: referto.perCurva, giudizi: referto.giudizi },
        `video-analizzato-sci-carving-${new Date().toISOString().slice(0, 10)}${voce ? '-commento' : ''}`, zoom ? camera : null, voce,
        tratti.current.linee.length ? { t: tratti.current.t, linee: [...tratti.current.linee] } : null);
      scarica(f);
      setScarico({ cosa: null, p: 1, msg: `Video salvato: ${f.name}` });
    } catch (err) {
      setScarico({ cosa: null, p: 0, msg: `Non riesco a creare il video: ${err instanceof Error ? err.message : String(err)}` });
    } finally {
      voce?.getTracks().forEach((t) => t.stop());
    }
  }

  const vaiA = (t: number) => { const v = videoRef.current; if (v) { v.pause(); v.currentTime = t; v.scrollIntoView({ behavior: 'smooth', block: 'center' }); } };

  if (guida) return <Guida />;

  const pct = Math.round(progress * 100);
  const trascorsi = (performance.now() - inizioAnalisi) / 1000;
  const restano = progress > 0.04 ? Math.max(0, Math.round((trascorsi * (1 - progress)) / progress)) : null;
  // si può analizzare quando lo sciatore è stato trovato (o quando il fotogramma non si lascia leggere: ci prova l'analisi)
  const pronto = !!tap && (selezione?.stato === 'trovato' || !!selezione?.nero);
  const passo = fase === 'scelta' ? 1 : fase === 'tocco' ? 2 : 3;

  return (
    <main>
      <header className="mast">
        <div className="mast-foto">
          <img src={FOTO} alt={`${MAESTRO.nome} in curva sulla neve battuta`} width="1200" height="798" fetchPriority="high" />
          <svg className="mast-traccia" viewBox="0 0 160 300" aria-hidden="true" preserveAspectRatio="xMidYMin meet">
            <path d="M120 0 C40 40 40 80 100 110 C160 140 150 190 80 215 C20 238 40 280 90 300" />
            <path d="M128 0 C48 40 48 80 108 110 C168 140 158 190 88 215 C28 238 48 280 98 300" />
          </svg>
          <div className="mast-testo">
            <img className="mast-logo" src={LOGO_BIANCO} alt="MP" width="56" height="36" />
            <h1>Sci <span>Carving</span></h1>
            <p className="firma">di <b>{MAESTRO.nome}</b>, maestro di sci</p>
          </div>
        </div>
        <p className="lede">Carica una tua sciata. Ricevi le correzioni del maestro, curva per curva.</p>
        <ol className="passi" aria-label="Come funziona">
          {['Scegli il video', 'Tocca lo sciatore', 'Leggi il referto'].map((t, i) => (
            <li key={t} className={i + 1 === passo ? 'ora' : i + 1 < passo ? 'fatto' : ''}><b>{i + 1}</b>{t}</li>
          ))}
        </ol>
      </header>

      {sfida && fase !== 'referto' && (
        <section className="card sfida-ricevuta" aria-live="polite">
          <span className="sfida-eti">Sfida di carving</span>
          <p><b>{sfida.da}</b> ti sfida con <b className="sfida-num">{sfida.punti}</b> nella classifica con gli amici.</p>
          <small>Carica un tuo video con almeno 5 curve di fila: alla fine vedi chi ha vinto.</small>
        </section>
      )}

      <section className="card inizio">
        <div className="campo">
          <span className="campo-nome">Il tuo livello</span>
          <Scelta valore={livello} onChange={setLivello} opzioni={[['avanzato', 'Avanzato'], ['intermedio', 'Intermedio']]} />
        </div>
        <label className="file" onPointerDown={() => { loadPose().catch(() => { /* riprovo dopo */ }); }}>
          <input type="file" accept="video/*" onChange={(e) => { scegliFile(e.target.files?.[0]); e.target.value = ''; }} />
          <span>{url ? 'Cambia video' : 'Scegli o registra un video'}</span>
        </label>
        <div className="link-riga">
          <a className="guide-link" href="#guida">Come filmare</a>
          <button type="button" className={`sole-btn${sole ? ' on' : ''}`} aria-pressed={sole} onClick={() => setSole((x) => !x)}>
            {sole ? 'Modalità Sole attiva' : 'Modalità Sole'}<small>{sole ? 'tocca per tornare normale' : 'per leggere in pista'}</small>
          </button>
        </div>
        {errore && fase === 'scelta' && <p className="err">{errore}</p>}
      </section>

      {url && (
        <section className="card video-card" ref={stageRef}>
          <div className="stage">
            <video ref={videoRef} src={url} onLoadedMetadata={(e) => mostraPrimoFotogramma(e.currentTarget)}
              onLoadedData={(e) => videoPronto(e.currentTarget)} onSeeked={(e) => videoPronto(e.currentTarget)}
              onError={(e) => nonLeggibile(e.currentTarget, e.currentTarget.currentSrc)}
              onTimeUpdate={(e) => {
                const v = e.currentTarget, ora = v.currentTime;
                // "Ripeti": la curva in corso torna all'inizio, come il loop degli strumenti per allenatori
                if (lettore.ripeti && referto && !v.paused) {
                  const c = curvaRipetuta.current ?? referto.curve.find((cv) => ora >= cv.inizio - 0.15 && ora <= cv.fine + 0.15) ?? null;
                  if (c) {
                    curvaRipetuta.current = c;
                    if (ora > c.fine + 0.25 || ora < c.inizio - 0.6) {
                      // la curva modello si guarda al massimo due volte, poi la si rivede «nella testa»
                      if (giriModello.current !== null && ++giriModello.current >= 2) {
                        v.pause(); giriModello.current = null; setNotaModello(c);
                        setLettore((l) => ({ ...l, ripeti: false }));
                      } else v.currentTime = Math.max(0, c.inizio - 0.25);
                    }
                  }
                }
                setLettore((l) => ({ ...l, ora }));
              }}
              onPlay={() => setLettore((l) => ({ ...l, inPlay: true }))} onPause={() => setLettore((l) => ({ ...l, inPlay: false }))}
              playsInline controls={fase === 'analisi' || (fase === 'referto' && !zoom)} muted preload="auto" />
            <canvas ref={overlayRef} className={fase === 'tocco' ? 'tap' : fase === 'referto' && disegna ? 'disegno' : 'over'}
              onPointerDown={(e) => (fase === 'referto' && disegna ? iniziaLinea(e) : tocca(e))}
              onPointerMove={(e) => { if (fase === 'referto' && disegna) muoviLinea(e); }}
              onPointerUp={(e) => { if (fase === 'referto' && disegna) chiudiLinea(e); }}
              onPointerCancel={(e) => { if (fase === 'referto' && disegna) chiudiLinea(e); }} />
            {fase === 'tocco' && (statoVideo === 'pronto' || statoVideo === 'carico') && <span className="stage-hint">{!tap ? 'Tocca lo sciatore' : selezione?.stato === 'cerco' ? (selezione.preparo ? 'Preparo il programma, solo la prima volta…' : 'Cerco lo sciatore…') : selezione?.stato === 'trovato' ? 'Sciatore trovato' : selezione?.nero ? 'Sciatore scelto' : 'Non lo trovo: tocca di nuovo'}</span>}
            {statoVideo === 'fermo' && (
              <div className="stage-avviso">
                <p>Il telefono non mostra ancora il video.</p>
                <button onClick={sbloccaVideo}>Mostra il video</button>
              </div>
            )}
            {statoVideo === 'converto' && (
              <div className="stage-avviso" aria-live="polite">
                <p><b>Preparo il video, {Math.round(conversione.p * 100)}%</b></p>
                <div className="progress"><div style={{ width: `${Math.round(conversione.p * 100)}%` }} /></div>
                <p>Questo video (HEVC/HDR dell'iPhone) va convertito per l'analisi. Lo faccio qui sul telefono, una volta sola{conversione.metodo === 'compatibile' ? ': in modalità compatibile ci vuole qualche minuto' : ''}. Tieni l'app aperta.</p>
              </div>
            )}
            {statoVideo === 'illeggibile' && (
              <div className="stage-avviso">
                <p><b>Non riesco a leggere questo video.</b></p>
                <p>{MSG_ILLEGGIBILE}</p>
                {dettaglio && <p className="dettaglio">Dettagli per Michele: {dettaglio}</p>}
              </div>
            )}
          </div>
          {fase === 'tocco' && (
            <>
              <input className="scrub" type="range" min={0} max={durata} step={0.033}
                defaultValue={0} onChange={(e) => vaiA(Number(e.target.value))} aria-label="Scorri il video" />
              <p className="hint">Scorri fino a quando lo sciatore si vede bene e intero, poi <b>toccalo</b>. L'analisi parte da quel momento e dura al massimo {DURATA_MAX_S} secondi di video.</p>
              {selezione?.stato === 'non trovato' && !selezione.nero && <p className="err">{MSG_NON_TROVATO}</p>}
              {errore && <p className="err">{errore}</p>}
              {annullata && !errore && <p className="nota-annulla" role="status">Analisi annullata. Lo sciatore resta scelto: premi «Analizza la sciata» quando vuoi, oppure toccane un altro.</p>}
              <div className="azione">
                <button disabled={!pronto || statoVideo === 'converto' || statoVideo === 'illeggibile'} onClick={() => avvia()}>
                  {!tap ? 'Prima tocca lo sciatore' : selezione?.stato === 'cerco' ? 'Cerco lo sciatore…' : pronto ? 'Analizza la sciata' : 'Tocca di nuovo lo sciatore'}
                </button>
              </div>
            </>
          )}
          {fase === 'referto' && analisi && (
            <div className="lettore">
              <button type="button" aria-label={lettore.inPlay ? 'Pausa' : 'Riproduci'} aria-keyshortcuts="Space" onClick={playPausa}>{lettore.inPlay ? '❚❚' : '▶'}</button>
              <button type="button" aria-label="Fotogramma precedente" aria-keyshortcuts="ArrowLeft" onClick={() => passo1(-1)}>‹</button>
              <input type="range" min={0} max={durata} step={0.02} value={Math.min(lettore.ora, durata)} aria-label="Posizione nel video"
                onChange={(e) => { const v = videoRef.current; if (v) { v.pause(); v.currentTime = Number(e.target.value); } }} />
<button type="button" className={lettore.vel < 1 ? 'on' : ''} aria-label="Velocità di riproduzione" aria-keyshortcuts="V" onClick={cambiaVelocita}>{lettore.vel === 1 ? '1x' : lettore.vel === 0.5 ? '0,5x' : '0,25x'}</button>
              <button type="button" aria-label="Fotogramma successivo" aria-keyshortcuts="ArrowRight" onClick={() => passo1(1)}>›</button>
              <button type="button" className={zoom ? 'on' : ''} aria-pressed={zoom} aria-keyshortcuts="Z" onClick={() => setZoom((z) => !z)}>Zoom</button>
              <button type="button" className={lettore.ripeti ? 'on' : ''} aria-pressed={lettore.ripeti} onClick={() => {
                // si ripete la curva che si sta guardando (o la più vicina)
                const t = videoRef.current?.currentTime ?? 0;
                curvaRipetuta.current = referto?.curve.slice().sort((a, b) => Math.abs(a.apice - t) - Math.abs(b.apice - t))[0] ?? null;
                setLettore((l) => ({ ...l, ripeti: !l.ripeti }));
              }}>Ripeti curva</button>
              <button type="button" className={disegna ? 'on' : ''} aria-pressed={disegna} onClick={() => { videoRef.current?.pause(); setDisegna((d) => !d); }}>Disegna</button>
              {nLinee > 0 && <button type="button" onClick={() => { tratti.current.linee.pop(); setNLinee(tratti.current.linee.length); }}>Togli l'ultimo</button>}
              {nLinee > 1 && <button type="button" onClick={() => { tratti.current = { t: -1, linee: [] }; setNLinee(0); }}>Cancella</button>}
              <button type="button" disabled={!!scarico.cosa} onClick={esportaFotogramma}>Foto</button>
              <button type="button" disabled={!!scarico.cosa} onClick={esportaSequenza}>{scarico.cosa === 'sequenza' ? 'Preparo…' : 'Sequenza'}</button>
            </div>
          )}
          {fase === 'referto' && notaModello && (
            <p className="nota-modello" role="status">
              Ora chiudi gli occhi e rivedi questa curva nella testa, poi vai a rifarla in pista.{' '}
              <button type="button" onClick={() => guardaCurva(notaModello)}>Rivedila</button>
            </p>
          )}
          {fase === 'referto' && analisi && (
            <p className="tasti-nota">Dal computer: <kbd>spazio</kbd> play, <kbd>←</kbd> <kbd>→</kbd> un fotogramma, <kbd>Maiusc</kbd> + <kbd>←</kbd> <kbd>→</kbd> curva prima o dopo, <kbd>V</kbd> velocità, <kbd>Z</kbd> zoom.</p>
          )}
          {fase === 'referto' && analisi && disegna && (
            <div className="disegno-box">
              <div className="scelta strumenti" role="group" aria-label="Cosa disegnare">
                <button type="button" className={strumento === 'linea' ? 'on' : ''} aria-pressed={strumento === 'linea'} onClick={() => setStrumento('linea')}>Linea</button>
                <button type="button" className={strumento === 'cerchio' ? 'on' : ''} aria-pressed={strumento === 'cerchio'} onClick={() => setStrumento('cerchio')}>Cerchio</button>
                <button type="button" className={strumento === 'freccia' ? 'on' : ''} aria-pressed={strumento === 'freccia'} onClick={() => setStrumento('freccia')}>Freccia</button>
              </div>
              <p className="sub disegno-nota">{strumento === 'linea'
                ? "Trascina il dito sul video per tracciare una linea: vedi il suo angolo rispetto all'orizzontale del video (se il telefono era storto, l'angolo lo è anche lui). Con due linee vedi anche l'angolo tra loro."
                : strumento === 'cerchio'
                  ? 'Parti dal punto da evidenziare (ginocchio, spalla, bastoncino) e trascina verso l\'esterno: il cerchio cresce col dito.'
                  : 'Parti dalla parte del corpo e trascina dove dovrebbe andare (per esempio la spalla interna più alta): la punta segue il dito.'} Con "Foto" i disegni finiscono nell'immagine.</p>
            </div>
          )}
          {fase === 'referto' && analisi && referto && referto.curve.length > 0 && (
            <LineaCurve curve={referto.curve} punti={referto.perCurva} ora={lettore.ora}
              t0={analisi.campioni[0]?.t ?? 0} t1={analisi.campioni.at(-1)?.t ?? durata}
              onVai={(t) => { const v = videoRef.current; if (v) { v.pause(); v.currentTime = t; } }} />
          )}
          {fase === 'analisi' && (
            <div className="attesa" aria-live="polite">
              <div className="progress"><div style={{ width: `${pct}%` }} /></div>
              <p className="attesa-riga"><b>{pct}%</b>{restano !== null ? ` · circa ${restano < 60 ? `${restano} s` : `${Math.ceil(restano / 60)} min`}` : ' · preparo il modello'}</p>
              <p className="note">Tieni lo schermo acceso e l'app aperta: l'analisi gira tutta sul telefono, il video non viene caricato da nessuna parte.</p>
              <button type="button" className="secondario" onClick={() => annullaRef.current?.abort()}>Annulla</button>
            </div>
          )}
        </section>
      )}

      {fase === 'referto' && referto && (
        <section className="card referto" ref={refertoRef} aria-labelledby="referto-titolo">
          <h2 id="referto-titolo" className="solo-lettori">Il tuo referto</h2>
          {referto.curve.length === 0 ? (
            <>
              <h2>Nessuna curva riconosciuta</h2>
              <p>Lo sciatore è troppo piccolo, esce dall'inquadratura o fa meno di una curva completa. Riprova con una ripresa più vicina e più stabile, seguendo la guida.</p>
              <p className="note">Ho seguito lo sciatore in {analisi?.campioni.filter((c) => c.m).length ?? 0} fotogrammi
                su {analisi?.campioni.length ?? 0} ({((analisi?.campioni.length ?? 0) / (analisi?.fps || 15)).toFixed(1)} s di video).
                Se sono pochi, tocca lo sciatore in un momento in cui è grande e ben visibile.</p>
              <a className="guide-link" href="#guida">Come filmare</a>
            </>
          ) : (
            <>
              <div className="hero">
                <Quadrante punti={referto.score.punti} />
                <div className="hero-txt">
                  <span className="label">Carving Score · scala Carv</span>
                  <div className="fascia">{referto.score.fascia}</div>
                  <span className={`voto v-${slug(giudizio7(referto.score.base))}`}>{giudizio7(referto.score.base)}</span>
                  <div className="sub">
                    {referto.curve.length} {referto.curve.length === 1 ? "curva" : "curve"}, arco {referto.arco}.{' '}
                    {referto.score.valido ? 'Punteggio valido.' : `Provvisorio: servono ${CURVE_MINIME} curve.`}
                  </div>
                  {referto.aff && (
                    <p className={`affid a-${referto.aff.livello}`} title={`visibilità del corpo ${Math.round(referto.aff.visibilita * 100)}%, ripresa da davanti ${Math.round(referto.aff.frontale * 100)}%`}>
                      <b>Affidabilità {referto.aff.livello}</b> · {Math.floor(referto.aff.misurati * 100)}% della sciata misurata{referto.aff.livello !== 'alta' ? `: ${referto.aff.motivo}` : ''}
                    </p>
                  )}
                  <Record storico={storico} punti={referto.score.punti} />
                  {voceDisponibile() && (
                    <div className="ascolto">
                      <button type="button" className={`ascolta${inAscolto ? ' on' : ''}`} aria-pressed={inAscolto} onClick={() => {
                        if (inAscolto) { fermaVoce.current?.(); return; }
                        setInAscolto(true);
                        fermaVoce.current = parla(testoReferto({
                          score: referto.score.punti, fascia: referto.score.fascia, curve: referto.curve.length, valido: referto.score.valido,
                          forza: puntiDiForza(referto.punti), focus: referto.top[0] ?? null,
                          focusPrima: esitoFocus(precedente ?? undefined, referto.punti),
                          perCurva: referto.curve.map((c, i) => {
                            const peggiore = referto.giudizi[i].filter((g) => g.esito === 'da correggere' && Number.isFinite(g.punti)).sort((a, b) => a.punti - b.punti)[0];
                            return { lato: c.lato, punti: scalaCarv(referto.perCurva[i]), giudizio: giudizio7(referto.perCurva[i]), daCurare: peggiore?.voce ?? null };
                          }),
                        }, ascolto), () => { setInAscolto(false); fermaVoce.current = null; });
                      }}>{inAscolto ? '■ Ferma' : '▶ Ascolta il referto'}</button>
                      <span className="ascolto-scelta" role="radiogroup" aria-label="Quanto ascoltare">
                        {ASCOLTI.map((a) => (
                          <button key={a.id} type="button" role="radio" aria-checked={ascolto === a.id} className={ascolto === a.id ? 'on' : ''}
                            onClick={() => { fermaVoce.current?.(); setAscolto(a.id); }}>{a.nome}</button>
                        ))}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              <div className="rank">
                {referto.classifica !== null
                  ? <>Classifica con gli amici <b>{referto.classifica}</b><small>migliori {CURVE_CLASSIFICA} curve di fila</small></>
                  : <>Classifica con gli amici <small>servono {CURVE_CLASSIFICA} curve di fila</small></>}
              </div>

              {sfida && (() => {
                if (referto.classifica === null) return <p className="sfida-esito">Sfida di {sfida.da} ({sfida.punti}): per rispondere servono {CURVE_CLASSIFICA} curve di fila. Prova con un video più lungo.</p>;
                const e = esitoSfida(referto.classifica, sfida.punti);
                return <p className={`sfida-esito ${e.vinta === true ? 'vinta' : e.vinta === false ? 'persa' : ''}`}><b>{e.testo}</b> · tu {referto.classifica}, {sfida.da} {sfida.punti}</p>;
              })()}
              {referto.classifica !== null && (
                <div className="sfida-manda">
                  <label><span>Il tuo nome nella sfida</span>
                    <input type="text" value={mioNome} maxLength={20} autoComplete="given-name" placeholder="facoltativo" onChange={(e) => setMioNome(e.target.value)} />
                  </label>
                  <button type="button" onClick={() => mandaSfida(referto.classifica!)}>{sfida ? 'Rilancia la sfida' : 'Sfida un amico'}</button>
                  <small>{msgSfida ?? 'Nel link ci sono solo il tuo nome e il punteggio: niente video, niente account.'}</small>
                </div>
              )}

              <Traccia curve={referto.curve} punti={referto.perCurva} onSelect={vaiA} />
              <p className="note">Punteggi sulla scala dello Ski:IQ di Carv: sciatore medio 100, esperto 125-140, professionista 140+. I criteri qui sotto restano su 100.</p>
              <p className="sub referto-auto"><b>Referto automatico</b>: lo prepara il programma di intelligenza artificiale con i criteri del maestro {MAESTRO.nome}, che non ha ancora visto questo video. Per una sua correzione scrivigli su WhatsApp (più sotto).</p>
              {tempoAnalisi && <p className="sub tempo-analisi">Analisi fatta su questo dispositivo in {tempoAnalisi.sec} s per {tempoAnalisi.video} s di video ({tempoAnalisi.motore}).</p>}

              {puntiDiForza(referto.punti).length > 0 && (
                <>
                  <h3>I tuoi punti di forza</h3>
                  <ul className="forza">{puntiDiForza(referto.punti).map((f) => <li key={f.voce}><b>{f.voce}</b><span>{giudizio7(f.punti)} · {f.punti}</span></li>)}</ul>
                </>
              )}
              {(() => {
                const fatto = esitoFocus(precedente ?? undefined, referto.punti);
                const f = referto.top[0];
                if (!fatto && !f) return null;
                return (
                  <div className="focus">
                    {fatto && (
                      <p className="focus-prima">Focus della volta scorsa: <b>{fatto.voce}</b>, da {fatto.prima} a {fatto.ora}{' '}
                        <span className={fatto.diff >= 3 ? 'su' : fatto.diff <= -3 ? 'giu' : ''}>
                          {fatto.diff >= 3 ? `(+${fatto.diff}, stai migliorando)` : fatto.diff <= -3 ? `(${fatto.diff}, insisti ancora)` : '(stabile)'}
                        </span>
                      </p>
                    )}
                    {f && (
                      <>
                        <span className="focus-eti">Il tuo focus per la prossima discesa</span>
                        <b className="focus-voce">{f.voce}</b>
                        <p>{f.consiglio}</p>
                        {OBIETTIVI[f.voce] && <small>Obiettivo: {OBIETTIVI[f.voce]}</small>}
                        {(() => {
                          const m = curvaModello(referto.giudizi, f.voce);
                          if (!m) return null;
                          const c = referto.curve[m.indice];
                          return (
                            <button type="button" className="guarda-modello" onClick={() => guardaCurva(c)}>
                              ▶ Guardati quando lo fai bene: curva {m.indice + 1} a {c.lato}, {m.punti} punti, al rallentatore
                            </button>
                          );
                        })()}
                        <small className="focus-nota">Pensa solo a questo: una cosa alla volta si fissa meglio. La prossima analisi ti dirà se è migliorato.</small>
                      </>
                    )}
                  </div>
                );
              })()}
              {referto.top.length > 1 && (
                <>
                  <h3>Poi lavora anche su</h3>
                  <ol className="tips">{referto.top.slice(1).map((g) => <li key={g.voce}><b>{g.voce}</b>{g.consiglio}</li>)}</ol>
                </>
              )}

              <h3>I criteri del maestro</h3>
              <Barre punti={referto.punti.filter((p) => p.gruppo === 'maestro')} record={recordCriteri(storico, referto.score.punti)} vari={variazioni(referto.punti, precedente)} />
              <h3>Gli sci, stimati dal corpo</h3>
              <Barre punti={referto.punti.filter((p) => p.gruppo === 'sci')} record={recordCriteri(storico, referto.score.punti)} vari={variazioni(referto.punti, precedente)} />
              <div className="extra">
                {referto.ritmo && <p>Ritmo <b style={{ color: COLORE[referto.ritmo.esito] }}>{referto.ritmo.esito}</b><small>{referto.ritmo.misura}</small></p>}
                {referto.simm && <p>Simmetria <b style={{ color: COLORE[referto.simm.esito] }}>{referto.simm.esito}</b><small>destra {referto.simm.destra}, sinistra {referto.simm.sinistra}</small></p>}
              </div>

              <h3>Scarica</h3>
              <div className="scarica">
                <button disabled={!!scarico.cosa} onClick={scaricaPdf}>
                  {scarico.cosa === 'pdf' ? 'Preparo il PDF…' : 'Referto PDF'}
                </button>
                <button disabled={!!scarico.cosa} onClick={scaricaVideo}>
                  {scarico.cosa === 'video' ? `Preparo il video, ${Math.round(scarico.p * 100)}%` : 'Video analizzato'}
                </button>
              </div>
              <p className="note">{scarico.msg ?? "Il PDF ha punteggi, correzioni, curva per curva e i fotogrammi chiave ingranditi sullo sciatore. Il video ha i puntini del tronco e i giudizi di ogni curva; con Zoom acceso segue lo sciatore ingrandito; se hai disegnato sul fermo immagine, si ferma lì per 3 secondi e mostra le tue linee. Tutto creato qui sul telefono: niente viene caricato online."}</p>
              <label className="con-voce">
                <input type="checkbox" checked={conVoce} disabled={!!scarico.cosa} onChange={(e) => setConVoce(e.target.checked)} />
                <span>Con il mio commento a voce<small>Per il maestro: il video scorre a metà velocità e il microfono registra quello che dici. La voce resta nel video sul telefono, non va online.</small></span>
              </label>
              {scarico.cosa === 'video' && <p className="sub">{conVoce ? 'Registro: guarda il video qui sopra e parla ora. ' : ''}Il video si registra mentre scorre: tieni l'app aperta.</p>}
              <a className="correzione" href={linkCorrezione({ punti: referto.score.punti, curve: referto.curve.length, focus: referto.top[0]?.voce })} target="_blank" rel="noopener noreferrer">
                <img src={LOGO_NERO} alt="" width="30" height="19" />
                <span><b>Correzione video di {MAESTRO.nome}</b><small>Si apre WhatsApp con un messaggio già scritto (punteggio, curve e focus): allega il referto e il video analizzato.</small></span>
              </a>


              <h3>Curva per curva</h3>
              <p className="sub">Scorri le curve e tocca per rivederla nel punto di massimo spigolo.</p>
              <div className="turns">
                {referto.curve.map((c, i) => (
                  <button key={i} className="turn" onClick={() => vaiA(c.apice)}>
                    <span className="t-top"><span>Curva {i + 1}<small>a {c.lato} · {c.apice.toFixed(1)} s</small></span><b>{scalaCarv(referto.perCurva[i])}</b></span>
                    <span className={`voto v-${slug(giudizio7(referto.perCurva[i]))}`}>{giudizio7(referto.perCurva[i])}</span>
                    <span className="t-voci">
                      {referto.giudizi[i].map((g) => (
                        <span key={g.voce} className="t-voce" title={g.misura}>
                          <i style={{ background: COLORE[g.esito] }} /><span>{g.voce}</span><em>{Number.isNaN(g.punti) ? '–' : g.punti}</em>
                        </span>
                      ))}
                    </span>
                  </button>
                ))}
              </div>
              {(() => {
                const base = curveDaConfrontare(referto.perCurva);
                if (!base) return null;
                const sel = confronto && confronto.every((i) => i < referto.curve.length) ? confronto : base;
                const [a, b] = sel;
                const diff = differenzeCurve(referto.giudizi[a], referto.giudizi[b]);
                const grande = diff.find((d) => Number.isFinite(d.diff) && Math.abs(d.diff) >= 10);
                const foto = fotoConfronto?.chiave === sel.join('-') ? fotoConfronto.img : null;
                const scegli = (k: 0 | 1, i: number) => { const n: [number, number] = [...sel]; n[k] = i; setConfronto(n); };
                return (
                  <div className="confronto">
                    <h3>Confronta due curve</h3>
                    <p className="sub">Di partenza la tua curva migliore e la peggiore: guarda cosa cambia tra le due. Puoi scegliere altre curve.</p>
                    <div className="cf-scelte">
                      {([0, 1] as const).map((k) => (
                        <label key={k}>
                          <span>{k === 0 ? 'Curva A' : 'Curva B'}</span>
                          <select value={sel[k]} onChange={(e) => scegli(k, Number(e.target.value))}>
                            {referto.curve.map((c, i) => <option key={i} value={i}>Curva {i + 1} a {c.lato} · {scalaCarv(referto.perCurva[i])}</option>)}
                          </select>
                        </label>
                      ))}
                    </div>
                    <div className="cf-foto">
                      {sel.map((i, k) => (
                        <button key={k} className="cf-lato" onClick={() => vaiA(referto.curve[i].apice)}>
                          {foto ? <img src={foto[k]} alt={`Curva ${i + 1} all'apice, con lo scheletro`} /> : <span className="cf-vuota">Curva {i + 1}</span>}
                          <span className="cf-dida"><b>{k === 0 ? 'A' : 'B'} · Curva {i + 1}</b> a {referto.curve[i].lato} · {giudizio7(referto.perCurva[i])} <b>{scalaCarv(referto.perCurva[i])}</b></span>
                        </button>
                      ))}
                    </div>
                    {analisi && <Sovrapposizione
                      a={{ pts: posaPiuVicina(analisi.campioni, referto.curve[a].apice), nome: `A · Curva ${a + 1}`, lato: referto.curve[a].lato }}
                      b={{ pts: posaPiuVicina(analisi.campioni, referto.curve[b].apice), nome: `B · Curva ${b + 1}`, lato: referto.curve[b].lato }} />}
                    {analisi && (conL7
                      ? <Sovrapposizione
                          a={{ pts: posaPiuVicina(analisi.campioni, referto.curve[a].apice), nome: `A · Curva ${a + 1}`, lato: referto.curve[a].lato }}
                          b={{ pts: null, sagoma: sagomaLivello7(referto.curve[a].lato, referto.arco), nome: `Livello 7 · curva a ${referto.curve[a].lato}, arco ${referto.arco}`, lato: referto.curve[a].lato }}
                          nota={`Il Livello 7 è un altro sciatore in un altro video, nello stesso tipo di arco (${referto.arco}) ma ripreso da un'altra angolazione: il confronto è indicativo, guarda la forma generale (busto, spalle, angolazione) e non i dettagli.`} />
                      : <button type="button" className="cf-mostra" onClick={() => setConL7(true)}>Confronta la curva A col Livello 7</button>)}
                    {!foto && <button className="cf-mostra" disabled={caricoConfronto} onClick={() => mostraConfronto(sel)}>{caricoConfronto ? 'Preparo i fotogrammi…' : 'Mostra i fotogrammi affiancati'}</button>}
                    {referto.curve[a].lato !== referto.curve[b].lato && <p className="sub">Una curva a destra e una a sinistra: utile per vedere il lato più debole.</p>}
                    <table className="cf-tab">
                      <thead><tr><th>Criterio</th><th>A</th><th>B</th><th>A−B</th></tr></thead>
                      <tbody>
                        {diff.map((d) => (
                          <tr key={d.voce} className={Number.isFinite(d.diff) && Math.abs(d.diff) >= 10 ? 'cf-forte' : ''}>
                            <td>{d.voce}</td><td>{Number.isNaN(d.a) ? '–' : d.a}</td><td>{Number.isNaN(d.b) ? '–' : d.b}</td>
                            <td>{Number.isFinite(d.diff) ? (d.diff > 0 ? `+${d.diff}` : d.diff) : '–'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="note">{grande
                      ? <>La differenza più grande è <b>{grande.voce}</b> ({grande.a} contro {grande.b}). Rivedi le due curve nel video su questo punto.</>
                      : 'Le due curve sono simili su tutti i criteri (differenze sotto i 10 punti).'}</p>
                  </div>
                );
              })()}
              <p className="note">Prototipo: le misure sono stime dal video e dipendono dall'angolo di ripresa. Valutazione rigida: le soglie sono tarate dal maestro sul livello 7.</p>
            </>
          )}
        </section>
      )}

      {storico.length > 0 && (
        <section className="card">
          <h2>I tuoi progressi</h2>
          <RiepilogoGiornata storico={storico} />
          <RiepilogoStagione storico={storico} />
          <Progressi storico={storico} />
          <table>
            <thead><tr><th>Data</th><th>Score</th><th className="col-curve">Curve</th><th>Classif.</th></tr></thead>
            <tbody>
              {storico.map((s) => (
                <tr key={s.data}>
                  <td>{new Date(s.data).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: '2-digit' })}</td>
                  <td>{s.score === undefined ? '–' : s.scala === 'carv' ? s.score : scalaCarv(s.score)}{s.valido === false ? <small title="provvisorio: meno di 4 curve"> provv.</small> : ''}</td>
                  <td className="col-curve">{s.curve}</td>
                  <td>{s.classifica === undefined ? '–' : s.scala === 'carv' ? s.classifica : scalaCarv(s.classifica)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="note">Il Carving Score è sulla scala dello Ski:IQ di Carv. Lo storico resta solo su questo telefono: se cambi telefono o svuoti il browser, salvalo prima in un file.</p>
          <div className="storico-file">
            <button type="button" className="secondario" onClick={() => { scarica(fileStorico(storico)); setMsgStorico('Storico salvato nei download.'); }}>Salva lo storico</button>
            <label className="secondario">Riprendi da un file<input type="file" accept="application/json,.json" onChange={(e) => { void riprendiStorico(e.target.files?.[0]); e.target.value = ''; }} /></label>
          </div>
          {msgStorico && <p className="sub" role="status">{msgStorico}</p>}
          <div className="cancella-dati">
            {!confermaCancella
              ? <button type="button" className="link-cancella" onClick={() => setConfermaCancella(true)}>Cancella i miei dati da questo telefono</button>
              : <>
                <p>Cancello storico, nome per le sfide e preferenze. Se non hai salvato lo storico in un file, non si può recuperare.</p>
                <button type="button" className="secondario" onClick={async () => {
                  await cancellaDatiLocali(); setStorico([]); setMioNome(''); setPrecedente(null); setConfermaCancella(false);
                  setMsgStorico('Dati cancellati da questo telefono.');
                }}>Sì, cancella</button>{' '}
                <button type="button" className="secondario" onClick={() => setConfermaCancella(false)}>Annulla</button>
              </>}
          </div>
        </section>
      )}
      <Installa visibile={storico.length > 0 && fase !== 'analisi'} />
      {storico.length === 0 && (
        <p className="riprendi-vuoto">
          <label>Cambiato telefono? <u>Riprendi il tuo storico da un file</u><input type="file" accept="application/json,.json" onChange={(e) => { void riprendiStorico(e.target.files?.[0]); e.target.value = ''; }} /></label>
          {msgStorico && <span role="status"> {msgStorico}</span>}
        </p>
      )}
      <section className="card maestro" aria-labelledby="maestro-titolo">
        <img className="maestro-foto" src={FOTO} alt="" width="1200" height="798" loading="lazy" />
        <div className="maestro-testo">
          <p className="label">Il tuo maestro</p>
          <h2 id="maestro-titolo">{MAESTRO.nome}</h2>
          <p className="maestro-ruolo">{MAESTRO.ruolo}</p>
          <p>{MAESTRO.chi}</p>
          <a className="correzione" href={MAESTRO.whatsappLink} target="_blank" rel="noopener noreferrer">
            <img src={LOGO_NERO} alt="" width="30" height="19" />
            <span><b>Chiedimi una correzione video</b><small>WhatsApp {MAESTRO.whatsapp}</small></span>
          </a>
        </div>
      </section>
      <footer className="piede"><img src={LOGO_NERO} alt="" width="28" height="18" /><span>{MAESTRO.nome} · {MAESTRO.tagline}</span><small>L'analisi avviene sul telefono: il video non lascia il tuo dispositivo. Dopo il primo uso funziona anche senza rete.</small>
        <details className="dati-info">
          <summary>Dove finiscono i tuoi dati</summary>
          <ul>
            <li><b>Il video</b> si legge e si analizza su questo telefono. Non viene caricato online e l'app non lo conserva: quando chiudi la pagina resta solo il file originale nella tua galleria.</li>
            <li><b>Sul telefono restano</b> lo storico (data, nome del file, punteggi e focus di ogni analisi), il nome per le sfide e le preferenze (livello, modalità Sole, ascolto, avviso Installa). Li togli con «Cancella i miei dati da questo telefono» in «I tuoi progressi».</li>
            <li><b>Referto PDF, video analizzato e commento a voce</b> finiscono solo nei file che scarichi o condividi tu.</li>
            <li><b>Il link della sfida</b> contiene solo il punteggio e il nome che scegli di scrivere.</li>
            <li><b>Niente account, pubblicità o statistiche</b>: l'app non chiama servizi esterni. Il programma si scarica dal sito (ospitato su GitHub Pages, che come ogni sito riceve l'indirizzo di rete del telefono) e poi resta sul telefono. WhatsApp si apre solo se tocchi il pulsante per scrivere al maestro; dal referto con un messaggio già scritto (punteggio, curve e focus) che puoi cambiare prima di inviarlo.</li>
            <li><b>Il referto è automatico</b>: lo prepara un programma di intelligenza artificiale con i criteri del maestro.</li>
          </ul>
          <p>Questa è una spiegazione semplice, non ancora l'informativa privacy completa, che arriverà prima del lancio pubblico.</p>
        </details>
      </footer>
    </main>
  );
}

const MSG_ILLEGGIBILE = "Ho provato anche a convertirlo sul telefono, senza riuscirci. Prova ad aggiornare il browser o a scegliere un altro video; se il problema resta, manda uno screenshot di questo messaggio a Michele.";

/** Il video si vede? Controlla errori, dimensioni, dati caricati e che il fotogramma non sia tutto nero. */
function diagnosi(v: HTMLVideoElement): 'pronto' | 'fermo' | 'illeggibile' {
  if (v.error) return 'illeggibile';
  // metadati letti ma nessuna immagine: il browser ha l'audio ma non sa decodificare il video
  if (v.readyState >= 1 && v.videoWidth === 0) return v.readyState >= 2 ? 'illeggibile' : 'fermo';
  if (v.readyState < 2) return 'fermo';
  return fotogrammaNero(v) ? 'fermo' : 'pronto';
}

/** Interruttore a pillole, più comodo di un menu sul telefono. */
function Scelta<T extends string>({ valore, onChange, opzioni }: { valore: T; onChange: (v: T) => void; opzioni: [T, string][] }) {
  return (
    <div className="scelta" role="radiogroup">
      {opzioni.map(([v, t]) => (
        <button key={v} type="button" role="radio" aria-checked={valore === v} className={valore === v ? 'on' : ''} onClick={() => onChange(v)}>{t}</button>
      ))}
    </div>
  );
}

/** Nel riquadro ingrandito lo sciatore sta un po' sopra il centro: sotto resta spazio per i giudizi della curva. */
const POS_Y_ZOOM = 0.32;

const slug = (s: string) => s.replace(/\s+/g, '-');

function leggi<T extends string>(k: string, ammessi: T[], def: T): T {
  try { const v = localStorage.getItem(k) as T | null; return v && ammessi.includes(v) ? v : def; } catch { return def; }
}
function scrivi(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* navigazione privata */ } }

/** Tiene lo schermo acceso durante l'analisi: se il telefono si spegne, il browser la mette in pausa. */
async function schermoAcceso(): Promise<{ release: () => Promise<void> } | null> {
  const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
  try { return (await nav.wakeLock?.request('screen')) ?? null; } catch { return null; }
}

/** Record personale e confronto con l'analisi precedente (come i livelli di Carv: si vede quanto si sale). */
function Record({ storico, punti }: { storico: VoceStorico[]; punti: number }) {
  const carv = (s: VoceStorico) => (s.scala === 'carv' ? s.score! : scalaCarv(s.score!));
  // l'analisi appena fatta è la prima dello storico
  if (!Number.isFinite(punti) || storico[0]?.score !== punti) return null;
  const prima = storico.slice(1).filter((s) => typeof s.score === 'number');
  if (!prima.length) return null;
  const record = Math.max(...prima.map(carv)), ultimo = carv(prima[0]), diff = punti - ultimo;
  return (
    <p className="record">
      {punti > record ? <b>Nuovo record personale!</b> : <>Il tuo record: <b>{record}</b></>}
      {' · '}{diff === 0 ? 'uguale alla volta scorsa' : `${diff > 0 ? '+' : ''}${diff} rispetto alla volta scorsa`}
    </p>
  );
}

/** Il punteggio su un quadrante come lo Ski:IQ: arco da 60 a 180, diviso nelle fasce, con l'ago sul punteggio. */
function Quadrante({ punti }: { punti: number }) {
  const MIN = 60, MAX = 180, R = 80, cx = 100, cy = 96;
  const ang = (v: number) => Math.PI * (1 - (Math.min(MAX, Math.max(MIN, v)) - MIN) / (MAX - MIN));
  const pt = (v: number, r = R) => [cx + r * Math.cos(ang(v)), cy - r * Math.sin(ang(v))] as const;
  const arco = (a: number, b: number) => { const [x0, y0] = pt(a), [x1, y1] = pt(b); return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${R} ${R} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; };
  const fasce = [60, 110, 125, 140, 155, 180];
  const ok = Number.isFinite(punti);
  return (
    <svg className="quadrante" viewBox="0 0 200 118" role="img" aria-label={`Carving Score ${ok ? punti : 'non valutabile'} su una scala da 60 a 180`}>
      {fasce.slice(0, -1).map((f, i) => <path key={f} d={arco(f + 0.6, fasce[i + 1] - 0.6)} className={`q-fascia q-${i}`} />)}
      {ok && <path d={arco(MIN, punti)} className="q-valore" />}
      {ok && (() => { const [x, y] = pt(punti, R); return <circle cx={x} cy={y} r="7" className="q-ago" />; })()}
      <text x={cx} y={cy - 8} textAnchor="middle" className="q-num">{ok ? punti : '–'}</text>
      <text x={cx - R} y={cy + 18} textAnchor="middle" className="q-min">60</text>
      <text x={cx + R} y={cy + 18} textAnchor="middle" className="q-min">180</text>
    </svg>
  );
}

/** Linea del tempo delle curve sotto il video, come in Carv: ogni curva è un tratto colorato dal suo punteggio. */
function LineaCurve({ curve, punti, ora, t0, t1, onVai }: { curve: Curva[]; punti: number[]; ora: number; t0: number; t1: number; onVai: (t: number) => void }) {
  const d = Math.max(0.1, t1 - t0);
  const x = (t: number) => `${(100 * (t - t0)) / d}%`;
  const attiva = curve.findIndex((c) => ora >= c.inizio - 0.15 && ora <= c.fine + 0.15);
  const cambio = cambioTraCurve(curve, ora), fase = attiva >= 0 ? faseA(curve[attiva], ora) : null;
  return (
    <div className="linea-curve" role="group" aria-label="Curve nel video">
      <div className="lc-pista">
        {curve.map((c, i) => (
          <button key={i} type="button" className={`lc-curva v-${slug(giudizio7(punti[i]))}${i === attiva ? ' on' : ''}`}
            style={{ left: x(c.inizio), width: `${(100 * (c.fine - c.inizio)) / d}%` }}
            aria-label={`Curva ${i + 1} a ${c.lato}, ${giudizio7(punti[i])} ${scalaCarv(punti[i])}`} onClick={() => onVai(c.apice)}>
            {fasiCurva(c).slice(1).map((f) => (
              <i key={f.fase} className="lc-fase" style={{ left: `${(100 * (f.da - c.inizio)) / Math.max(0.01, c.fine - c.inizio)}%` }} />
            ))}
            <span>{i + 1}</span>
          </button>
        ))}
        <i className="lc-ora" style={{ left: x(Math.min(t1, Math.max(t0, ora))) }} />
      </div>
      <p className="lc-nota">{cambio >= 0 ? <>Cambio di spigolo tra la curva {cambio + 1} e la {cambio + 2}</> : attiva >= 0 ? <>Curva {attiva + 1} a {curve[attiva].lato} · <b>{giudizio7(punti[attiva])} {scalaCarv(punti[attiva])}</b>{fase && <> · <span className="lc-fase-nome">{fase}</span></>}</> : 'Tocca una curva per rivederla nel punto di massimo spigolo'}</p>
    </div>
  );
}

/** Il migliore punteggio di ogni criterio nelle analisi precedenti (l'ultima analisi è la prima dello storico). */
function recordCriteri(storico: VoceStorico[], punti: number): Map<string, number> {
  const prima = storico[0]?.score === punti ? storico.slice(1) : storico;
  const m = new Map<string, number>();
  for (const s of prima) for (const p of s.punti ?? []) if (Number.isFinite(p.punti)) m.set(p.voce, Math.max(m.get(p.voce) ?? 0, p.punti));
  return m;
}

function Barre({ punti, record, vari }: { punti: { voce: string; punti: number }[]; record?: Map<string, number>; vari?: Map<string, number> }) {
  return (
    <div className="scores">
      {punti.map((p) => {
        const rec = record?.get(p.voce);
        return (
          <div key={p.voce} className="score">
            <span>{p.voce}<small className="g7">{giudizio7(p.punti)}{rec !== undefined && Number.isFinite(p.punti) ? (p.punti > rec ? ' · nuovo record' : ` · record ${rec}`) : ''}</small></span>
            <div className="bar"><div className={`v-${slug(giudizio7(p.punti))}`} style={{ width: `${Number.isNaN(p.punti) ? 0 : p.punti}%` }} /></div>
            <b>{Number.isNaN(p.punti) ? '–' : p.punti}{vari?.has(p.voce) && (
              <small className={`vari ${vari.get(p.voce)! > 0 ? 'su' : 'giu'}`} title="Rispetto all'analisi precedente">
                {vari.get(p.voce)! > 0 ? `▲${vari.get(p.voce)}` : `▼${-vari.get(p.voce)!}`}
              </small>
            )}</b>
            {OBIETTIVI[p.voce] && <small className="obiettivo">Obiettivo: {OBIETTIVI[p.voce]}</small>}
          </div>
        );
      })}
    </div>
  );
}

/** Scala e margini del video dentro il suo riquadro (object-fit: contain). */
function fit(v: HTMLVideoElement, w: number, h: number) {
  const vw = v.videoWidth || 1, vh = v.videoHeight || 1;
  const s = Math.min(w / vw, h / vh);
  return { s, ox: (w - vw * s) / 2, oy: (h - vh * s) / 2 };
}
