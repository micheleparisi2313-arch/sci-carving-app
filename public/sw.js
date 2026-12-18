// Sci Carving · Michele Parisi: l'app funziona anche in pista senza rete.
// Dopo il primo uso, app, modello della postura e immagini restano sul telefono.
// - pagina: prima dalla rete (così arrivano sempre gli aggiornamenti), senza rete dalla copia salvata;
// - file con l'impronta nel nome, modello, wasm, immagini: dalla copia salvata, se non c'è dalla rete.
// Cambiare VERSIONE quando si aggiorna il modello o MediaPipe (i loro nomi non cambiano).
const VERSIONE = 'sci-v2';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSIONE && k !== CONDIVISI) await caches.delete(k);
    await self.clients.claim();
  })());
});

const PAGINA = () => new URL('./', self.registration.scope).href;

// Video condiviso dalla galleria (Android, app installata: «Condividi» → Sci Carving).
// Il telefono manda il file con un POST a ./condividi: lo tengo da parte e apro l'app, che lo prende da qui.
const CONDIVISI = 'condivisi';
const CONDIVISO = () => new URL('./condiviso', self.registration.scope).href;
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'POST' || new URL(req.url).href !== new URL('./condividi', self.registration.scope).href) return;
  e.respondWith((async () => {
    try {
      const f = (await req.formData()).get('video');
      if (f && typeof f !== 'string' && (f.type.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(f.name))) {
        await (await caches.open(CONDIVISI)).put(CONDIVISO(), new Response(f, {
          headers: { 'content-type': f.type || 'video/mp4', 'x-nome': encodeURIComponent(f.name || 'video condiviso') },
        }));
        return Response.redirect(PAGINA() + '?condiviso=1', 303);
      }
    } catch { /* file non leggibile: apro l'app normale */ }
    return Response.redirect(PAGINA(), 303);
  })());
});
const STABILI = /\/(assets|wasm|models|brand|ffmpeg)\//;

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || req.headers.has('range')) return;
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const r = await fetch(req);
        // una sola copia della pagina, senza i parametri (?sfida=…): la cache non cresce a ogni link di sfida
        if (r.ok) (await caches.open(VERSIONE)).put(PAGINA(), r.clone());
        return r;
      } catch {
        return (await caches.match(PAGINA())) || (await caches.match(req, { ignoreSearch: true })) || Response.error();
      }
    })());
    return;
  }
  e.respondWith((async () => {
    const salvata = await caches.match(req);
    if (salvata && STABILI.test(url.pathname)) return salvata;
    try {
      const r = await fetch(req);
      if (r.ok && r.type === 'basic') (await caches.open(VERSIONE)).put(req, r.clone());
      return r;
    } catch {
      return salvata || Response.error();
    }
  })());
});
