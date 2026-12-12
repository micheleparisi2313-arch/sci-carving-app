// Copia i file WebAssembly di MediaPipe in public/wasm, così il sito non dipende da CDN esterni.
import { cpSync, mkdirSync } from 'node:fs';
mkdirSync('public/wasm', { recursive: true });
cpSync('node_modules/@mediapipe/tasks-vision/wasm', 'public/wasm', { recursive: true });
// FFmpeg in WebAssembly, usato solo per convertire i video che il browser non sa leggere (HEVC/HDR dell'iPhone)
mkdirSync('public/ffmpeg', { recursive: true });
cpSync('node_modules/@ffmpeg/core/dist/esm', 'public/ffmpeg', { recursive: true });
