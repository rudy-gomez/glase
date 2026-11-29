import "dotenv/config";

/**
 * Configuración leída del entorno. Falla al iniciar si falta algo obligatorio,
 * para no descubrirlo con el sistema ya en uso.
 */
function requerida(nombre: string): string {
  const valor = process.env[nombre];

  if (!valor) {
    throw new Error(`Falta la variable de entorno ${nombre}`);
  }

  return valor;
}

export const env = {
  puerto: Number(process.env.PORT ?? 4000),
  produccion: process.env.NODE_ENV === "production",
  databaseUrl: requerida("DATABASE_URL"),
  corsOrigins: (process.env.CORS_ORIGINS ?? "http://localhost:3000")
    .split(",")
    .map((origen) => origen.trim())
    .filter(Boolean),
  /** En desarrollo se acepta la interfaz abierta desde la red local (pruebas en el celular). */
  corsRedLocal: process.env.NODE_ENV !== "production",
  /** Caché de búsqueda del catálogo por réplica (30 s por defecto; 0 la desactiva). */
  cacheCatalogoMs: Number(process.env.CACHE_CATALOGO_MS ?? 30_000),
  imagenes: {
    driver: process.env.IMAGENES_DRIVER === "r2" ? "r2" : "local",
    carpetaLocal: process.env.IMAGENES_CARPETA ?? "uploads",
    r2: {
      accountId: process.env.R2_ACCOUNT_ID ?? "",
      accessKeyId: process.env.R2_ACCESS_KEY_ID ?? "",
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "",
      bucket: process.env.R2_BUCKET ?? "glase-fotos",
    },
  },
} as const;
