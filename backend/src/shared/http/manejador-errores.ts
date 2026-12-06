import type { ErrorRequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { MulterError } from "multer";
import { ZodError } from "zod";
import { ErrorDominio, type TipoError } from "../dominio/errores";

const estadoPorTipo: Record<TipoError, number> = {
  VALIDACION: 400,
  NO_AUTENTICADO: 401,
  SIN_PERMISO: 403,
  NO_ENCONTRADO: 404,
  CONFLICTO: 409,
  REGLA: 422,
  LIMITE_INTENTOS: 429,
};

/** Convierte cualquier error en el formato único { error: { codigo, mensaje } }. */
export const manejadorDeErrores: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ErrorDominio) {
    res.status(estadoPorTipo[err.tipo]).json({
      error: { codigo: err.codigo, mensaje: err.message },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        codigo: "VALIDACION",
        mensaje: "Revisa los datos enviados.",
        detalles: err.issues.map((issue) => ({
          campo: issue.path.join("."),
          mensaje: issue.message,
        })),
      },
    });
    return;
  }

  if (err instanceof MulterError) {
    const esModelo = req.path.endsWith("/modelo");
    res.status(422).json({
      error: esModelo
        ? { codigo: "MODELO_INVALIDO", mensaje: "El modelo 3D debe pesar como máximo 15 MB." }
        : { codigo: "IMAGEN_INVALIDA", mensaje: "La imagen debe pesar como máximo 5 MB." },
    });
    return;
  }

  // Último respaldo ante un valor duplicado que el caso de uso no verificó.
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
    res.status(409).json({
      error: { codigo: "REGISTRO_DUPLICADO", mensaje: "Ya existe un registro con esos datos." },
    });
    return;
  }

  if (err?.type === "entity.parse.failed") {
    res.status(400).json({
      error: { codigo: "JSON_INVALIDO", mensaje: "El cuerpo de la solicitud no es JSON válido." },
    });
    return;
  }

  console.error(
    JSON.stringify({ nivel: "error", requestId: req.requestId, error: String(err?.stack ?? err) }),
  );
  res.status(500).json({
    error: { codigo: "ERROR_INTERNO", mensaje: "Ocurrió un error inesperado. Intenta nuevamente." },
  });
};
