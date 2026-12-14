# Diario di sviluppo – app di analisi video per sciatori

Michele Parisi, maestro di sci. Lavoro a cicli dal 14/12/2026 al 19/12/2026 ore 13:30 (ora italiana), un ciclo ogni 8 ore.
Regola d'oro: la correttezza tecnica dello sci viene prima della grafica. Niente metriche che non si misurano in modo affidabile; le stime si dichiarano come stime.

## 1. Stato attuale dell'app

**Funziona (verificato nel cloud con Chromium, 14/12/2026)**
- Caricamento video, tocco sullo sciatore con conferma (scheletro o "Non lo trovo"), analisi sul telefono con MediaPipe, zoom sullo sciatore.
- Video HEVC/HDR dell'iPhone: conversione sul telefono (src/converti.ts) se il browser non lo legge.
- Referto: Carving Score sulla scala Ski:IQ di Carv, 5 criteri del maestro + 3 metriche degli sci, curva per curva, ritmo, simmetria, classifica (5 curve di fila).
- Download del referto PDF e del video analizzato, ora con il marchio di Michele.
- Punteggi di riferimento (rigidi): Livello 7 = 145, IMG_3126 (Michele, Carv 156) = 147, IMG_5305 = 134.

**Da verificare / non funziona ancora bene**
- Michele segnala: a volte il video resta fermo, non si carica o l'analisi è sbagliata. Non riprodotto nel cloud (manca Safari/iPhone): serve la riga "Dettagli per Michele" o una registrazione dello schermo.
- Velocità: 50-100 s per analizzare 10-20 s di video nel cloud (CPU); su iPhone non misurata.
- In console compaiono 2 errori di MediaPipe che prova a mandare statistiche a Google (bloccati di proposito dalla CSP): innocui ma da zittire.
- Le misure 3D (spalle alle punte, bacino centrale) dipendono dall'angolo di ripresa.

## 2. Backlog (impatto alto e sforzo basso in cima)

1. **Robustezza caricamento/analisi** su iPhone: timeout e messaggi chiari quando il video si blocca, ripresa automatica, nessuno stato "appeso" (impatto altissimo).
2. **Zittire la telemetria di MediaPipe** (errori in console) senza toccare il modello.
3. **Barra di avanzamento con tempo stimato** e fotogramma corrente durante l'analisi (sembra bloccata quando non lo è).
4. **Timeline delle curve** sotto il video: tocchi la curva e il video salta lì, colorata per punteggio (stile Carv).
5. **Fermo immagine frame per frame** (avanti/indietro di un fotogramma) e rallentatore 0,25x nel lettore.
6. **Pagina referto stile Carv**: punteggio grande con scala delle fasce, 3 "focus" con esercizio correttivo, criteri a schede.
7. **Esercizi correttivi** per ogni criterio (testi di Michele) nel referto e nel PDF.
8. **Punti di forza** nel referto (i 2 criteri migliori), non solo gli errori.
9. **Fasi della curva** (impostazione, conduzione, chiusura) mostrate sulla timeline e usate nei giudizi.
10. **Confronto con una curva di riferimento** (Livello 7) affiancato o sovrapposto.
11. **Strumenti di disegno** sul fermo immagine (linee, angoli, cerchi) per le correzioni di Michele, esportabili come immagine.
12. **Esportazione di un'immagine annotata** (fotogramma con scheletro e giudizi) da mandare su WhatsApp.
13. **Interfaccia da pista**: bottoni grandi per i guanti, contrasto alto al sole, modalità scura automatica.
14. **Alleggerire l'app**: caricare ffmpeg e jsPDF solo quando servono, controllare il peso del primo caricamento, modello pose in cache (PWA).
15. **Distanza tra le gambe / base d'appoggio** come misura (solo se affidabile da davanti).
16. **Flessione di caviglia, ginocchio e anca** per fase di curva, mostrata come stima con margine d'errore.
17. **Confronto tra due video** dello stesso allievo (prima/dopo).
18. **Valutare RTMPose / RTMW3D** (via onnxruntime-web, rtmlib-ts) come alternativa a MediaPipe per sciatori piccoli o lontani.
19. **Contatto per la correzione video** di Michele nel referto (WhatsApp/email: serve il suo ok).

