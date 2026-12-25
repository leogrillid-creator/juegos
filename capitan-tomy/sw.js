// Permite jugar en la tablet aunque no haya internet.
// Usa la copia guardada al instante y, si hay internet, la actualiza para la próxima vez.
// OJO: el Juego 1 vive en la misma página (github.io/juegos), así que los nombres empiezan
// con "capitan-tomy-" y solo se borran las copias viejas de este juego, nunca las del Juego 1.
const PREFIJO = "capitan-tomy-";
const CACHE = PREFIJO + "v7";
const ARCHIVOS = [
  "./", "./index.html", "./manifest.json", "./icono-192.png", "./icono-512.png",
  "./lib/phaser.min.js",
  "./src/entrada.js", "./src/sonido.js", "./src/juego.js", "./src/jefe.js", "./src/selva.js", "./src/gorila.js", "./src/tormenta.js", "./src/hielo.js", "./src/morsa.js", "./src/barco.js", "./src/volcan.js", "./src/guardado.js", "./src/arranque.js",
  "./arte/fondos/isla-playa.jpg", "./arte/fondos/isla-selva.jpg", "./arte/fondos/isla-hielo.jpg", "./arte/fondos/barco-fantasma.jpg", "./arte/fondos/isla-volcan.jpg",
  "./arte/propio/tomy.png", "./arte/propio/cangrejo.png", "./arte/propio/pulpo.png",
  "./arte/propio/gaviota.png", "./arte/propio/capitan-cangrejo.png", "./arte/propio/fruta-trueno.png",
  "./arte/propio/mono.png", "./arte/propio/coco.png", "./arte/propio/serpiente.png", "./arte/propio/loro.png",
  "./arte/propio/gorila.png", "./arte/propio/fruta-tormenta.png",
  "./arte/propio/pinguino.png", "./arte/propio/pinguino-desliza.png", "./arte/propio/muneco.png",
  "./arte/propio/osito.png", "./arte/propio/morsa.png", "./arte/propio/fantasma.png", "./arte/propio/barril.png", "./arte/propio/murcielago.png", "./arte/propio/esqueleto.png",
  "./arte/propio/lava.png", "./arte/propio/dragon.png", "./arte/propio/golem.png", "./arte/propio/roca.png", "./arte/propio/capitan-lava.png",
  "./arte/kenney/PNG/Retina/Effects/explosion3.png",
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(claves => Promise.all(claves.filter(k => k.startsWith(PREFIJO) && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.open(CACHE).then(cache =>
      cache.match(e.request, { ignoreSearch: true }).then(guardado => {
        const red = fetch(e.request, { cache: "no-cache" })
          .then(resp => { if (resp.ok) cache.put(e.request, resp.clone()); return resp; })
          .catch(() => guardado);
        return guardado || red;
      })
    )
  );
});
