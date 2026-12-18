// Video arrivato con «Condividi» dalla galleria (Android, app installata): il service worker
// lo mette da parte (vedi public/sw.js) e apre l'app con ?condiviso=1. Qui lo riprendo una volta sola.
export async function prendiVideoCondiviso(base: string): Promise<File | null> {
  if (!new URLSearchParams(location.search).has('condiviso') || !('caches' in window)) return null;
  history.replaceState(null, '', location.pathname + location.hash); // ricaricando non riparte
  try {
    const cache = await caches.open('condivisi');
    const chiave = new URL('condiviso', new URL(base, location.href)).href;
    const r = await cache.match(chiave);
    if (!r) return null;
    const blob = await r.blob();
    await cache.delete(chiave);
    const nome = decodeURIComponent(r.headers.get('x-nome') ?? 'video condiviso');
    return new File([blob], nome, { type: r.headers.get('content-type') ?? blob.type });
  } catch {
    return null;
  }
}
