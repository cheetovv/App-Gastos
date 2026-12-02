// Service worker: guarda la app (HTML, JS, CSS, iconos) para que abra sin conexión.
// Los datos los maneja Firestore con su propia caché local; aquí solo se cachea lo del mismo origen.
const CACHE = "gastos-v1";

self.addEventListener("install", (evento) => {
  evento.waitUntil(caches.open(CACHE).then((cache) => cache.add("./")));
  self.skipWaiting();
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches.keys().then((claves) =>
      Promise.all(claves.filter((c) => c !== CACHE).map((c) => caches.delete(c)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (evento) => {
  const peticion = evento.request;
  if (peticion.method !== "GET" || new URL(peticion.url).origin !== self.location.origin) return;

  // Página: primero la red (para recibir versiones nuevas), si falla la copia guardada.
  if (peticion.mode === "navigate") {
    evento.respondWith(
      fetch(peticion)
        .then((respuesta) => {
          const copia = respuesta.clone();
          caches.open(CACHE).then((cache) => cache.put("./", copia));
          return respuesta;
        })
        .catch(() => caches.match("./"))
    );
    return;
  }

  // Archivos estáticos (llevan hash en el nombre): primero la caché.
  evento.respondWith(
    caches.match(peticion).then(
      (guardada) =>
        guardada ||
        fetch(peticion).then((respuesta) => {
          if (respuesta.ok) {
            const copia = respuesta.clone();
            caches.open(CACHE).then((cache) => cache.put(peticion, copia));
          }
          return respuesta;
        })
    )
  );
});
