import { z } from "zod";
import { esFechaValida } from "../../../shared/dominio/fechas";
import { esquemaPaginacion } from "../../../shared/http/paginacion";

const uuid = z.string().uuid();
const fecha = z.string().refine(esFechaValida, "Usa el formato AAAA-MM-DD.");
const importe = z.number({ invalid_type_error: "El importe debe ser un número." });

export const esquemaCajas = z.object({ sucursalId: uuid.optional() });

export const esquemaRegistrarCaja = z.object({
  sucursalId: uuid,
  nombre: z.string().trim().min(2).max(40),
});

export const esquemaAbrirSesion = z.object({
  cajaId: uuid,
  fondoInicial: importe.min(0, "El fondo no puede ser negativo."),
});

export const esquemaCierre = z.object({
  efectivoContado: importe.min(0, "El efectivo contado no puede ser negativo."),
});

export const esquemaRetiro = z.object({
  tipo: z.enum(["RETIRO", "ENTREGA"]),
  importe: importe.positive("El importe debe ser mayor a 0."),
  receptor: z.string(),
  motivo: z.string(),
});

export const esquemaSesiones = esquemaPaginacion.extend({
  sucursalId: uuid.optional(),
  usuarioId: uuid.optional(),
  estado: z.enum(["ABIERTA", "CERRADA"]).optional(),
  desde: fecha.optional(),
  hasta: fecha.optional(),
});
