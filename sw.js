/* Cache de todos os arquivos do jogo para funcionar offline (GitHub Pages incluso). */
const CACHE = "cassino-poker-v1";
const SCOPE = new URL("./", self.location);
const FILES = [
  "./",
  "./index.html",
  "./favicon.svg",
  "./manifest.webmanifest",
  "./css/app.css",
  "./js/app.js",
  "./js/engine.js",
  "./js/ai.js",
  "./js/config.js",
  "./js/data.js",
  "./js/audio.js",
  "./js/worker.js",
  "./js/graphics.js",
  "./js/table.js",
  "./js/rankings.js",
  "./js/controller.js",
  "./audio/snd_bet.wav",
  "./audio/snd_check.wav",
  "./audio/snd_chip.wav",
  "./audio/snd_click.wav",
  "./audio/snd_deal.wav",
  "./audio/snd_fold.wav",
  "./audio/snd_lose.wav",
  "./audio/snd_start.wav",
  "./audio/snd_win.wav",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(FILES.map((f) => new URL(f, SCOPE)))).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match(new URL("./index.html", SCOPE)))),
  );
});
