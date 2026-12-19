const assets = [
  "maps.js",
  "career.js",
  "erangle.js",
  "erangle.png",
  "erangle-layout.js",
  "i18n.js",
  "languages.svg",
  "cairo-latin.woff2",
  "cairo-arabic.woff2",
  "store.js",
  "shopping-bag.svg",
  "shirt.svg",
  "orbit.svg",
  "cloud-fog.svg",
  "camera.svg",
  "pencil.svg",
  "copy.svg",
  "countries.js",
  "flags.png",
  "profile.js",
  "backpack.svg",
  "heart-pulse.svg",
  "house.svg",
  "shield.svg",
  "briefcase-medical.svg",
  "anton-latin-400-normal.woff2",
  "arrow-down-to-line.svg",
  "arrow-up-from-line.svg",
  "audio.js",
  "barlow-condensed-latin-600-normal.woff2",
  "canyon.png",
  "chevrons-right.svg",
  "chevrons-up.svg",
  "crosshair.svg",
  "game.js",
  "feedback.js",
  "realism.js",
  "globe.svg",
  "grain.svg",
  "hub.js",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
  "index.html",
  "install.js",
  "keyboard.svg",
  "lobby.png",
  "manifest.webmanifest",
  "map.svg",
  "maximize.svg",
  "merge.js",
  "mic-off.svg",
  "mic.svg",
  "motion.js",
  "voice.js",
  "card.js",
  "move.svg",
  "options.js",
  "pause.svg",
  "rotate-cw.svg",
  "settings.svg",
  "style.css",
  "target.svg",
  "three.js",
  "user-plus.svg",
  "users.svg",
  "volume-2.svg",
  "volume-x.svg",
  "x.svg",
];
const prefix = "dustfall-" + self.registration.scope + "-";
const release = "2.14.1";
const version = prefix + release;
const index = new URL("index.html", self.registration.scope).href;
const urls = new Set(
  assets.map((name) => new URL(name, self.registration.scope).href),
);
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        Promise.all(
          [...urls].map(async (url) => {
            // The release in the address skips old copies saved by the hosting.
            const res = await fetch(url + "?v=" + release, { cache: "reload" });
            if (!res.ok) throw Error("Download failed: " + url);
            await cache.put(url, res);
          }),
        ),
      ),
  );
});
// Sent by the lobby's update button. Otherwise the new version waits for every tab to close.
self.addEventListener("message", (event) => {
  if (event.data === "activate") self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== version) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  url.search = "";
  const key = url.href === self.registration.scope ? index : url.href;
  if (!urls.has(key)) return;
  event.respondWith(
    caches
      .open(version)
      .then(async (cache) => (await cache.match(key)) || fetch(req)),
  );
});
