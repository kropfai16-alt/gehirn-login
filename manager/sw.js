// Startet die App auch ohne Netz (zeigt dann die zuletzt geladene Oberfläche); Daten kommen immer frisch vom Server.
const CACHE = "manager-v70";
const SCHALE = ["./", "index.html", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png"];
const WARTEN = 4000;   // schlechtes Netz: so lange auf die neue Oberfläche warten, dann die gemerkte zeigen
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SCHALE)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;  // Server-Aufrufe nie zwischenspeichern
  const netz = fetch(e.request).then((r) => {
    // nur gute Antworten merken: keine Fehlerseite, keine Umleitung (Hotspot-Anmeldung), keine Adresse mit Anmeldecode
    if (r.ok && !r.redirected && !u.search) {
      const kopie = r.clone();
      e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, kopie)).catch(() => {}));
    }
    return r;
  });
  const gemerkt = () => caches.match(e.request, { ignoreSearch: true });
  e.respondWith((async () => {
    let r = null;
    try {
      r = await Promise.race([netz, new Promise((ja) => setTimeout(() => ja(null), WARTEN))]);
    } catch { }
    if (r && r.status < 500) return r;
    return (await gemerkt()) || r || netz;
  })());
  e.waitUntil(netz.catch(() => {}));
});
