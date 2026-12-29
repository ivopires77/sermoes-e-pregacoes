// Service worker: deixa o app funcionando sem internet (ex.: igreja sem sinal).
// Arquivos do app: mostra o que está guardado e atualiza em segundo plano.
// Bíblia e dicionários (dados/): guarda cada livro na primeira vez que é aberto.
const CACHE = 'sermoes-v6';
const DADOS = 'sermoes-dados-v1';
const ASSETS = ['./', './index.html', './app.js', './config.js', './faceid.js', './vendor/supabase-2.119.2.js', './icon.svg', './apple-touch-icon.png', './manifest.webmanifest',
  './dados/livros.json', './dados/glossario.json', './dados/exemplos.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const velhos = (await caches.keys()).filter(k => k !== CACHE && k !== DADOS);
    await Promise.all(velhos.map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  // só arquivos do próprio app; nunca as chamadas ao banco
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  const url = new URL(e.request.url);
  if (url.pathname.includes('/dados/') && !/\/(livros|glossario|exemplos)\.json$/.test(url.pathname)) {
    e.respondWith(caches.open(DADOS).then(async c => {
      const guardado = await c.match(e.request, { ignoreSearch: true });
      if (guardado) return guardado;
      const res = await fetch(e.request);
      if (res.ok) c.put(e.request, res.clone());
      return res;
    }));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async c => {
    const guardado = await c.match(e.request, { ignoreSearch: true });
    const rede = fetch(e.request.url, { cache: 'no-cache' }).then(res => { if (res.ok) c.put(e.request, res.clone()); return res; }).catch(() => guardado);
    return guardado || rede;
  }));
});
