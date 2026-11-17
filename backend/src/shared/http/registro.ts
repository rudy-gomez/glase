import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";

/**
 * Asigna un identificador a cada solicitud y escribe un log JSON al terminar.
 * No registra cuerpos, cookies ni contraseñas.
 */
export const registroDeSolicitudes: RequestHandler = (req, res, next) => {
  const inicio = process.hrtime.bigint();
  req.requestId = (req.header("x-request-id") ?? randomUUID()).slice(0, 64);
  res.setHeader("x-request-id", req.requestId);

  res.on("finish", () => {
    if (process.env.NODE_ENV === "test") return;

    const ms = Number(process.hrtime.bigint() - inicio) / 1e6;
    console.log(
      JSON.stringify({
        nivel: res.statusCode >= 500 ? "error" : "info",
        requestId: req.requestId,
        metodo: req.method,
        ruta: req.originalUrl.split("?")[0],
        estado: res.statusCode,
        ms: Math.round(ms),
        usuario: req.actor?.usuarioId,
      }),
    );
  });

  next();
};
