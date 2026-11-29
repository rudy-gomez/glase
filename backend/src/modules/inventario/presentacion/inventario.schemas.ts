import { z } from "zod";
import { esquemaPaginacion } from "../../../shared/http/paginacion";
import { esFechaValida } from "../../../shared/dominio/fechas";

const uuid = z.string().uuid();
const fecha = z.string().refine(esFechaValida, "Usa el formato AAAA-MM-DD.");
const motivo = z.string().trim().max(120);
const cantidad = z
  .number({ invalid_type_error: "La cantidad debe ser un número." })
  .int("Usa números enteros.");

export const esquemaUbicacion = z.object({ ubicacionId: uuid });

export const esquemaExistencias = esquemaPaginacion.extend({
  ubicacionId: uuid,
  buscar: z.string().trim().max(80).optional(),
  estado: z.enum(["NORMAL", "BAJO_MINIMO", "AGOTADO"]).optional(),
  orden: z.enum(["nombre", "disponible", "vencimiento"]).optional(),
  direccion: z.enum(["asc", "desc"]).optional(),
});

export const esquemaTendencia = z.object({
  ubicacionId: uuid,
  dias: z.coerce.number().int().min(7).max(60).default(14),
});

export const esquemaResponsables = z.object({ ubicacionId: uuid.optional() });

export const esquemaLotes = z.object({
  ubicacionId: uuid,
  productoId: uuid.optional(),
  vencimiento: z.enum(["POR_VENCER", "VENCIDOS"]).optional(),
  dias: z.coerce.number().int().min(1).max(30).optional(),
});

export const esquemaMovimientos = esquemaPaginacion.extend({
  ubicacionId: uuid.optional(),
  productoId: uuid.optional(),
  tipo: z.enum(["INGRESO", "MERMA", "AJUSTE", "BAJA_VENCIMIENTO", "VENTA", "ANULACION_VENTA"]).optional(),
  usuarioId: uuid.optional(),
  buscar: z.string().trim().max(80).optional(),
  desde: fecha.optional(),
  hasta: fecha.optional(),
});

export const esquemaIngreso = z.object({
  ubicacionId: uuid,
  productoId: uuid,
  cantidad: cantidad.positive("La cantidad debe ser mayor a 0.").max(100_000),
  vencimiento: fecha.optional(),
  codigoLote: z.string().trim().max(30).optional(),
  motivo: motivo.optional(),
});

export const esquemaMerma = z.object({
  ubicacionId: uuid,
  productoId: uuid,
  cantidad: cantidad.positive("La cantidad debe ser mayor a 0.").max(100_000),
  motivo,
});

export const esquemaAjuste = z.object({
  ubicacionId: uuid,
  productoId: uuid,
  cantidad: cantidad.min(-100_000).max(100_000),
  vencimiento: fecha.optional(),
  motivo,
});

export const esquemaBaja = z.object({ motivo });
