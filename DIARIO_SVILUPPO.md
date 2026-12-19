# Diario di sviluppo – app di analisi video per sciatori

Michele Parisi, maestro di sci. Lavoro a cicli dal 14/12/2026 al 19/12/2026 ore 13:30 (ora italiana), un ciclo ogni 2 ore (Michele, 14/12: prima erano 8).
Michele, 14/12 (regole definitive): ogni sua richiesta si fa tutta in **un'unica grande sessione**, mai a pezzi; quando non ci sono richieste, un **giro automatico ogni 2 ore** (test, ottimizzazioni, upgrade innovativi) e **ogni 4 ore anche una ricerca avanzata**. Marchio di Michele (logo MP, sua foto) in tutta l'app.
Michele, 14/12: "unisci ogni volta le versioni evolute senza che io ti chieda nulla" → a fine ciclo, se i test e il banco di prova passano, la PR si unisce e va online.
Regola d'oro: la correttezza tecnica dello sci viene prima della grafica. Niente metriche che non si misurano in modo affidabile; le stime si dichiarano come stime.

## 1. Stato attuale dell'app

**Funziona (collaudo finale nel cloud con Chromium, 19/12/2026 11:52)**
- Caricamento video (anche HEVC/HDR dell'iPhone, convertito sul telefono), tocco sullo sciatore con conferma, analisi sul telefono con MediaPipe, zoom sullo sciatore, annulla.
- Referto: Carving Score sulla scala Ski:IQ di Carv, 5 criteri del maestro + 3 metriche degli sci, curva per curva con fasi, ritmo, simmetria, affidabilità, focus unico con «Guardati quando lo fai bene», confronto tra due curve e con la sagoma del Livello 7 (arco corto e medio), ascolto a voce in tre modi, modalità Sole, tasti rapidi, dichiarazione che il referto è automatico.
- Download: referto PDF col marchio di Michele (anche sagome, Livello 7, giornata, stagione, sequenza), video analizzato (tagliato sulle curve, con commento a voce facoltativo e fermo di 3 s sui disegni), foto annotata, sequenza della curva.
- Progressi: storico sul telefono, grafico per periodo, giornata (criterio salito/sceso, prossimo focus), stagione, record, sfida con link, salva/riprendi/cancella i dati, «Dove finiscono i tuoi dati».
- Funziona senza rete dopo il primo uso (analisi, PDF, video); installabile; su Android riceve video condivisi dalla galleria.
- Punteggi di riferimento (stabili dal 15/12): Livello 7 = 143 (±2), IMG_3126 (Michele, Carv 156) = 145, IMG_5305 = 139. 70 test automatici, 0 errori in console, accessibilità 0 problemi in chiaro, scuro e Sole.

**Da verificare su telefono vero (non possibile nel cloud)**
- iPhone: lettura dei video HEVC, velocità dell'analisi, voce, permesso del microfono e audio nel video col commento.
- Android: ricezione dei video dalla galleria (condividi → Sci Carving).
- Nel cloud: 45-100 s per 8-14 s di video (CPU). Le misure 3D (spalle alle punte, bacino) dipendono dall'angolo di ripresa.

## 2. Backlog (impatto alto e sforzo basso in cima)

1. **Robustezza su iPhone vero**: chiedere a Michele una prova; se qualcosa si blocca, la riga "Dettagli per Michele" o una registrazione dello schermo.
6. **Pagina referto stile Carv**: punteggio grande con scala delle fasce, 3 "focus" con esercizio correttivo, criteri a schede.
7. **Esercizi correttivi** per ogni criterio (testi di Michele) nel referto e nel PDF.
9. **Fasi della curva** (impostazione, conduzione, chiusura): mostrate sulla linea del tempo e sotto il video (16/12); manca usarle nei giudizi (serve il parere di Michele su cosa guardare in ogni fase).
10. **Confronto con una curva di riferimento** (Livello 7): fatto il 18/12 come sagoma all'apice sovrapposta (indicativa), in arco medio e in arco corto.
11. **Commento vocale di Michele** sul video scaricato: fatto il 18/12 («Con il mio commento a voce»); da provare su iPhone.
12. **Strumenti di disegno** sul fermo immagine: fatte le linee con l'angolo, l'angolo tra due linee, i cerchi, le frecce e "Togli l'ultimo" (15-16/12). Possibili in futuro: testo e colori.
13. **Interfaccia da pista**: fatta la modalità Sole (15/12). Fatto anche il referto letto ad alta voce (15/12), ora in tre modi: breve, completo, curva per curva (17/12).
14. **Alleggerire ancora**: fatta la foto in WebP (16/12); i caratteri non servono.
15. **Distanza tra le gambe / base d'appoggio** come misura (solo se affidabile da davanti).
16. **Flessione di caviglia, ginocchio e anca** per fase di curva, mostrata come stima con margine d'errore.
17. **Confronto tra due video** dello stesso allievo (prima/dopo).
18. **Valutare RTMPose / RTMW3D** (via onnxruntime-web, rtmlib-ts) come alternativa a MediaPipe per sciatori piccoli o lontani.
20. **Ricerca dello sciatore al primo tocco**: misurata il 18/12, circa 4 s; alla prima volta l'app dice che sta preparando il programma.
22. **Riepilogo di stagione**: fatto nell'app e nel PDF (15/12).
23. **Sequenza della curva in un'immagine** (come la "Motion Photo" di EDGIN): fatta come immagine da scaricare e nel PDF con la curva migliore (16/12).
21. **Analisi più veloce**: misurare su iPhone; nel cloud 50-90 s per 10-20 s di video.

## 3. Registro dei cicli

### Ciclo 1 – 14/12/2026 (pomeriggio)
- **Nomi dei criteri** (richiesta di Michele): "Busto verso gli sci" → **Spalle alle punte**; "Posizione pronta" → **Posizione di base**; "Bacino sopra i piedi" → **Bacino centrale** (dalla "centralità" sugli sci). **Flesso-estensione eliminata.** Invariati: Spalle in bolla, Tempismo di curva, Angolo di spigolo, Sci paralleli, Angolazione.
- **Spalle alle punte giudicata per fase di curva**: nuova misura con il segno (src/metrics.ts `spalleRot`). A inizio curva (primo 35%) le spalle devono guardare le punte; da metà curva lo sterno può andare verso la punta dello sci esterno. Il busto che ruota dentro la curva pesa 1,5 volte. Verifica: sul Livello 7 il segno segue sempre il lato della curva (8-27° a inizio curva, 22-50° da metà curva, sempre verso l'esterno); su IMG_5305 una curva ruota dentro (-72°) e viene giudicata "da correggere". Il referto mostra i gradi come "stima".
- **Marchio di Michele** nel referto PDF (intestazione scura col logo MP, punteggio sulla scala delle fasce Ski:IQ, riquadro "Il tuo maestro" con foto e presentazione, piè di pagina) e nel video analizzato (firma piccola col logo in basso a destra, cartolina finale di 3 s con foto, punteggio, logo e "Metodo, cura, costanza."). Logo e foto anche in alto nell'app.
- Risultato: punteggi quasi invariati (L7 145, IMG_3126 147, IMG_5305 134), 26 test passati, nessun errore in console oltre alla telemetria bloccata.

### Ciclo 2 – 14/12/2026 (pomeriggio)
- Risposte di Michele applicate: spalle verso la punta esterna solo "pochi gradi" → tolleranze della stima ridotte (inizio curva 15°→10°, da metà curva 35°→25°); "Bacino centrale" → **Posizione del bacino**; **WhatsApp di Michele** nel PDF (link cliccabile) e nel referto dell'app ("Correzione video di Michele Parisi").
- Risultato: L7 143, IMG_3126 144, IMG_5305 132 (più rigidi di 1-3 punti), 26 test passati, nessun errore in console oltre alla telemetria bloccata. Unito e pubblicato (PR #15).

### Sessione unica – 14/12/2026 (la richiesta completa di Michele)
- **Robustezza**: (1) sorveglianza della lettura dei fotogrammi: se il decoder del telefono non risponde per 8 s, dà fotogrammi vuoti, finisce prima del tempo o **ripete sempre la stessa immagine** (impronta 12x12 uguale per 3 fotogrammi), l'analisi continua spostando il video dal punto esatto. Prima, con il decoder bloccato a metà (simulato nel banco di prova), l'analisi finiva con 2 curve e 137 invece di 4 curve e 144: ora 143. (2) Il modello si prepara una volta sola anche se richiesto più volte; se la scheda grafica non risponde in 12 s o dà errore (es. app tornata in primo piano) riparte sul processore. (3) Video che non si carica: dopo 10 s senza nemmeno la durata si passa da solo al tentativo successivo (fino alla conversione). (4) Tasto **Annulla** durante l'analisi.
- **Interfaccia col marchio di Michele**: apertura con la sua foto a tutta larghezza, logo MP, traccia degli sci sulla neve, "di Michele Parisi, maestro di sci"; punteggio su un **quadrante 60-180** diviso nelle fasce Ski:IQ; **linea delle curve sotto il video** (colorata per giudizio, tocchi e il video salta all'apice, stile Carv); scheda **Il tuo maestro** con foto, presentazione e WhatsApp; piè di pagina col logo.
- **Leggerezza**: MediaPipe caricato solo quando serve (prima pagina da 443 a 299 KB di JavaScript); il modello inizia a scaricarsi già al tocco su "Scegli".
- Risultato: L7 143, IMG_3126 144, IMG_5305 132; lettura di riserva dal video 141; 26 test passati; nessun errore in console oltre alla telemetria bloccata.

### Giro automatico – 14/12/2026 15:52 (senza ricerca avanzata: tocca al prossimo giro)
- **Console pulita**: le statistiche che MediaPipe prova a mandare a Google si fermano prima di partire (prima: 2 errori in console a ogni analisi). Nessun dato esce dal telefono, come prima.
- **Lettore per le correzioni**: avanti/indietro di un fotogramma (‹ ›) e rallentatore a tre velocità 1x / 0,5x / 0,25x (prima solo 0,4x); bottoni da 44 px per i guanti.
- **Punti di forza**: i 2 criteri migliori (da "molto buono" in su) in verde, prima di "Su cosa lavorare", nell'app e nel PDF.
- Risultato: L7 143, IMG_3126 144, IMG_5305 132; zero errori in console (verificato senza filtri); 27 test passati.

### Giro automatico – 14/12/2026 17:52 (con ricerca avanzata)
- **Affidabilità dell'analisi** nel referto e nel PDF: alta / media / bassa, con la parte di sciata misurata bene, la visibilità del corpo e la ripresa da davanti (idea da AlpineAI, che mostra la confidenza del tracciamento; regola di Michele: le stime approssimative si dichiarano). L7 alta (92%), IMG_3126 media (84%), IMG_5305 media (74%).
- **Record personale**: sotto il punteggio, "Nuovo record personale!" oppure "Il tuo record: N" e la differenza con l'analisi precedente (idea dai livelli di Carv che si vedono salire).
- Risultato: L7 143, IMG_3126 144, IMG_5305 132; zero errori in console; 28 test passati.

### Giro automatico – 14/12/2026 19:52 (senza ricerca: tocca al prossimo giro)
- **Obiettivo di ogni criterio** sotto la sua barra, nell'app e nel PDF, con le soglie vere del programma (es. "spigolo pieno entro il 40% della curva", "tibie entro 14°"). Richiesta emersa dai forum di istruttori ("qual è il numero giusto?").
- **Record per criterio** (come i livelli di Carv Skills): accanto al giudizio compare "record N" o "nuovo record", confrontando con le analisi precedenti salvate sul telefono.
- Risultato: L7 143, IMG_3126 144, IMG_5305 132; zero errori in console; 29 test passati (nuovo test: ogni criterio ha il suo obiettivo).

### Giro automatico – 14/12/2026 21:52 (con ricerca avanzata)
- **Foto del fotogramma annotato**: nel lettore, "Foto" crea un JPEG dell'istante che si guarda con scheletro, giudizi della curva e firma di Michele (con il tempo in secondi); su iPhone si apre la condivisione (WhatsApp). Con lo zoom acceso è inquadrato sullo sciatore.
- **Ripeti curva**: la curva che si sta guardando torna all'inizio in loop (con 0,5x o 0,25x per le correzioni).
- Risultato: L7 143, IMG_3126 144, IMG_5305 132; zero errori in console; 29 test passati; loop e foto provati nel banco di prova.

### Giro automatico – 14/12/2026 23:52 (senza ricerca: tocca al prossimo giro)
- **Funziona anche senza rete** (public/sw.js): dopo il primo uso app, modello della postura, wasm, immagini e le parti dell'analisi e del PDF restano sul telefono. La pagina si prende prima dalla rete (aggiornamenti sempre), senza rete dalla copia salvata. Prova nel banco di prova: primo uso online, poi rete staccata, ricarica e analisi completa = 144, come online. Se si aggiorna il modello o MediaPipe, cambiare VERSIONE in public/sw.js.
- **Icona MP** per "Aggiungi a Home" dell'iPhone (192 e 512 px, logo bianco su verde abete) e nome "Sci Carving · Michele Parisi".
- Risultato: L7 143, IMG_3126 144, IMG_5305 132; zero errori in console; 29 test passati.

### Giro automatico – 15/12/2026 01:52 (con ricerca avanzata)
- **Confronta due curve** nel referto: di partenza la curva migliore e la peggiore, affiancate con i fotogrammi all'apice ingranditi sullo sciatore (pulsante "Mostra i fotogrammi affiancati", per non fermare il video senza chiederlo), tabella criterio per criterio con la differenza A−B e la frase sulla differenza più grande. Si possono scegliere altre due curve (es. una a destra e una a sinistra per il lato debole). Toccando un fotogramma si va a quella curva nel video.
- **PDF**: nuova sezione "La curva migliore e la peggiore a confronto" con i due fotogrammi e le 3 differenze più grandi.
- Risultato: L7 143, IMG_3126 144, IMG_5305 132; zero errori in console; 31 test passati.
- Da guardare: su IMG_5305 una curva ha "Spalle alle punte" 5 contro 99 dell'altra: verificare se è un errore di misura 3D (angolo di ripresa) prima di fidarsi dei valori estremi.

### Giro automatico – 15/12/2026 03:52 (senza ricerca: tocca al prossimo giro)
- **Controllo di una misura sospetta**: su IMG_5305 la curva 5 (a 10,8 s) dava "Spalle alle punte" 5 su 100 con le spalle girate di 72° verso l'interno. Guardati i fotogrammi: lo sciatore è già passato davanti al telefono ed è ripreso di schiena e di lato, il modello 3D sbaglia. Regola nuova: oltre 45° verso l'interno la misura è "non affidabile in questa curva" e non entra nel punteggio (nei video buoni il massimo verso l'interno è 37°). IMG_5305 da 132 a 134; L7 e IMG_3126 invariati.
- **Linee sul fermo immagine** (strumento "Linee" nel lettore): si traccia col dito una linea e compare il suo angolo rispetto all'orizzontale del video (es. linea delle spalle, delle ginocchia, del pendio). Le linee restano su quel fotogramma, "Cancella" le toglie, e con "Foto" finiscono nell'immagine con la firma di Michele. Avviso nell'app: se il telefono era storto, anche l'angolo lo è.
- Valutata la riduzione dei caratteri: 10 file per 170 KB, il browser scarica solo quelli usati e restano in cache offline → non vale la pena toccarli.
- Risultato: L7 143, IMG_3126 144, IMG_5305 134; zero errori in console; 33 test passati.

### Giro automatico – 15/12/2026 05:52 (con ricerca avanzata)
- **Il tuo focus per la prossima discesa**: in cima alle correzioni un solo criterio da allenare (consiglio + obiettivo), come il "Focus skill" unico di Carv e il "un consiglio per la prossima discesa" di Skiing AI. Lo storico ricorda il focus; all'analisi dopo compare "Focus della volta scorsa: X, da A a B (+d, stai migliorando / stabile / insisti ancora)". Le altre correzioni restano sotto "Poi lavora anche su". Anche nel PDF, riquadro col bordo larice.
- Risultato: L7 143, IMG_3126 144, IMG_5305 134; zero errori in console; 34 test passati. Provato con uno storico finto (focus Posizione di base 60 → 68).

### Giro automatico – 15/12/2026 07:52 (senza ricerca: tocca al prossimo giro)
- **La tua stagione** (src/stagione.ts) in cima a "I tuoi progressi": analisi e giorni sulla neve della stagione (dal 1° ottobre), Carving Score migliore con la data, differenza dalla prima analisi, criteri più migliorati (dal primo all'ultimo valore, almeno +3) e "focus riusciti" (focus saliti di almeno 3 punti all'analisi dopo). Compare dalla seconda analisi della stagione. Come il riepilogo di stagione di Carv e il report di fine stagione di Ski Lab.
- Risultato: L7 143, IMG_3126 144, IMG_5305 134; zero errori in console; 36 test passati.

### Giro automatico – 15/12/2026 09:52 (con ricerca avanzata)
- **Misure all'apice più stabili** (src/turns.ts, apicePulito): "Spalle in bolla", "Angolo di spigolo" e "Angolazione" leggevano un solo fotogramma all'apice; ora la mediana dei 5 fotogrammi misurati attorno all'apice (±0,13 s). Una lettura storta del modello non cambia più il voto. Effetto: L7 143 (uguale), IMG_3126 145 (+1), IMG_5305 139 (+5: l'angolazione all'apice era sottostimata da singole letture, 64 → 71; spalle in bolla 65 → 71). Resta sotto il Livello 7, ma la distanza cala: **da tenere d'occhio con Michele** se gli sembra troppo generoso.
- Risultato: zero errori in console; 37 test passati.

### Giro automatico – 15/12/2026 11:52 (senza ricerca: tocca al prossimo giro)
- **Scheletro senza tremolio** (src/liscio.ts): lo scheletro disegnato nel lettore, nel video scaricato, nella Foto e nei fotogrammi del PDF è la media pesata 1-2-3-2-1 dei fotogrammi misurati vicini, centrata (nessun ritardo). Tremolio misurato (seconda differenza dei punti di spalle, anche, ginocchia): L7 da 26 a 9 px, IMG_3126 da 10 a 5 px, IMG_5305 da 34 a 13 px. Solo grafica: i voti usano le misure originali e non cambiano (idea dalla ricerca delle 09:52).
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; 37 test passati.

### Giro automatico – 15/12/2026 13:52 (con ricerca avanzata)
- **Modalità Sole** (pulsante sotto "Scegli o registra un video", si ricorda la scelta): sfondo bianco, testo nero, accento larice più scuro (#8f4a00), bordi neri sulle schede e sui pulsanti, testo secondario quasi nero, caratteri un po' più grandi. Funziona anche se il telefono è in modalità scura. Per leggere il referto in pista, al sole sulla neve.
- Risultato: L7 143 (una volta 141 in un giro più lento: variazione di ±2 tra esecuzioni, già vista), IMG_3126 145, IMG_5305 139; zero errori in console; 37 test passati.

### Giro automatico – 15/12/2026 15:52 (senza ricerca: tocca al prossimo giro)
- **Ascolta il referto** (src/voce.ts): pulsante sotto il punteggio; il telefono legge in italiano Carving Score e fascia, l'esito del focus della volta scorsa, i punti di forza e il focus per la prossima discesa con il consiglio di Michele. Usa la sintesi vocale del telefono: gratis, senza rete, niente servizi esterni. Frasi lette una alla volta (su iPhone i testi lunghi si troncano); "Ferma" interrompe. Idea dalla ricerca delle 13:52 (Nivo AI legge il referto, guida a voce per l'aperto).
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; 38 test passati. Voce provata nel banco con una sintesi finta (Chromium nel cloud non ha voci): 5 frasi in it-IT, pulsante torna a "Ascolta" alla fine. Da sentire su iPhone vero.

### Giro automatico – 15/12/2026 17:52 (con ricerca avanzata)
- **Sfida un amico** (src/sfida.ts): con almeno 5 curve di fila (regola di Michele per la classifica) il referto offre "Sfida un amico": nome facoltativo, poi il link parte col foglio di condivisione (WhatsApp) o viene copiato. Il link porta solo nome pulito (max 20 lettere) e punteggio della classifica (`?sfida=144&da=Giulia`): niente video, niente account, niente server, zero costi. Chi apre il link vede "Giulia ti sfida con 144"; dopo la sua analisi il referto dice "Hai vinto di 2" o "Ti mancano 6 punti" e propone "Rilancia la sfida". Primo passo verso i duelli 1v1 del piano anti-Carv, senza login (regola: niente login senza chiedere).
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; 41 test passati. Provato il giro completo: link ricevuto → banner → analisi → esito → nuovo link negli appunti.

### Giro automatico – 15/12/2026 19:52 (senza ricerca: tocca al prossimo giro)
- **Controllo qualità delle novità di oggi**, senza rete: primo uso online, poi rete staccata e apertura di un link di sfida → banner della sfida e analisi completa (IMG_3126 = 145, come online).
- **Corretto**: il service worker salvava una copia della pagina per ogni link diverso (`?sfida=…`); ora ne tiene una sola e senza rete la usa per qualsiasi link. **Corretto**: senza rete mancava un peso del carattere Besley (600, usato da focus e sfida) se prima non era mai stato mostrato; ora dopo 4 s dall'apertura si preparano tutti i 10 caratteri del referto.
- Peso dell'app: JS principale 324 kB (107 kB compresso), CSS 24 kB: invariato nell'ordine di grandezza nonostante le 8 novità del giorno (MediaPipe, PDF e conversione si caricano solo quando servono).
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; 41 test passati.

### Giro automatico – 15/12/2026 21:52 (con ricerca avanzata)
- **La tua stagione nel PDF**: dopo il confronto tra curve, se lo storico ha almeno 2 analisi della stagione, il referto riporta analisi, giorni sulla neve, Carving Score migliore, differenza dalla prima analisi, criteri migliorati e focus riusciti. Utile a Michele per le correzioni a pagamento e come report di fine stagione (idea da Ski Lab).
- **Provata e scartata** la "velocità di messa sullo spigolo" (°/s, dalla ricerca qui sotto) calcolata dall'inclinazione delle gambe nel video: mediane per curva L7 111, IMG_3126 110, IMG_5305 143 con valori per curva da 52 a 143 → troppo rumorosa e non distingue i livelli. Non entra nell'app (regola: niente misure inaffidabili).
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; 41 test passati.

### Giro automatico – 16/12/2026 00:52 ora italiana (giro delle 23:52 UTC, senza ricerca: tocca al prossimo giro)
- **Angolo tra due linee**: con lo strumento "Linee", dalla seconda linea compare anche "tra le linee X°" (angolo tra le ultime due, 0-90°, non dipende dal verso in cui si traccia). Serve per misurare a mano, per esempio, tibia contro busto (angolazione) o spalle contro pendio. Nella Foto le linee ora stanno sopra al riquadro dei giudizi.
- **Foto del maestro in WebP**: da 74 a 41 kB (−45%), stessa risoluzione 1200 px; testata, PDF, video e Foto la usano come prima.
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; 42 test passati.

### Giro automatico – 16/12/2026 02:52 ora italiana (giro delle 01:52 UTC, con ricerca avanzata)
- **Riprovati i video con sciatori lontani** che l'11/12 davano "sciatore non trovato": registrazione schermo Instagram (421da543, sciatore alto ~61 px) → 3 curve, 125; video .mov 478x850 (0a86cce2, tocco a 14 s, ~54 px) → 2 curve, 130. Ora funzionano grazie al tracciamento e ai ritagli ingranditi dei giorni scorsi.
- **Affidabilità con la grandezza dello sciatore**: si misura l'altezza mediana spalle-caviglie nel video; sotto 70 px l'affidabilità scende a "media" e spiega "sciatore piccolo nel video (61 px): misure meno precise, riprendi più da vicino". Video di riferimento: Michele 87 px, L7 141, IMG_5305 177 (nessun cambiamento per loro). Punteggi invariati.
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; 43 test passati.

### Giro automatico – 16/12/2026 03:52 ora italiana (giro delle 02:52 UTC, senza ricerca: tocca al prossimo giro)
- **Cerchi sul fermo immagine**: il pulsante "Linee" ora si chiama "Disegna" e permette di scegliere Linea o Cerchio. Il cerchio parte dal punto da evidenziare (ginocchio, spalla, bastoncino) e cresce col dito; non ha un angolo, quindi non entra nel calcolo "tra le linee". Anche i cerchi finiscono nella "Foto".
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; 44 test passati.

### Giro automatico – 16/12/2026 05:52 ora italiana (giro delle 04:52 UTC, con ricerca avanzata)
- **Frecce sul fermo immagine**: in "Disegna" ora c'è anche Freccia (parti dalla parte del corpo e trascina dove dovrebbe andare). Nuovo tasto **"Togli l'ultimo"** per annullare solo l'ultimo disegno; "Cancella" (tutto) compare da due disegni in su. Le frecce non entrano nell'angolo "tra le linee".
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; 45 test passati.

### Giro automatico – 16/12/2026 07:52 ora italiana (giro delle 06:52 UTC, senza ricerca: tocca al prossimo giro)
- **Sequenza della curva**: nuovo tasto "Sequenza" sotto il video. Prende la curva che si sta guardando (o la più vicina) e crea un'unica immagine con 5 fotogrammi ingranditi sullo sciatore (inizio, verso l'apice, apice, verso la fine, fine), lo scheletro, il punteggio della curva e la firma di Michele. Si condivide su WhatsApp come la Foto. Tempo: 2-6 s nel cloud.
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; 46 test passati.

### Giro automatico – 16/12/2026 09:52 ora italiana (giro delle 08:52 UTC, con ricerca avanzata)
- **Sequenza nel referto PDF**: dopo "La curva migliore e la peggiore a confronto" c'è "La curva migliore dall'inizio alla fine", con 5 fotogrammi affiancati (inizio, apice, fine e i due momenti in mezzo).
- **Sequenza più pulita**: ogni momento si aggancia al fotogramma misurato più vicino (entro 0,25 s). Prima, su L7, un fotogramma usciva senza scheletro e con lo sciatore tagliato; ora sono tutti inquadrati. Vale anche per il tasto "Sequenza".
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; 47 test passati.

### Giro automatico – 16/12/2026 11:52 ora italiana (giro delle 10:52 UTC, senza ricerca: tocca al prossimo giro)
- **Fasi della curva**: ogni curva sulla linea del tempo ha due tacche che la dividono in impostazione, conduzione e chiusura; sotto il video, mentre scorre, compare la fase del momento ("Curva 1 a destra · buono 143 · conduzione"). Le fasi si stimano dallo spigolo misurato: impostazione finché lo spigolo non arriva al 70% del massimo, conduzione fino all'apice (massimo spigolo), poi chiusura. Nessun nuovo punteggio: solo per orientarsi nel video.
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; 48 test passati.

### Giro automatico – 16/12/2026 13:52 ora italiana (giro delle 12:52 UTC, con ricerca avanzata)
- **Sequenza con le fasi**: nel tasto "Sequenza" e nel PDF ogni fotogramma porta il nome della sua fase (impostazione, conduzione, apice, chiusura) invece di "inizio/fine".
- **Cambio di spigolo**: tra una curva e l'altra (pausa fino a 1,5 s) sotto il video compare "Cambio di spigolo tra la curva 1 e la 2", il momento che i maestri guardano di più (vedi ricerca).
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; 49 test passati.

### Giro automatico – 16/12/2026 15:52 ora italiana (giro delle 14:52 UTC, senza ricerca: tocca al prossimo giro)
- **Criteri rispetto alla volta scorsa**: accanto al punteggio di ogni criterio compare quanto è salito (▲8, verde) o sceso (▼5, rosso) rispetto all'analisi precedente dello stesso telefono; anche nel PDF (+8 / -5 sotto il punteggio). Si mostrano solo cambi di almeno 3 punti: sotto è rumore della misura (L7 varia di ±2 tra due analisi uguali).
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; 50 test passati.

### Giro automatico – 16/12/2026 17:52 ora italiana (giro delle 16:52 UTC, con ricerca avanzata)
- **Accessibilità controllata con axe-core** (lo strumento standard, regole WCAG 2.1 AA) su home e referto, in tema chiaro, scuro e modalità Sole. Trovati e corretti: 25 testi con contrasto troppo basso (arancio dell'accento, grigi degli obiettivi, giudizi bianchi su colori chiari, piè di pagina), il grafico della traccia con elementi cliccabili dentro un'immagine, un titolo mancante per i lettori di schermo. Ora **zero problemi** in tutti e tre i temi. L'arancio del marchio resta per riempimenti e titoli grandi; per il testo piccolo si usa una versione più scura (#9e5a12).
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; 50 test passati.

### Giro automatico – 16/12/2026 19:52 ora italiana (giro delle 18:52 UTC, senza ricerca: tocca al prossimo giro)
- **Tasti rapidi nel lettore** (per Michele quando corregge dal computer): spazio play/pausa, ← → un fotogramma, Maiusc + ← → apice della curva prima o dopo, V velocità (1x, 0,5x, 0,25x), Z zoom. Promemoria sotto il video solo su computer (mouse o trackpad), non sul telefono. Non scattano mentre si scrive in un campo.
- **Tastiera**: il tasto "Scegli o registra un video" non si raggiungeva col Tab (input nascosto con display:none); ora sì, con il bordo di focus visibile. Gli altri controlli della home erano già a posto.
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; axe zero violazioni; 51 test passati.

### Giro automatico – 16/12/2026 21:52 ora italiana (giro delle 20:52 UTC, con ricerca avanzata)
- **Dove va il tempo dell'analisi** (misurato su L7 nel cloud): 256 letture del modello per ~240 fotogrammi, cioè quasi sempre una sola per fotogramma; il modello della posa prende il 99% del tempo (~350 ms a lettura nel cloud, che non ha una vera scheda grafica). Il resto (ritagli, colore del busto, impronte) è trascurabile. Quindi per accelerare non resta da togliere lavoro inutile: conta solo la velocità del modello sul telefono.
- **Tempo dell'analisi nel referto**: sotto il punteggio compare "Analisi fatta su questo dispositivo in 42 s per 14 s di video (scheda grafica)". Così Michele può dirci la velocità vera sul suo iPhone senza strumenti (backlog #21).
- Piccola ottimizzazione: la tela del ritaglio si ridimensiona solo quando cambia misura.
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; axe zero violazioni; 51 test passati.

### Giro automatico – 16/12/2026 23:52 ora italiana (giro delle 22:52 UTC, senza ricerca: tocca al prossimo giro)
- **La tua giornata** (idea dai "Day Highlights" di Carv, ricerca del 16/12): se nello stesso giorno si analizzano almeno due discese, sopra "La tua stagione" compare una scheda con il numero di discese, la migliore (con il nome del video) e quanto è cambiato il punteggio dalla prima di oggi, più una frase: "Stai entrando nella giornata", "Giornata costante" o, se scende di 3 punti o più, l'invito a una pausa se si sente la stanchezza (non la misuriamo: è solo un suggerimento).
- **Prova senza rete** ripetuta dopo le modifiche degli ultimi giri: l'app si apre e analizza IMG_3126 offline (145).
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; axe zero violazioni; 52 test passati.

### Giro automatico – 17/12/2026 01:52 ora italiana (giro delle 00:52 UTC, con ricerca avanzata)
- **Salva e riprendi lo storico**: lo storico vive solo sul telefono, quindi cambiando telefono o svuotando il browser si perdeva tutto. Ora in "I tuoi progressi" ci sono "Salva lo storico" (un file .json nei download) e "Riprendi da un file"; con lo storico vuoto compare in basso "Cambiato telefono? Riprendi il tuo storico da un file". Le analisi si uniscono senza doppioni (massimo 50). Niente account, niente server.
- **Scambio sinistra/destra del modello** (problema noto negli studi sulla posa): controllato sui nostri video, fotogramma per fotogramma. Corpo intero: 0 scambi su 314 coppie di fotogrammi; solo gambe: 1 su 314 (IMG_5305 a 12,2 s). Non serve una correzione: aggiungerebbe rischio per nessun guadagno.
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; axe zero violazioni; 53 test passati.

### Giro automatico – 17/12/2026 03:52 ora italiana (giro delle 02:52 UTC, senza ricerca: tocca al prossimo giro)
- **Peso al primo avvio** misurato: la pagina scarica 339 kB di codice (111 kB compressi), di cui la gran parte è React; modello della posa, PDF, lettura dei video e conversione si scaricano solo quando servono. Nessun guadagno facile da fare.
- **Proprietà del referto PDF**: titolo ("Referto di carving · nome video · data"), autore "Michele Parisi, maestro di sci", argomento, parole chiave e lingua italiana. Il titolo compare nell'anteprima del telefono al posto del nome del file e i lettori di schermo leggono in italiano.
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; axe zero violazioni; 53 test passati.

### Giro automatico – 17/12/2026 05:52 ora italiana (giro delle 04:52 UTC, con ricerca avanzata)
- **"Mettila nella schermata Home"**: dopo la prima analisi, in home compare una scheda che spiega come installare l'app. Su iPhone: Safari, i tre puntini accanto all'indirizzo, Condividi, Aggiungi alla schermata Home con "Apri come app web" attivo (il percorso di iOS 26). Su Android/Chrome: pulsante "Installa" che apre l'installazione del browser. Non compare se l'app è già aperta dalla schermata Home, al primo uso, né dopo "Non ora".
- Provato con iPhone 13 e Pixel 7 simulati: testi giusti, "Non ora" ricordato, installazione chiamata; axe zero violazioni.
- Risultato: L7 143, IMG_3126 145, IMG_5305 139; zero errori in console; 53 test passati.

### Giro automatico – 17/12/2026 07:52 ora italiana (giro delle 06:52 UTC, senza ricerca: tocca al prossimo giro)
- Prove di resistenza sulla catena di analisi: telefono senza lettura veloce dei fotogrammi (si passa allo spostamento del video) L7 144; decoder che si blocca a metà (ripete lo stesso fotogramma) L7 143 con ripresa automatica; analisi annullata dopo 15 s e rifatta IMG_3126 145. Nessun errore in console.
- Unica cosa emersa: dopo «Annulla» la pagina tornava indietro senza dire nulla. Ora compare la nota «Analisi annullata. Lo sciatore resta scelto…» (letta anche dai lettori di schermo), che sparisce al nuovo tocco o alla nuova analisi.
- Punteggi di riferimento invariati: L7 143, IMG_3126 145, IMG_5305 139.

### Giro automatico – 17/12/2026 09:52 ora italiana (giro delle 08:52 UTC, con ricerca avanzata)
- **Curve sovrapposte** in «Confronta due curve» (idea presa da AlpineAI, vedi ricerca): le due sagome all'apice una sopra l'altra, A piena e B tratteggiata, allineate sul bacino e portate alla stessa altezza del busto, così conta solo la postura e non la distanza dalla telecamera. Se le curve sono su lati diversi la B è ribaltata e c'è scritto. Usa solo fotogrammi misurati; se all'apice il busto non si vede bene lo dice invece di disegnare. Nuovo file src/sovrapponi.ts con 4 test (57 in tutto).
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console; accessibilità (axe) 0 problemi.

### Giro automatico – 17/12/2026 11:52 ora italiana (giro delle 10:52 UTC, senza ricerca: tocca al prossimo giro)
- **Sagome sovrapposte anche nel PDF**: nella sezione «La curva migliore e la peggiore a confronto», sotto i due fotogrammi, le due sagome all'apice (piena la migliore, tratteggiata la peggiore, ribaltata se dall'altro lato), allineate sul bacino, con la spiegazione accanto. Stessi dati dell'app (solo fotogrammi misurati); se il busto non si vede la sezione resta com'era.
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console.

### Giro automatico – 17/12/2026 13:52 ora italiana (giro delle 12:52 UTC, con ricerca avanzata)
- **Ascolta il referto in tre modi** (idea dai livelli di coaching di Carv, vedi ricerca): «Breve» (punteggio e una cosa sola per la prossima discesa, da seggiovia), «Completo» (come prima), «Curva per curva» (ogni curva col suo punteggio, il giudizio e il criterio più da correggere). La scelta resta salvata sul telefono. Solo dati già misurati. 3 nuovi test (60 in tutto).
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console; accessibilità (axe) 0 problemi.

### Giro automatico – 17/12/2026 15:52 ora italiana (giro delle 14:52 UTC, senza ricerca: tocca al prossimo giro)
- **Prova di durata** (come una giornata in pista con tante analisi senza chiudere l'app): 6 analisi di fila nella stessa pagina, alternando IMG_3126 e IMG_5305. Punteggi sempre uguali (145/139), tempi stabili (42-47 s e 64-69 s), memoria JavaScript stabile (da 11 a 13 MB), un solo contesto grafico per il modello, i vecchi video vengono liberati (indirizzi temporanei revocati), nessun errore.
- Unico segnale: circa 860 elementi dei vecchi referti restano in memoria per ogni analisi (pochi KB). L'istantanea della memoria li fa risalire agli strumenti di sviluppo usati dal banco di prova, quindi probabilmente non succede sul telefono; non tocco il codice per una cosa così piccola e incerta. Da ricontrollare se Michele vede l'app rallentare dopo molte analisi.
- Nessuna modifica all'app in questo giro.

### Giro automatico – 17/12/2026 17:52 ora italiana (giro delle 16:52 UTC, con ricerca avanzata)
- **«Guardati quando lo fai bene»** nella scheda del focus (dalla ricerca sull'autoosservazione, vedi sotto): se in almeno una curva il criterio del focus è giudicato ok, un pulsante fa ripartire quella curva in loop a metà velocità, col video in vista. Se nessuna curva è ok il pulsante non c'è (non mostro un «modello» che non lo è). Sui video di prova compare su IMG_5305 (curva 3, Posizione di base 90); su L7 e IMG_3126 il focus non è mai ok, quindi niente pulsante. 1 nuovo test (61 in tutto).
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console; accessibilità (axe) 0 problemi, chiaro e scuro.

### Giro automatico – 17/12/2026 19:52 ora italiana (giro delle 18:52 UTC, senza ricerca: tocca al prossimo giro)
- **Grafico dei progressi per periodo** (come i filtri delle classifiche di Carv del 14/12): «Ultimi 30 giorni», «Stagione» (dal 1° ottobre) e «Tutto». Se nel periodo ci sono meno di due analisi lo dice e invita a sceglierne uno più lungo. 1 nuovo test (62 in tutto).
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console; accessibilità (axe) 0 problemi.

### Giro automatico – 17/12/2026 21:52 ora italiana (giro delle 20:52 UTC, con ricerca avanzata)
- **Motore della postura aggiornato**: MediaPipe tasks-vision da 1.2.3 a **1.4.0** (uscita l'11/12/2026). Stessi punteggi su tutti i video di prova (L7 143, IMG_3126 145, IMG_5305 139) e tempi uguali o un po' migliori (37 s invece di 40-43 su IMG_3126, 56 invece di 58-67 su IMG_5305). Nessun errore in console. Copia per l'uso senza rete rinnovata (service worker «sci-v2»): la prova offline passa (145).
- Altre librerie: Mediabunny 1.66.8 è solo una correzione minore; Vite 8, Vitest 5 e TypeScript 7 sono salti di versione grossi senza vantaggi per chi usa l'app: non li tocco ora.

### Giro automatico – 17/12/2026 23:52 ora italiana (giro delle 22:52 UTC, senza ricerca: tocca al prossimo giro)
- **Prova dei «punteggi di presenza»** del nuovo motore (idea della ricerca delle 21:52): su IMG_5305 la presenza dei punti è quasi sempre altissima (mediana 0,998, minimo 0,5) mentre la visibilità che usiamo già distingue molto meglio i punti nascosti (mediana 0,90, minimo 0,01). Non aggiunge informazioni: non la uso.
- **«Guardati quando lo fai bene» si ferma dopo due passaggi** (consiglio della ricerca sull'autoosservazione: al massimo due ripetizioni, poi riflettere): il video si ferma e compare «Ora chiudi gli occhi e rivedi questa curva nella testa, poi vai a rifarla in pista» con il pulsante «Rivedila». Il normale «Ripeti curva» resta senza limite.
- **Contrasto**: l'etichetta «Sufficiente» aveva contrasto 4,47 (serve 4,5), visto con axe su IMG_5305; colore leggermente schiarito (4,83). Ora 0 problemi in chiaro e scuro.
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console.

### Giro automatico – 18/12/2026 01:52 ora italiana (giro delle 00:52 UTC, con ricerca avanzata)
- **Guida «Come filmare»**: (1) il titolo era bianco su fondo chiaro, quasi invisibile (contrasto 1,3: era pensato per la foto della pagina iniziale); ora è leggibile in chiaro e scuro, axe 0 problemi; (2) diceva «fino a 25 secondi» ma l'analisi ne legge 20: ora il numero viene dal programma stesso; (3) due regole nuove dalla ricerca: **niente rallentatore del telefono** (falserebbe il ritmo delle curve, il rallentatore c'è già nell'app) e **meglio inquadratura un po' più larga ma ferma** che stretta e mossa.
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console.

### Giro automatico – 18/12/2026 03:52 ora italiana (giro delle 02:52 UTC, senza ricerca: tocca al prossimo giro)
- **Controllo di leggibilità su tutte le schermate** (pagina iniziale vuota e con storico, sfida ricevuta, guida, referto) in tema chiaro, scuro e modalità Sole, con axe (nuovo banco di prova /tmp/e2e/sweep.cjs, fuori dal repo).
- Trovato e corretto: in **modalità Sole** le scritte piccole dei riquadri «La tua giornata» e «La tua stagione» erano nere su fondo scuro (contrasto 1,3, illeggibili). Ora bianche. Dopo la correzione: 0 problemi in tutte le 12 combinazioni e nei referti (Sole, scuro).
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console.

### Giro automatico – 18/12/2026 05:52 ora italiana (giro delle 04:52 UTC, con ricerca avanzata)
- **«Condividi» dalla galleria verso l'app (Android)**: con l'app installata sulla schermata Home, dalla galleria si può scegliere Condividi → Sci Carving e il video si apre già pronto per toccare lo sciatore. Il video resta sul telefono (passa dal service worker alla pagina, nessun caricamento), viene preso una volta sola e poi cancellato; i file che non sono video vengono ignorati. Su iPhone Safari non lo permette: resta il pulsante «Scegli o registra un video».
- Prova simulata (invio del file come farebbe Android, poi apertura dell'app): video caricato (10,6 s), copia temporanea cancellata, ricaricando non riparte, file di testo ignorato, nessun errore. Manifest letto da Chromium senza errori. Da confermare su un telefono Android vero.
- Prova senza rete: ok (145) al secondo tentativo; il primo si è fermato perché la ricerca dello sciatore al tocco ha superato i 60 s del banco di prova (backlog 20, già noto nel cloud).
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console.

### Giro automatico – 18/12/2026 07:52 ora italiana (giro delle 06:52 UTC, senza ricerca: tocca al prossimo giro)
- **Ricerca dello sciatore al tocco** (backlog 20): misurata su 5 pagine nuove con IMG_3126, sempre 3,8-4,4 s dal tocco a «Sciatore trovato»; la prova senza rete passa 3 volte su 3. Il blocco di ieri era un caso isolato col computer di prova sotto carico.
- **Prima volta più chiara**: se al tocco il programma (modello e motore, circa 25 MB) non è ancora scaricato, la scritta sul video dice «Preparo il programma, solo la prima volta…» invece di «Cerco lo sciatore…», così su una rete lenta in pista non sembra bloccata. Provato rallentando il modello di 6 s.
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console.

### Giro automatico – 18/12/2026 09:52 ora italiana (giro delle 08:52 UTC, con ricerca avanzata)
- **Trasparenza sull'intelligenza artificiale** (dalla ricerca sull'AI Act, vedi sotto): nel referto c'è la riga «Referto automatico: lo prepara il programma di intelligenza artificiale con i criteri del maestro Michele Parisi, che non ha ancora visto questo video. Per una sua correzione scrivigli su WhatsApp». Nel PDF l'intestazione dice «con i criteri di Michele Parisi» (prima «a cura di», che poteva far pensare a un referto scritto da lui) e il piè di pagina «referto automatico (intelligenza artificiale)».
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console; accessibilità 0 problemi.

### Giro automatico – 18/12/2026 11:52 ora italiana (giro delle 10:52 UTC, senza ricerca: tocca al prossimo giro)
- **«Cancella i miei dati da questo telefono»** (lista legale del 27/11, cancellazione dei dati): in fondo a «I tuoi progressi», con conferma in due passi che avvisa di salvare prima lo storico in un file. Cancella storico (punteggi e nomi dei video), nome per le sfide, preferenze (livello, Sole, ascolto, card Installa) e un eventuale video condiviso rimasto in attesa. Restano solo i file del programma, che non contengono dati personali e servono a usarlo senza rete. Verificato: dopo la cancellazione nessuna chiave rimasta, ricaricando niente progressi, axe 0 problemi. 1 nuovo test (63 in tutto).
- Controllo di cosa salva l'app: solo sul telefono (storico, nome sfida, preferenze; cache del programma). I video non vengono mai salvati dall'app.
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console.

### Giro automatico – 18/12/2026 13:52 ora italiana (giro delle 12:52 UTC, con ricerca avanzata)
- **Confronta la curva A col Livello 7** (backlog 10, idea dal confronto con i professionisti delle app concorrenti): in «Confronta due curve» un pulsante sovrappone la sagoma all'apice della tua curva A a quella del Livello 7 dallo stesso lato, allineate sul bacino e alla stessa altezza del busto. Nell'app ci sono solo i punti dello scheletro del Livello 7 (src/riferimento.ts, curve migliori in arco medio, mediana dei fotogrammi vicini all'apice), nessuna immagine del video. La didascalia dice che è un altro sciatore, in arco medio e ripreso da un'altra angolazione: confronto indicativo, solo la forma generale. 1 nuovo test (64 in tutto).
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console; accessibilità 0 problemi.

### Giro automatico – 18/12/2026 15:52 ora italiana (giro delle 14:52 UTC, senza ricerca: tocca al prossimo giro)
- **Livello 7 anche in arco corto**: il confronto «Confronta la curva A col Livello 7» ora usa la sagoma del Livello 7 nello stesso tipo di arco del tuo video. Ho analizzato la parte iniziale del video di taratura (tocco a 3 s): 7 curve in arco corto con ritmo 0,73 s, poi l'arco medio; per l'arco corto uso le curve migliori (a destra 4,67 s, a sinistra 5,40 s). La didascalia dice l'arco usato.
- Nota per la taratura: dal tocco a 3 s il Livello 7 prende 148 (15 curve, arco corto e medio insieme); il banco di prova resta col tocco a 9,04 s.
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console; accessibilità 0 problemi.

### Giro automatico – 18/12/2026 17:52 ora italiana (giro delle 16:52 UTC, con ricerca avanzata)
- **Il Livello 7 anche nel PDF**: sotto «Le due curve sovrapposte all'apice» c'è «La tua migliore e il Livello 7», con la curva migliore dell'allievo sovrapposta al Livello 7 dello stesso lato e nello stesso tipo di arco, e la stessa avvertenza dell'app (confronto indicativo, altra angolazione). Il disegno delle sagome nel PDF ora è una funzione sola per le due coppie.
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console; accessibilità 0 problemi.

### Giro automatico – 18/12/2026 19:52 ora italiana (giro delle 18:52 UTC, senza ricerca: tocca al prossimo giro)
- **Taglio automatico del video analizzato** (idea dall'«Auto Trim» di EDGIN, ricerca delle 13:52): la clip scaricata va dalla prima all'ultima curva con 0,8 s di margine, senza uscire dal tratto analizzato; senza curve resta tutto il tratto. Toglie i secondi iniziali e finali senza curve: IMG_3126 ora 9,0 s con la cartolina finale, L7 16,3 s. Funzione pura in src/taglio.ts con 3 test (67 in tutto); il banco di prova ora scarica anche il video (VIDDL).
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console; accessibilità 0 problemi.

### Giro automatico – 18/12/2026 21:52 ora italiana (giro delle 20:52 UTC, con ricerca avanzata)
- **Commento a voce del maestro sul video analizzato** (backlog 11, dalla ricerca su OnForm e CoachCam): sotto «Scarica» c'è «Con il mio commento a voce». Se è acceso, il video analizzato si crea a metà velocità e senza il suo audio, mentre il microfono registra quello che Michele dice guardandolo; la voce finisce nel file (nome con «-commento»), che resta sul telefono. Se il microfono non è permesso, l'app lo dice e non registra niente. Formato: MP4 con H.264 e AAC dove c'è (Safari, Chrome), altrimenti H.264 con Opus o WebM. Prova nel cloud con microfono finto: MP4 H.264 + Opus di 14,9 s (8 s di sciata a metà velocità + cartolina), velocità del lettore rimessa a 1 dopo.
- Da provare da Michele su iPhone: permesso del microfono in Safari e audio nel file scaricato.
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console; accessibilità 0 problemi (chiaro e scuro).

### Giro automatico – 18/12/2026 23:52 ora italiana (giro delle 22:52 UTC, senza ricerca: tocca al prossimo giro)
- **I disegni del maestro nel video analizzato** (idea dalla ricerca delle 21:52, disegni «a tempo» di OnForm): se Michele ha disegnato linee, angoli, cerchi o frecce su un fermo immagine, il video scaricato si ferma su quell'istante per 3 secondi e le mostra, poi riprende. Va bene anche col commento a voce: mentre il video è fermo, Michele può spiegare il disegno. Se il disegno è fuori dal tratto del video, non cambia niente.
- Prova nel cloud su IMG_3126 con una linea a 4 s: video da 9,0 a 12,7 s, il fermo immagine mostra la linea con il suo angolo (17°).
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console; accessibilità 0 problemi.

### Giro automatico – 19/12/2026 01:52 ora italiana (giro delle 00:52 UTC, con ricerca avanzata)
- **«La tua giornata» più utile** (dal riassunto del giorno del nuovo AI Coach di Carv, vedi ricerca): oltre a migliore e variazione del punteggio, ora dice quale criterio è salito di più e quale è sceso di più dalla prima all'ultima discesa di oggi (solo se di almeno 5 punti, sotto è rumore della misura) e «Nella prossima discesa pensa a …» con il focus dell'ultima analisi. Prova nel cloud: «salito di più Posizione di base (+14), sceso di più Spalle in bolla (−18)». 1 nuovo test (68 in tutto).
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console; accessibilità 0 problemi.

### Giro automatico – 19/12/2026 03:52 ora italiana (giro delle 02:52 UTC, senza ricerca: tocca al prossimo giro)
- **«La tua giornata» anche nel referto PDF**: se oggi ci sono almeno due analisi, prima della stagione il PDF riporta discese di oggi, la migliore, la variazione dalla prima, il criterio salito e quello sceso di più e «Nella prossima discesa pensa a …».
- Controlli d'insieme: commento a voce + disegno nello stesso video (IMG_3126, linea a 4 s): MP4 H.264 + audio, 18,6 s (sciata a metà velocità, 3 s di fermo sul disegno, cartolina); analisi senza rete dopo il primo uso: 145, come in linea (le due richieste fallite sono indirizzi temporanei «blob» di video già chiusi, non errori dell'app).
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console; accessibilità 0 problemi.

### Giro automatico – 19/12/2026 05:52 ora italiana (giro delle 04:52 UTC, con ricerca avanzata)
- **«Dove finiscono i tuoi dati»** (lista legale del 27/11, dalla ricerca qui sotto): in fondo alla pagina, una sezione che si apre con un tocco e spiega in parole semplici cosa succede a video, storico, preferenze, file scaricati, link della sfida, servizi esterni (nessuno; il sito è su GitHub Pages) e referto automatico. Dice chiaramente che non è ancora l'informativa privacy completa. Accessibilità 0 problemi in chiaro, scuro e Sole.
- Punteggi: L7 143 (141 in un passaggio in modalità Sole, dentro la variazione nota di ±2), IMG_3126 145, IMG_5305 139; nessun errore in console.

### Giro automatico – 19/12/2026 07:52 ora italiana (giro delle 06:52 UTC, senza ricerca: tocca al prossimo giro)
- **Prima pagina più leggera**: il codice del referto PDF, delle immagini/video da condividere e della conversione dei video iPhone ora si carica solo quando serve (e a pagina ferma, per restare sul telefono senza rete). JavaScript della prima pagina da 350 a 333 KB (da 115 a 109 KB compressi). `scarica` è in src/file.ts; la durata massima di conversione in analyze.ts.
- Prova senza rete estesa: dopo il primo uso, analisi (145), referto PDF e video analizzato funzionano anche offline (2 passaggi su 3; nel terzo la ricerca dello sciatore al tocco ha superato i 60 s del banco di prova sotto carico, il caso già visto il 18/12).
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console; accessibilità 0 problemi.

### Giro automatico – 19/12/2026 09:52 ora italiana (giro delle 08:52 UTC, con ricerca avanzata)
- **Richiesta di correzione con il messaggio già scritto**: il pulsante «Correzione video di Michele Parisi» nel referto apre WhatsApp con «Ciao Michele, vorrei una tua correzione video. Analisi del 19 dicembre: Carving Score 145, 4 curve, focus: Posizione di base. Ti mando il referto PDF e il video analizzato.». Solo punteggio, curve e focus; l'allievo lo vede e lo può cambiare prima di inviarlo. Aggiornata anche «Dove finiscono i tuoi dati». 2 nuovi test (70 in tutto).
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console; accessibilità 0 problemi.

### Giro automatico – 19/12/2026 11:52 ora italiana (giro delle 10:52 UTC, ultimo giro: senza ricerca)
- **Collaudo finale** di tutto quello che è stato aggiunto: 3 video del banco di prova in chiaro, scuro e Sole con accessibilità (0 problemi), referto PDF, link WhatsApp già scritto, Livello 7, «Dove finiscono i tuoi dati», giornata con storico di oggi, video con commento a voce + disegno (18,8 s, H.264 + audio), prova senza rete (analisi 145, PDF e video scaricati). 70 test passati.
- Aggiornato il punto 1 del diario (stato attuale) per chi riprende il lavoro.
- Punteggi invariati: L7 143, IMG_3126 145, IMG_5305 139; nessun errore in console.

## 4. Ricerche fatte

- 14/12 Carv 25/26: percorso di coaching per "Skills" invece che per sole metriche ([blog Carv](https://getcarv.com/blog/skills-carvs-new-coaching-pathway-2), [novità 25/26](https://getcarv.com/whats-new), [changelog](https://carv.featurebase.app/changelog)). Idea: legare ogni criterio a un esercizio e a un obiettivo della settimana.
- 14/12 Nuovi concorrenti solo-video su App Store: AlpineAI, Poser, EDGIN, SnowMotion, Ride ([AlpineAI](https://apps.apple.com/app/id6823009577), [Poser](https://apps.apple.com/app/id6808670382), [EDGIN](https://apps.apple.com/app/id6754226666)). Il mercato dell'analisi video dello sci si sta riempiendo: il vantaggio di Michele sono i suoi criteri da maestro e la correzione personale. Da approfondire nel prossimo ciclo di ricerca.
- 14/12 Pose estimation: RTMPose/RTMW gira nel browser con onnxruntime-web ([rtmlib-ts](https://www.pkgstats.com/pkg:rtmlib-ts), [RTMW](https://arxiv.org/abs/2407.08634v1)); MediaPipe resta il più semplice e leggero ([guida web](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js)). Già provati e scartati: modello pose "lite" (solo 16% più veloce), modalità VIDEO di MediaPipe.

- 14/12 17:52 ricerca avanzata:
  - AlpineAI ([sito](https://alpineai.app/), [App Store](https://apps.apple.com/in/app/alpineai/id6504831852)): segue ogni curva, modello 3D, angolo di spigolo e **punteggio di confidenza del tracciamento**, funziona offline, anche in italiano. Niente esercizi né progressi visibili dal sito → il nostro vantaggio: criteri del maestro, esercizi, correzione personale.
  - Carv "Skills" ([blog](https://getcarv.com/blog/skills-carvs-new-coaching-pathway)): scegli un obiettivo, percorso per tecnica (carving, arco corto...), **4-6 abilità chiave per tecnica** per non sovraccaricare, punteggio per abilità che sale, livello "migliore della stagione", indicazioni a voce, immagini e testo. → Da fare: percorso "Carving" con le abilità = i criteri di Michele, livello per criterio nello storico, esercizi.
  - Forum di istruttori ([BallOfSpray](https://www.ballofspray.com/forums/topic/54023-ai-ski-video-analysis/)): chiedono **valori obiettivo chiari** ("quale numero è giusto?"), criticano "spalle in bolla" come obiettivo assoluto (per alcuni limita la tecnica), propongono il confronto tra due fotogrammi e con sciatori top. → Da fare: mostrare l'obiettivo di ogni criterio; confronto con il Livello 7.
  - Ricerca sulla posa nello sci: dataset Ski 2DPose dell'EPFL ([link](https://www.epfl.ch/labs/cvlab/data/ski-2dpose-dataset)) e studi sui punti chiave in pose estreme e cadute ([arXiv](https://arxiv.org/pdf/2112.12193)): i modelli generici sbagliano di più nelle pose molto inclinate → conferma il filtro "plausibile" e l'indicatore di affidabilità.

- 14/12 21:52 ricerca avanzata (strumenti per allenatori):
  - OnForm ([App Store](https://apps.apple.com/us/app/id1490334045)): disegni che compaiono in un momento preciso del video, confronto affiancato o sovrapposto, **commento vocale del coach** con trascrizione, condivisione privata con gli atleti, scheletro, rallentatore fine. → Da fare: disegno sul fermo immagine, confronto affiancato.
  - Poser ([App Store](https://apps.apple.com/app/id6808670382)): gratis, replay centrato sullo sciatore e stabilizzato, **loop delle curve**, confronto tra curve, clip con punteggi da condividere, taglio della clip. → Fatto il loop; noi abbiamo già lo zoom sullo sciatore.
  - Givego con i maestri PSIA ([SIA](https://www.snowsports.org/?p=24262)): l'allievo sceglie il maestro, carica il video e dice su cosa vuole lavorare, il maestro risponde con analisi fotogramma per fotogramma, voce e disegni; pagamento a lezione o abbonamento. → È lo stesso modello della correzione a pagamento di Michele: il nostro vantaggio è l'analisi automatica subito più la sua correzione.
  - MediaPipe Pose Landmarker: nessun modello nuovo trovato rispetto a quello in uso ([guida](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker?tab=Web)).

- 15/12 01:52 ricerca avanzata (confronto tra curve, posa 3D nel browser):
  - Carv sulla simmetria delle curve ([blog](https://getcarv.com/blog/turn-symmetry)): quasi tutti hanno un lato più debole; gli utenti chiedono di **sovrapporre la curva a destra e a sinistra** e di confrontarle con quelle tipiche ([richieste Carv](https://carv.featurebase.app/)). → Fatto il confronto affiancato tra due curve; prossimo passo: confronto con la curva del Livello 7 (solo se Michele autorizza l'uso del video).
  - Poser, SkiCoach e Turn Lab offrono già il confronto tra curve: è diventato uno standard, non un extra.
  - Posa 3D nel browser: nuovi lavori 2025-2026 ([arXiv 2512.06783](https://arxiv.org/abs/2512.06783), [arXiv 2603.24733](https://arxiv.org/abs/2603.24733), [arXiv 2507.16850](https://arxiv.org/abs/2507.16850)) e RTMW3D; nessuno ancora pronto e più leggero di MediaPipe (BlazePose GHUM) per il telefono. Resta valida la scelta attuale; da rivalutare per "Spalle alle punte", che è la misura più sensibile all'angolo di ripresa.

- 15/12 05:52 ricerca avanzata (nuove app, Carv):
  - **Ski Lab** ([sito](https://www.ski-lab.club/)) dei fratelli Ortega, allenatori di Coppa del Mondo: club online per adulti da dicembre 2026, max 100 posti. Correzione video settimanale fotogramma per fotogramma, algoritmo che misura gli angoli ("Technical IQ"), chiamata 1:1 al mese, **WhatsApp diretto con l'allenatore**, 70+ esercizi, report di fine stagione; corsi 47-97 €, pass stagionale 627 €. → È il modello di business più vicino a quello di Michele: conferma che correzione personale + misura automatica + esercizi si vendono. Idee: report di fine stagione, libreria di esercizi (servono i testi di Michele).
  - **Skiing AI** ([sito](https://www.skiingai.app/)): punteggio su 100 da un video e **un solo consiglio** per la discesa dopo. **Nivo AI** ([App Store](https://apps.apple.com/us/app/nivo-ai/id6756864896)): analisi video a pacchetti (3 analisi 5,99 $) o abbonamento 89,99 $/anno, lettura ad alta voce del referto. **EDGIN** e **SkiCoach AI** ([App Store](https://apps.apple.com/us/app/skicoach-ai-ski-tracker/id6760098194)) in crescita.
  - **Carv** ([changelog](https://carv.featurebase.app/changelog)): nel 2026 il cassetto del coaching mostra **un solo "Focus skill"** in ogni modalità; "Day Highlights" con il miglior Ski:IQ per tecnica; riepilogo di stagione. → Fatto il focus unico. Da fare: riepilogo di stagione dallo storico.

- 15/12 09:52 ricerca avanzata (precisione della posa):
  - Studio sulla posa 3D da una sola telecamera ([The SAI 2026](https://thesai.org/Downloads/Volume17No10/Paper_65-Accuracy_and_Reliability_of_Monocular_3D_Pose.pdf)): il 3D di BlazePose (MediaPipe) da solo sbaglia in media 12 cm per articolazione, contro 3 cm con un modello temporale addestrato; l'errore fotogramma per fotogramma cresce del 234% con poco rumore 2D, mentre l'errore medio quasi non cambia → **mai giudicare su un solo fotogramma**, usare mediane/filtri nel tempo. Applicato all'apice.
  - Studio storico sullo sci ([ResearchGate](https://www.researchgate.net/publication/336307190_Are_Existing_Monocular_Computer_Vision-Based_3D_Motion_Capture_Approaches_Ready_for_Deployment_A_Methodological_Study_on_the_Example_of_Alpine_Skiing)) e rassegna 2026 sui sistemi da smartphone ([PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC13807752)): il 3D da una telecamera non è ancora affidabile per misure fini → conferma di mostrare "stima" su Spalle alle punte e bacino.
  - Filtro One Euro per togliere il tremolio dello scheletro ([mediapipe-pose-smooth](https://www.npmjs.com/package/mediapipe-pose-smooth), [discussione MediaPipe](https://groups.google.com/g/mediapipe/c/3Xkewnq4_gU)): utile per lo scheletro disegnato nel video; da provare in un prossimo giro (solo grafica, non i voti).

- 15/12 13:52 ricerca avanzata (leggibilità in pista):
  - Studio Graphics Interface 2026 ([PDF](https://cs.uwaterloo.ca/~dvogel/gi2026/papers/1075b.pdf)): con lo sfondo intorno molto luminoso la differenza minima percepibile tra colori chiari sale di circa il 60%, e la neve al sole è 10 volte più luminosa del caso testato. Raccomanda: niente grigio chiaro su bianco o colori pastello, accenti più scuri, contrasto alto e segnali non solo di colore (testo, bordi). Il 4,5:1 delle WCAG ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)) non basta all'aperto. → Fatta la modalità Sole; i giudizi hanno già testo oltre al colore.
  - App per l'aperto ([Adobe](https://blog.adobe.com/en/publish/2017/06/09/designing-for-the-great-outdoors-solving-the-ux-challenges-of-outdoor-app-use), [kitesurf UX](https://maxfi.beehiiv.com/p/uxui-best-practices-for-kitesurfing-apps)): pochi elementi durante l'attività, pulsanti grandi, guida a voce per non guardare lo schermo. → Idea per il backlog: referto letto ad alta voce (sintesi vocale del telefono, gratis, offline), come Nivo AI.

- 15/12 17:52 ricerca avanzata (sfide tra amici):
  - Carv ([con gli amici](https://getcarv.com/lp/carv-with-friends), [community](https://carv.featurebase.app/help/articles/6041600-carv-community)): 4 sfide tra amici su metriche dei sensori (angolo di spigolo, simmetria, ritmo "metronomo", più curve in 30 s), classifica amici e mondiale con filtri per età, sesso e località; una discesa conta da 8 curve; punteggi anonimi di default. Serve account e abbonamento.
  - Studi e casi sull'engagement ([Decathlon Connect](https://uxplanet.org/elevating-user-engagement-a-case-study-on-introducing-the-connect-feature-in-decathlon-app-d92f9d68ca22), [sfide nelle app sportive](https://moldstud.com/articles/p-enhancing-user-engagement-with-in-app-social-challenges-and-competitions-in-sports-apps)): le sfide tra amici e la condivisione sono tra le leve più forti per far tornare gli utenti. → Fatta la sfida con link (senza server). Prossimi passi possibili, solo se Michele vuole: sfide a tema su un criterio (es. "Spalle in bolla della settimana"), classifiche vere con un database (richiede account: da chiedere).

- 15/12 21:52 ricerca avanzata (fasi della curva, spigolo):
  - "Edging velocity" ([SciTePress 2025](https://www.scitepress.org/publishedPapers/2025/136651/pdf/index.html)): velocità con cui lo sci va sullo spigolo a inizio curva, misurata con sensori negli scarponi su un solo sciatore esperto: 41 °/s in curva condotta derapata, 69 °/s carving moderato, 82 °/s carving da gara; spigolo massimo 35°/54°/62°. Ipotesi: spigolo precoce = curva più efficace. Dal video con la posa non è abbastanza stabile (provato, vedi sopra); il nostro "Tempismo di curva" (quando lo spigolo è pieno) resta la misura giusta.
  - Divisione automatica in curve dai sensori del telefono sul polpaccio ([IJCAI 2026](https://www.ijcai.org/proceedings/2026/0828.pdf)): 90% di accuratezza, errori soprattutto nei passaggi tra curve e coi principianti. Conferma che il cambio curva è il punto più delicato anche per noi (soglie di inclinazione e GAP_S).
  - Carv senza sensori: pagine di supporto sul telefono ([compatibilità](https://getcarv.com/blog/phone-compatibility-with-carv)) senza dettagli tecnici sull'accuratezza; nessuna analisi video del corpo trovata → il nostro vantaggio sul corpo e sui criteri del maestro resta.

- 16/12 01:52 ricerca avanzata (persone piccole nell'immagine):
  - Super-risoluzione e posa ([SciTePress 2022](https://www.scitepress.org/PublishedPapers/2022/108637/108637.pdf)): ingrandire l'immagine aiuta molto le persone piccole (fino a +160% di precisione per le più piccole) ma peggiora quelle già grandi; conviene solo sotto ~3500 pixel di area. Il nostro ritaglio ingrandito a 384 px fa già questo in modo semplice; una super-risoluzione vera sarebbe troppo pesante per il telefono.
  - Modelli per persone medio-piccole ([HRPVT](https://arxiv.org/html/2410.22079v1)) e localizzazione di atleti lontani ([arXiv 2609.02705](https://arxiv.org/pdf/2609.02705)): migliori sui dataset, ma non disponibili per il browser.
  - MediaPipe Pose Landmarker ([guida web](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker/web_js)): nessuna versione nuova rispetto alla 1.2.3 in uso.
  - → Conclusione: niente cambio di modello; meglio dire chiaramente quando lo sciatore è piccolo (fatto).

- 16/12 05:52 – Strumenti di disegno dei coach e app video dello sci:
  - **CoachNow** ([telestration](https://help.coachnow.io/en/articles/6705448-telestration)): freccia, linea, angolo, mano libera, freccia curva, cerchio, rettangolo, cronometro, testo; 6 colori; annulla; istantanea o voce sopra i disegni. Da qui le nostre frecce e "Togli l'ultimo"; il commento vocale resta nel backlog (#11).
  - **EDGIN** ([confronto app, 7/12/2026](https://aitoolsbakery.com/blog/best-ai-ski-coach-apps/)): solo video, 129,99 $/anno o 15,99 $/mese, con maestro 90,99 $; nuova "Motion Photo" = fasi di una curva in un'unica immagine, e confronto di discese affiancate. Idea #23 nel backlog.
  - **Skihelper**: video analizzato con Gemini, confronto con un video di riferimento e disegni sovrapposti (solo Premium). **Nivo AI** ([App Store](https://apps.apple.com/me/app/ski-tracker-coach-nivo-ai/id6756864896)): ora anche Apple Watch, mappe delle discese e community. **Carv**: rileva il terreno (polvere, battuto, gobbe). **Zipperline** ([sito](https://www.zipperline.com/)): analisi video con confronto coi professionisti.
  - Conclusione: il confronto con un riferimento e l'immagine a sequenza sono ormai comuni; il nostro vantaggio restano i criteri di Michele, il maestro dentro l'app e tutto gratis sul telefono senza inviare il video a server.

- 16/12 09:52 – Modelli di posa e Carv:
  - **Modelli di posa** ([confronto Forasoft 2026](https://www.forasoft.com/learn/ai-for-video-engineering/articles-ai/openpose-mediapipe-rtmpose-pose-tracking), [MediaPipe Pose Landmarker web](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js)): RTMPose-m 75,8 AP COCO, ~26 ms su telefono, ma nel browser solo via ONNX Runtime Web (più attrito); MediaPipe resta l'unico con supporto ufficiale nel browser. Per lo sport ad alta precisione si usa ViTPose su server con GPU (costi). Decisione: restiamo su MediaPipe, tutto sul telefono e gratis; RTMPose resta nel backlog (#18) solo per gli sciatori lontani.
  - **Carv** ([changelog](https://carv.featurebase.app/changelog)): ultime novità pubblicate fino a maggio 2026: riepilogo di stagione, "Day Highlights" al posto della timeline delle discese, badge di stagione, integrazione Strava, modalità audio (Track, Learn, Train). Noi abbiamo già riepilogo di stagione, focus e referto letto; idea per il futuro: "momenti migliori della giornata" se l'allievo carica più video lo stesso giorno.

- 16/12 13:52 – Fasi della curva secondo allenatori e Carv:
  - **Ski Racing** ([transizione](https://skiracing.com/turn-connection-transition-the-critical-moment-between-turns/)): il cambio tra due curve dura circa una lunghezza di sci; sci piatti, baricentro tra i due sci e sopra gli scarponi; gli allenatori guardano dove si toglie lo spigolo e come si rientra; "la fine di una curva è l'inizio della nuova". Da qui il messaggio "Cambio di spigolo" sotto il video.
  - **Carv** ([guida alle curve](https://getcarv.com/blog/ski-turns-an-expert-guide-to-ski-turn-types-and-techniques)): tre fasi, verso la linea di massima pendenza (si imposta la curva), fuori dalla linea di massima pendenza (pressione e spigolo contano di più), transizione. Nessuna metrica per fase dichiarata.
  - Possibile passo futuro (serve Michele): un giudizio per fase, per esempio spalle in bolla in conduzione e bacino centrale nel cambio. Non lo faccio senza i suoi criteri.

- 16/12 17:52 – Accessibilità (European Accessibility Act, in vigore dal 28/6/2025):
  - ([guida iubenda](https://www.iubenda.com/en/help/179096-eaa-compliance), [Deque, 20 domande](https://www.deque.com/blog/european-accessibility-act-eaa-top-20-key-questions-answered/)): vale per servizi digitali ai consumatori nell'UE (e-commerce, app). Esenti le microimprese (meno di 10 dipendenti e meno di 2 milioni di fatturato), ma è consigliato rispettarla comunque; serve una dichiarazione di accessibilità. Lo standard tecnico di riferimento è EN 301 549, che rimanda a WCAG 2.1 AA (contrasto 4,5:1, tastiera, testi alternativi).
  - Per Michele oggi: probabilmente esente come microimpresa, ma la lista legale del 27/11 chiede già contrasto, tastiera e testi alternativi. Prima del lancio a pagamento: scrivere la dichiarazione di accessibilità.

- 16/12 21:52 – Velocità su iPhone:
  - **Safari 26** (iOS 26, autunno 2025) ha WebGPU attivo di default ([WebKit, Safari 26](https://webkit.org/blog/16993/news-from-wwdc25-web-technology-coming-this-fall-in-safari-26-beta/)). Però MediaPipe usa ancora WebGL2 per la "scheda grafica", non WebGPU, e accetta solo CPU o GPU ([Forasoft, MediaPipe nel browser](https://www.forasoft.com/learn/ai-for-video-engineering/articles-ai/mediapipe-selfie-segmentation-webgpu-background-blur)). Su un portatile M2 il percorso CPU (WASM SIMD) fa ~5-10 ms a fotogramma per un modello piccolo.
  - Idee per dopo, solo se l'iPhone di Michele risulta lento: far girare il modello in un Worker con OffscreenCanvas (l'interfaccia resta fluida); confrontare scheda grafica e processore sul suo telefono. Segnalata anche una perdita di memoria WebGL nelle sessioni lunghe (Chrome): per ora le nostre analisi durano 1-2 minuti, non serve.

- 17/12 01:52 – Stima della posa negli sport invernali:
  - Studi recenti ([confronto dei modelli monoculari, IEEE TPAMI 2026](https://doi.org/10.1109/tpami.2026.3672463), [Nordic Skiing Dataset, WACV 2026](https://openaccess.thecvf.com/WACV2026_workshops/CV4WS), [Ski 2DPose Dataset, EPFL](https://www.epfl.ch/labs/cvlab/data/ski-2dpose-dataset), [due viste meglio di una, CVPR 2025](https://openaccess.thecvf.com/content/CVPR2025W/CVSPORTS/papers/Ingwersen_Two_Views_Are_Better_than_One_Monocular_3D_Pose_Estimation_CVPRW_2025_paper.pdf)): l'angolo della telecamera pesa molto sull'accuratezza degli angoli articolari, e gli sport sulla neve hanno dataset propri perché i modelli generici sbagliano su sci e bastoncini. Conferma la nostra scelta: ripresa da davanti standard, affidabilità mostrata, e giudizi "approssimativi" dove la misura è incerta.
  - Errori tipici da controllare: scambio sinistra/destra (da noi raro, vedi giro), punti persi con le occlusioni (già gestiti: si mostrano solo i fotogrammi misurati).

- 17/12 05:52 – Installare le app web (iOS 26):
  - Da iOS 26 qualsiasi sito aggiunto alla schermata Home si apre come app web per impostazione predefinita; c'è l'interruttore "Apri come app web" ([heise](https://heise.de/-10749652), [MacRumors, come fare](https://www.macrumors.com/how-to/save-safari-bookmark-web-app-iphone-home-screen/)). Percorso: tre puntini accanto all'indirizzo, Condividi, Aggiungi alla schermata Home. Il manifest serve per l'icona (noi abbiamo le icone MP). Il service worker non è obbligatorio ma da noi permette l'uso senza rete.
  - Safari non ha un pulsante di installazione programmabile: si può solo spiegare il percorso. Chrome su Android sì (evento beforeinstallprompt).

- 17/12 09:52 – Nuove app di analisi video dello sci (stagione 2026-27):
  - **AlpineAI** ([App Store](https://apps.apple.com/app/id6823009577)): sciatore centrato, confronto di due clip affiancate o **sovrapposte** con colori delle differenze, modello 2D/3D del corpo, disegni e **commento vocale**; da 4,99 $/mese o 29,99 $ a stagione. Avvisa che le stime dipendono dal video. → Fatta la sovrapposizione delle due curve; il commento vocale di Michele resta in backlog (n. 11).
  - **Poser: Digital Ski Coach** ([App Store](https://apps.apple.com/app/id6808670382)): gratuita, replay stabilizzato centrato sullo sciatore, confronto tra curve, consigli per la prossima discesa. Molto simile a quello che abbiamo già (zoom, confronto, focus).
  - **Snow Eye** ([Unofficial Networks, 3/12/2026](https://unofficialnetworks.com/2026/12/03/ai-ski-cameras-snow-eye-10-resorts/)), sostenuta da Bode Miller: telecamere 6K fisse in 10 comprensori (tra cui KitzSki e Saalbach), lo sciatore passa lo skipass e riceve il video montato sul telefono, con velocità, g e classifiche, ma nessuna analisi della tecnica. → Opportunità: quei video ripresi dal basso possono finire nella nostra app; da verificare con un video vero se lo sciatore è abbastanza grande.
  - Conclusione: il confronto e il disegno sono ormai normali nelle app; il nostro punto forte resta il giudizio sui criteri di Michele, curva per curva, in italiano.

- 17/12 13:52 – Carv e app di sci, aggiornamenti di dicembre:
  - **Carv** ([Google Play, aggiornata il 14/12/2026](https://play.google.com/store/apps/details?id=com.motionmetrics.carv&hl=en_US)): classifiche tra amici anche per i salti, con filtri di sempre, ultimo giorno e ultimo mese; coaching a voce a livelli (niente audio, consigli in seggiovia, commento a ogni curva); un'area di focus scelta da obiettivi e livello. → Fatto l'ascolto a tre livelli; il focus unico c'è già dal 15/12.
  - **Ride: Ski & Snowboard Coach** ([App Store](https://apps.apple.com/us/app/-/id6758517737)): analisi sul telefono con Apple Vision, riconosce errori con un nome (sci ad A, peso indietro, poca flessione, braccia) e propone esercizi con difficoltà e prerequisiti; 1 analisi gratis, poi abbonamento (59,99 $/anno). → Gli esercizi restano in attesa dei testi di Michele (backlog 7); gli errori «con un nome» li aggiungo solo se Michele li vuole e se si misurano bene da davanti.
  - **Turn Lab** ([App Store](https://apps.apple.com/app/turn-lab/id6757370728)): 20 abilità su 4 livelli con spunti mentali, video e liste di controllo; sblocco a 9,99 $ una volta sola. Niente analisi video: è un percorso didattico.
  - Conclusione: il mercato va verso analisi sul telefono + esercizi guidati. Il nostro vantaggio resta il maestro vero dentro l'app (criteri e correzioni di Michele).

- 17/12 17:52 – Come si impara meglio con i feedback (apprendimento motorio):
  - **Feedback con attenzione esterna** ([Wulf, Chiviacowsky e Cardozo, Frontiers in Psychology 2010](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2010.00190/pdf)): sulla rimessa laterale nel calcio, i feedback sull'effetto del movimento (esterni) dati dopo ogni prova hanno fatto imparare meglio la forma del gesto rispetto a quelli sul corpo (interni); con i feedback interni la frequenza non contava. Effetti modesti, da confermare. → Domanda per Michele: alcuni consigli potrebbero dire l'effetto sugli sci (es. «spingi lo sci esterno nella neve») invece della parte del corpo. Non cambio i suoi testi senza di lui.
  - **Autoosservazione col video** ([Tannoubi e altri, Frontiers in Psychology 2026](https://public-pages-files-2025.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2026.1775088/xml), opinione, non studio): conta come si mostra il video, non quanto se ne guarda: spezzoni brevi (10-20 s), un solo punto su cui guardare, una domanda di riflessione, al massimo due ripetizioni. → Fatto «Guardati quando lo fai bene» (una curva, un punto); conferma che il focus unico e la curva in loop vanno nella direzione giusta.
  - **Video in pista nello sci** ([Bacharach, Med Sci Sports Exerc 2012](https://bvbvf1.bib-bvb.de/vufind/PrimoRecord/cdi_proquest_miscellaneous_1717492624)): 30 giovani agonisti in una settimana di camp col video subito dopo le prove; chi riteneva utile il video era anche giudicato più migliorato dagli allenatori (solo correlazione).

- 17/12 21:52 – Novità del motore della postura:
  - **MediaPipe tasks-vision** ([npm](https://www.npmjs.com/package/@mediapipe/tasks-vision)): 1.3.0 il 3/12 e 1.4.0 l'11/12/2026 (date di pubblicazione da npm). Le note ufficiali delle versioni precedenti ([GitHub, releases](https://github.com/google-ai-edge/mediapipe/releases)) riportano: punteggi di presenza per ogni punto sul web (1.1.0), correzione di perdite di memoria della scheda grafica (1.2.0), correzioni per WebGPU. Per la 1.4.0 non ho trovato note leggibili da qui; l'ho quindi provata direttamente: stessi risultati, un po' più veloce.
  - Il modello «full» della postura resta lo stesso; la guida ufficiale ([Pose Landmarker web](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js)) non indica modelli nuovi.
  - Idea per dopo: i «punteggi di presenza» per punto potrebbero affinare l'affidabilità (oggi usiamo la visibilità). Da provare solo se migliora i casi difficili, senza cambiare i punteggi buoni.

- 18/12 01:52 – Come filmare per l'analisi video:
  - **Poser** ([guida alle riprese](https://poser.pro/blog/how-to-film-yourself-skiing-for-video-analysis)): da davanti come priorità, a 5-10 m nel passaggio più vicino; HD o Full HD bastano (meglio zoomare che il 4K); 60 fps se possibile, 30 vanno bene; **caricare a velocità normale, non al rallentatore**; 6-8 curve di fila; meglio largo e fermo che stretto e mosso; evitare il controluce. Dicono anche che i vestiti scuri possono confondere i contorni: la nostra guida dice il contrario (tuta scura sulla neve) → domanda per Michele se cambiarla.
  - **SkiTalk** ([discussione sulle riprese](https://www.skitalk.com/threads/tips-for-getting-good-video-for-ma.7618/)): almeno 720p, 60 fps o più, panoramica lenta e in una sola direzione, zoom non eccessivo, almeno 2 curve complete (meglio 3-4); c'è chi preferisce il telefono in verticale per i primi piani.
  - Applicato: rallentatore e mano ferma nella guida. Lo zoom durante la ripresa lo lasciamo vietato (cambia la scala a metà curva).

- 18/12 05:52 – Ricevere un video condiviso dalla galleria (Web Share Target):
  - **Supporto** ([progressivewebapps.com, dati di settembre 2026](https://progressivewebapps.com/capabilities/share-target/), [openpwa.net](https://openpwa.net/reference/manifest/share-target/)): Chrome Android dalla 76 e Samsung Internet dalla 12 ricevono file, ma solo se l'app è installata; Safari su iPhone/iPad e Firefox no. Serve POST multipart, il service worker legge il file e rimanda alla pagina con un 303; un valore «accept» sbagliato fa ignorare tutto.
  - → Fatto per Android. Per iPhone l'unica strada resta il pulsante dell'app (o una futura app nativa).

- 18/12 09:52 – Regole europee sull'IA e privacy (non è consulenza legale):
  - **AI Act, articolo 50** ([regulation-ai.eu](https://www.regulation-ai.eu/en/transparency-obligations/), [Trainera, app fitness, 28/10/2026](https://trainera.fit/blogs/eu-ai-act-fitness-apps-article-50)): dal 2 agosto 2026 chi usa sistemi che parlano con le persone deve dire che sono IA; chi genera contenuti deve marcarli; chi fa riconoscimento delle emozioni o «categorizzazione biometrica» deve informare le persone. Un'analisi della postura che dà solo un giudizio tecnico non sembra rientrare nella categorizzazione biometrica (non classifica le persone, non riconosce emozioni), ma Trainera consiglia di verificare le definizioni. Il «Digital Omnibus» ha spostato le regole per l'alto rischio al 2 dicembre 2027.
  - → Fatto: dire chiaramente che il referto è automatico. Da fare prima del lancio pubblico (lista legale del 27/11): informativa privacy che spieghi che i video restano sul telefono, consenso dei genitori per i minori di 14 anni, e una verifica con un consulente su AI Act e GDPR.

- 18/12 13:52 – Nuove app di analisi video dello sci e motore grafico su iPhone:
  - **EDGIN: AI Ski Coach** ([App Store](https://apps.apple.com/us/app/edgin-ai-ski-coach/id6754226666), versione 1.27): confronto di due video affiancati al rallentatore, progressi nel tempo, «traiettoria del centro di massa» nelle foto in sequenza, taglio automatico del video, esportazione delle analisi per gli allenatori; abbonamento (99,99 $/anno, istruttore 69,99 $). → La traiettoria del bacino l'ho valutata e scartata: con il telefono che segue lo sciatore, la linea nell'immagine mescola il movimento del corpo con quello della telecamera, quindi non è una misura affidabile.
  - **Nivo AI** ([App Store](https://apps.apple.com/us/app/nivo-ai/id6756864896), versione 2.0.10): analisi dei video caricati con un «riassunto delle abilità», ascolto del coaching a voce, comunità (seguire, pubblicare, commenti), Apple Watch; pacchetti da 3 analisi a 5,99 $ o abbonamento. Non dice cosa misura. → L'ascolto a voce c'è già; la comunità no (servirebbe un login, da chiedere a Michele).
  - **Skiing AI** ([sito](https://www.skiingai.app/)): voto su 100 da un video e un solo consiglio per la discesa dopo; ancora «in arrivo» su iPhone. → Conferma il nostro focus unico.
  - **WebGPU** ([web.dev, 25/11/2025](https://web.dev/blog/webgpu-supported-major-browsers?hl=en)): ora in Chrome/Edge 144, Firefox 141 e Safari 26 (anche su iPhone con iOS 26). MediaPipe sul web usa ancora WebGL per la scheda grafica, che funziona già; niente da cambiare finché MediaPipe non offre WebGPU.
  - → Fatto: il confronto con il Livello 7, che nessuna di queste app ha con i criteri di un maestro vero.

- 18/12 17:52 – Motori della postura per sciatori lontani (backlog 18):
  - **Confronto di 16 motori su video con motion capture** ([IEEE TPAMI 2026, vol. 48 n. 7](https://pub.dzne.de/record/288270)): angoli delle articolazioni misurati contro un sistema di riferimento, 9 persone, 8 esercizi, 2 angolazioni. Il migliore è MeTRAbs (3D); tra i 2D i migliori sono AlphaPose, rtmlib (RTMPose) e YOLOv7. Il riassunto non dà il risultato di MediaPipe.
  - **RTMPose contro MediaPipe** ([Fora Soft, maggio 2026, aggiornato a novembre](https://www.forasoft.com/learn/ai-for-video-engineering/articles-ai/openpose-mediapipe-rtmpose-pose-tracking)): RTMPose-m 75,8 AP su COCO, circa 26 ms per persona su un telefono Snapdragon 865; MediaPipe non pubblica un AP confrontabile. Nel browser MediaPipe ha il supporto ufficiale; RTMPose va con ONNX Runtime Web, con strumenti meno maturi. Nessun dato sugli sciatori piccoli o lontani.
  - **rtmlib-ts** ([jsDelivr](https://www.jsdelivr.com/package/npm/rtmlib-ts)): versione 0.1.0, ancora acerba.
  - **Nordic Skiing Dataset** ([WACV 2026, workshop sugli sport invernali](https://openaccess.thecvf.com/content/WACV2026W/CV4WS/papers/Lundin_Nordic_Skiing_Dataset_NSD_A_Pose_Estimation_Dataset_for_Performance_WACVW_2026_paper.pdf)): un dataset di postura per lo sci nordico; non sono riuscito a leggere il testo da qui.
  - → Per ora resta MediaPipe: è l'unico con supporto ufficiale nel browser e i nostri punteggi sono stabili. RTMPose è il candidato per una futura app nativa o per un secondo motore sui video con sciatori piccoli, da provare solo se migliora quei casi senza cambiare i punteggi buoni.

- 18/12 21:52 – Correzioni video con la voce dell'allenatore:
  - **OnForm** ([App Store](https://apps.apple.com/us/app/id1490334045), versione 5.0.0): commento vocale registrato sopra il video, «Instructor Cam» col volto dell'allenatore, trascrizione del parlato (4.7.1) e riassunto con l'IA; disegni che compaiono in momenti precisi, confronto affiancato o sovrapposto, chat con gli atleti. Abbonamenti per allenatori da 19,99 a 59,99 $/mese.
  - **CoachCam** ([App Store](https://apps.apple.com/us/app/id6764468152), versione 1.08): commento vocale con registrazione dello schermo durante la riproduzione, disegni (penna, cerchio, angolo), confronto affiancato; 4,99 $ una volta sola.
  - **Registrazione nel browser** ([MDN, MediaStream Recording](https://developer.mozilla.org/en-US/docs/Web/API/MediaStream_Recording_API), [WebKit, MediaRecorder](https://webkit.org/blog/11353/mediarecorder-api/)): si può aggiungere la traccia del microfono allo stream del canvas e registrare video e voce insieme; Safari registra in MP4. C'è un bug aperto su iOS 26.6 per la rotazione dei video della fotocamera frontale ([WebKit 323550](https://bugs.webkit.org/show_bug.cgi?id=323550)), che non ci tocca perché registriamo il canvas.
  - → Fatto il commento a voce. Possibile in futuro, se Michele lo usa: trascrizione del commento (sul telefono). I disegni nel video sono fatti (23:52).

- 19/12 01:52 – Carv a inizio stagione e trascrizione della voce:
  - **Carv 26/27** ([Blister, 27/11/2026](https://blisterreview.com/industry-news/blister-x-carv-how-our-review-process-continues-to-evolve)): AI Coach da inizio dicembre, che impara dalla sciata, risponde alle domande e fa un **riassunto del giorno** (come è cambiata la sciata e su cosa lavorare dopo); analisi più fine di curve corte e sciata parallela; 249 $/anno coi sensori negli USA. Dalle note dell'app ([App Store](https://apps.apple.com/us/app/carv-digital-ski-coach/id1238683093)): mappa della giornata col punteggio migliore, modalità indoor, sci col solo telefono, rivedere la giornata. → Fatto il riassunto della giornata con salito/sceso e prossimo focus.
  - **Trascrizione del commento a voce** ([MDN, processLocally](https://developer.mozilla.org/docs/Web/API/SpeechRecognition/processLocally), [W3C TAG, Web Speech sul dispositivo](https://tag-github-bot.w3.org/gh/w3ctag/design-reviews/1038)): la Web Speech API ha ora un'opzione per riconoscere la voce solo sul dispositivo; senza, il browser può mandare l'audio a un server. Il supporto non è uniforme e su iPhone non è garantito. → Non la faccio ora: la regola è che niente esca dal telefono, e un testo sbagliato nel referto sarebbe peggio di nessun testo.

- 19/12 05:52 – Trasparenza sui dati (non è consulenza legale):
  - **Garante privacy, provvedimento del 23/09/2026** ([doc. web 10303009](https://www.garanteprivacy.it/garante/doc.jsp?ID=10303009)): multa di 1.000 € a una piattaforma che usava un'informativa privacy presa da un modello generico in inglese, senza finalità, basi giuridiche, destinatari e tempi di conservazione. → L'informativa vera di Michele va scritta su misura (titolare, finalità, conservazione, minori), non copiata da un modello.
  - **localStorage e consenso** ([Kukie, aggiornato a ottobre 2026](https://kukie.io/blog/local-storage-session-storage-cookies-law), che cita le Linee guida EDPB 2/2023 sull'art. 5(3) della direttiva ePrivacy): salvare dati sul telefono richiede consenso salvo che sia strettamente necessario al servizio chiesto dall'utente; le preferenze salvate a lungo sono un caso dubbio. → Lo storico è la funzione che l'allievo usa; per le preferenze (livello, Sole, ascolto) chiedere al consulente se serve un consenso. Non usiamo né tracciamento né statistiche.
  - → Fatta la spiegazione semplice nell'app; l'informativa completa resta nella lista per il lancio.

- 19/12 09:52 – Quanto costano le correzioni video dei maestri (per il futuro livello a pagamento, niente pagamenti nell'app per ora):
  - **Maestro su Fiverr** ([Scott Bowie](https://fiverr.com/scott_bowie/improve-your-skiing-with-video-feedback)): analisi da video o foto con piano di miglioramento ed esercizi (anche in PDF), consegna in 2 giorni; 25 $ in vetrina, 50 $ negli ordini recensiti; 5,0 su 11 recensioni.
  - **Maestro CSIA livello 4** ([Altus Mountain Guides, prova pilota](https://altusmountainguides.rezdy.com/426470/ski-video-feedback-pilot?lang=en)): 20 dollari canadesi per un video fino a 5 minuti (posizione ripresa di lato + sciata da davanti e di lato), caricamento dal link della prenotazione.
  - **Analisi con l'IA nello sci di fondo** ([FF Skis, aggiornata il 14/12/2026](https://ffskis.com/?p=8841)): controllo rapido gratis (voto, un punto forte, un difetto), analisi completa 24 € (punteggio, 6 voti, 12 fotogrammi annotati, esercizi), 5 analisi 89 €; dicono che un allenatore dovrebbe rivedere il referto prima di darlo all'atleta. Richiede l'accesso con Google e il caricamento del video su un server.
  - **Strumenti per allenatori** ([confronto VisualEyes 2026](https://www.visualeyesapp.com/blog/best-video-analysis-apps-for-coaches), [OnForm in italiano, Kiryoku](https://kiryoku.it/onform-la-nuova-alternativa-a-coachs-eye/)): OnForm e simili restano strumenti generici, non specifici per lo sci.
  - → Il mercato paga 20-50 per una correzione fatta da una persona e circa 24 € per un'analisi automatica completa. La nostra analisi automatica resta gratis e sul telefono; il valore a pagamento è la correzione di Michele. Fatto il messaggio già scritto per chiederla.

## 5. Domande per Michele

1. **Spalle in bolla**: alcuni istruttori criticano le "spalle orizzontali" come obiettivo assoluto (dicono che nello slalom stretto la spalla interna può scendere un po'). Per l'arco corto vuoi più tolleranza che per l'arco medio, o la stessa?
2. **Consigli con l'effetto sugli sci**: gli studi dicono che si impara un po' meglio se il consiglio parla dell'effetto (es. «fai mordere lo spigolo dello sci esterno») invece che del corpo (es. «piega il ginocchio»). Vuoi riscrivere alcuni dei tuoi consigli così, o lasciarli come sono?
3. **Colore della tuta nella guida**: la guida dice che una tuta scura sulla neve si vede meglio; Poser consiglia vestiti chiari o a contrasto. Dalla tua esperienza cosa scriviamo?

### Risposte di Michele
- 14/12: spalle da metà curva "leggermente verso la punta esterna, quindi pochi gradi" → applicato nel ciclo 2.
- 14/12: il criterio del bacino si chiama "Posizione del bacino" → applicato.
- 14/12: contatto per le correzioni = WhatsApp 370 318 2495 → nel PDF e nel referto.