## 3. Registro dei cicli

### Ciclo 1 – 14/12/2026 (pomeriggio)
- **Nomi dei criteri** (richiesta di Michele): "Busto verso gli sci" → **Spalle alle punte**; "Posizione pronta" → **Posizione di base**; "Bacino sopra i piedi" → **Bacino centrale** (dalla "centralità" sugli sci). **Flesso-estensione eliminata.** Invariati: Spalle in bolla, Tempismo di curva, Angolo di spigolo, Sci paralleli, Angolazione.
- **Spalle alle punte giudicata per fase di curva**: nuova misura con il segno (src/metrics.ts `spalleRot`). A inizio curva (primo 35%) le spalle devono guardare le punte; da metà curva lo sterno può andare verso la punta dello sci esterno. Il busto che ruota dentro la curva pesa 1,5 volte. Verifica: sul Livello 7 il segno segue sempre il lato della curva (8-27° a inizio curva, 22-50° da metà curva, sempre verso l'esterno); su IMG_5305 una curva ruota dentro (-72°) e viene giudicata "da correggere". Il referto mostra i gradi come "stima".
- **Marchio di Michele** nel referto PDF (intestazione scura col logo MP, punteggio sulla scala delle fasce Ski:IQ, riquadro "Il tuo maestro" con foto e presentazione, piè di pagina) e nel video analizzato (firma piccola col logo in basso a destra, cartolina finale di 3 s con foto, punteggio, logo e "Metodo, cura, costanza."). Logo e foto anche in alto nell'app.
- Risultato: punteggi quasi invariati (L7 145, IMG_3126 147, IMG_5305 134), 26 test passati, nessun errore in console oltre alla telemetria bloccata.

## 4. Ricerche fatte

- 14/12 Carv 25/26: percorso di coaching per "Skills" invece che per sole metriche ([blog Carv](https://getcarv.com/blog/skills-carvs-new-coaching-pathway-2), [novità 25/26](https://getcarv.com/whats-new), [changelog](https://carv.featurebase.app/changelog)). Idea: legare ogni criterio a un esercizio e a un obiettivo della settimana.
- 14/12 Nuovi concorrenti solo-video su App Store: AlpineAI, Poser, EDGIN, SnowMotion, Ride ([AlpineAI](https://apps.apple.com/app/id6823009577), [Poser](https://apps.apple.com/app/id6808670382), [EDGIN](https://apps.apple.com/app/id6754226666)). Il mercato dell'analisi video dello sci si sta riempiendo: il vantaggio di Michele sono i suoi criteri da maestro e la correzione personale. Da approfondire nel prossimo ciclo di ricerca.
- 14/12 Pose estimation: RTMPose/RTMW gira nel browser con onnxruntime-web ([rtmlib-ts](https://www.pkgstats.com/pkg:rtmlib-ts), [RTMW](https://arxiv.org/abs/2407.08634v1)); MediaPipe resta il più semplice e leggero ([guida web](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js)). Già provati e scartati: modello pose "lite" (solo 16% più veloce), modalità VIDEO di MediaPipe.

## 5. Domande per Michele

1. **Spalle alle punte**: da metà curva, fino a quanti gradi verso la punta dello sci esterno è ancora giusto per te (10°, 20°, 30°)? Oltre quella soglia lo considero eccesso di contro-rotazione.
2. **Bacino centrale**: ti piace come nome al posto di "Bacino sopra i piedi"? Alternative: "Centralità", "Bacino avanti".
3. **Correzione video**: che contatto mettere nel referto per chiederti una correzione (WhatsApp, email, Instagram)?

### Risposte di Michele
(nessuna ancora)
