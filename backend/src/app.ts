import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type RequestHandler } from "express";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import type { PrismaClient } from "@prisma/client";
import { componerModulos } from "./composition";
import type { VerificadorGoogle } from "./modules/acceso";
import type { AlmacenImagenes } from "./modules/catalogo/aplicacion/puertos";
import type { CacheRedis } from "./shared/cache/cache-redis";
import { sinPermiso } from "./shared/dominio/errores";
import { manejadorDeErrores } from "./shared/http/manejador-errores";
import { cargarOpenApi } from "./shared/http/openapi";
import { registroDeSolicitudes } from "./shared/http/registro";

export interface OpcionesApp {
  produccion: boolean;
  corsOrigins: readonly string[];
  corsRedLocal?: boolean;
  almacenImagenes: AlmacenImagenes;
  /** Vencimiento de la caché del catálogo; 0 la desactiva (pruebas). */
  cacheCatalogoMs?: number;
  /** Caché compartida entre réplicas (Redis). Sin ella, cada réplica usa solo su memoria. */
  cacheCompartida?: CacheRedis | null;
  /** Ingreso con Google (opcional). */
  google?: VerificadorGoogle | null;
}

/**
 * Protección CSRF junto con SameSite: una solicitud que modifica datos
 * y viene desde un origen no permitido se rechaza.
 */
function verificarOrigen(permitido: (origen: string) => boolean): RequestHandler {
  return (req, _res, next) => {
    const origen = req.header("origin");
    const modifica = !["GET", "HEAD", "OPTIONS"].includes(req.method);
    const mismoOrigen = origen === `${req.protocol}://${req.get("host")}`;

    if (modifica && origen && !mismoOrigen && !permitido(origen)) {
      next(sinPermiso("Origen no permitido."));
      return;
    }
    next();
  };
}

// Interfaz de desarrollo abierta desde otra PC o el celular de la misma red.
const RED_LOCAL = /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+):3000$/;

export function crearApp(prisma: PrismaClient, opciones: OpcionesApp) {
  const app = express();
  const { routers } = componerModulos(prisma, opciones);

  const origenPermitido = (origen: string) =>
    opciones.corsOrigins.includes(origen) || (opciones.corsRedLocal === true && RED_LOCAL.test(origen));

  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  app.use(registroDeSolicitudes);
  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: "same-site" } }));
  app.use(
    cors({
      origin: (origen, responder) => responder(null, !origen || origenPermitido(origen)),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  // Comprobación de salud para UptimeRobot y Azure Container Apps (AC02).
  app.get("/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({
        estado: "ok",
        baseDeDatos: "ok",
        cache: opciones.cacheCompartida?.conectada ? "redis" : "memoria",
        hora: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({ estado: "degradado", baseDeDatos: "sin conexión" });
    }
  });

  // Documentación interactiva de la API.
  const documento = cargarOpenApi();
  app.get("/api/openapi.json", (_req, res) => {
    res.json(documento);
  });
  app.use(
    "/api/docs",
    swaggerUi.serve,
    swaggerUi.setup(documento, {
      customSiteTitle: "Glasé API",
      swaggerOptions: { withCredentials: true, persistAuthorization: true },
    }),
  );

  app.use("/api/v1", verificarOrigen(origenPermitido), ...routers);

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: { codigo: "RUTA_NO_ENCONTRADA", mensaje: "La ruta no existe." } });
  });

  app.use(manejadorDeErrores);

  return app;
}
