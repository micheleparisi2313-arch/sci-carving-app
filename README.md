# Sci Carving

Prototipo web gratuito: l'allievo carica un video di sciata, tocca lo sciatore e riceve un referto sulla tecnica di carving basato sui 5 criteri del maestro Michele.

- Il riconoscimento della postura (MediaPipe Pose) gira nel browser: nessun server a pagamento, il video non lascia il telefono.
- Criteri e soglie: `src/rules.ts`. Misure del corpo: `src/metrics.ts`. Divisione in curve: `src/turns.ts`.
- Pubblicazione automatica su GitHub Pages a ogni modifica del ramo `main`.

## Sviluppo

```
npm install
npm run dev
npm test
```

## Video dell'iPhone (HEVC/HDR)
Se il browser non riesce a mostrare un video, l'app lo converte sul telefono in un MP4 H.264 (lato corto max 1080 px, max 90 s):
prima con WebCodecs ([Mediabunny](https://github.com/Vanilagy/mediabunny), MPL-2.0), altrimenti con
[ffmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm) (core GPL, incl. x264/x265; sorgenti al link). Nessun video lascia il telefono.
