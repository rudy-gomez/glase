// Service worker de Glasé.
// Guarda la interfaz para que abra rápido como app; los datos siempre vienen de la API
// (RC05: confirmar operaciones requiere conexión).

const CACHE = "glase-v5";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((clave) => clave !== CACHE).map((clave) => caches.delete(clave))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (evento) => {
  const { request } = evento;
  const url = new URL(request.url);

  // Solo la interfaz propia; nunca la API ni otros dominios.
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // En producción la API comparte el sitio con la interfaz: sus respuestas nunca se guardan.
  if (url.pathname.startsWith("/api/") || url.pathname === "/health") return;

  // Next.js reutiliza nombres de archivos durante el desarrollo: no guardar versiones viejas.
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1") return;

  // Archivos con huella (_next/static) e íconos: primero la caché.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/iconos/")) {
    evento.respondWith(
      caches.match(request).then(
        (guardada) =>
          guardada ??
          fetch(request).then((respuesta) => {
            const copia = respuesta.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copia));
            return respuesta;
          }),
      ),
    );
    return;
  }

  // Páginas: primero la red; sin conexión, la última versión guardada.
  if (request.mode === "navigate") {
    evento.respondWith(
      fetch(request)
        .then((respuesta) => {
          const copia = respuesta.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copia));
          return respuesta;
        })
        .catch(() => caches.match(request).then((guardada) => guardada ?? caches.match("/"))),
    );
  }
});
