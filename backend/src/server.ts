import { crearApp } from "./app";
import { VerificadorGoogleJwt } from "./modules/acceso";
import { ImagenesAzure, ImagenesLocal, ImagenesR2 } from "./modules/catalogo";
import { CacheRedis, conectarRedis } from "./shared/cache/cache-redis";
import { env } from "./shared/config/env";
import { prisma } from "./shared/prisma";

// El adaptador de fotos se elige solo con configuración (patrón Adapter).
const almacenImagenes =
  env.imagenes.driver === "azure"
    ? new ImagenesAzure(env.imagenes.azure)
    : env.imagenes.driver === "r2"
      ? new ImagenesR2(env.imagenes.r2)
      : new ImagenesLocal(env.imagenes.carpetaLocal);

const redis = env.redisUrl ? conectarRedis(env.redisUrl) : null;

const app = crearApp(prisma, {
  produccion: env.produccion,
  corsOrigins: env.corsOrigins,
  corsRedLocal: env.corsRedLocal,
  almacenImagenes,
  cacheCatalogoMs: env.cacheCatalogoMs,
  cacheCompartida: redis && new CacheRedis(redis, env.cacheCatalogoMs),
  google: env.googleClientId ? new VerificadorGoogleJwt(env.googleClientId) : null,
});

const servidor = app.listen(env.puerto, () => {
  console.log(`Glasé API en http://localhost:${env.puerto}  ·  documentación: /api/docs`);
});

// Cierre ordenado: Azure Container Apps envía SIGTERM antes de detener una réplica.
function cerrar() {
  servidor.close(async () => {
    redis?.disconnect();
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on("SIGTERM", cerrar);
process.on("SIGINT", cerrar);
