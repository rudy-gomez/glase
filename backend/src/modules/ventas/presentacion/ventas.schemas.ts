import { z } from "zod";
import { esFechaValida } from "../../../shared/dominio/fechas";
import { esquemaPaginacion } from "../../../shared/http/paginacion";

const uuid = z.string().uuid();
const fecha = z.string().refine(esFechaValida, "Usa el formato AAAA-MM-DD.");
const metodo = z.enum(["EFECTIVO", "TARJETA", "YAPE", "PLIN", "TRANSFERENCIA", "OTRO"]);

/** La clave de idempotencia viaja en la cabecera `Idempotency-Key`. */
export const esquemaClave = z.object({
  "idempotency-key": z.string({ required_error: "Falta la cabecera Idempotency-Key." }).uuid(
    "La cabecera Idempotency-Key debe ser un UUID.",
  ),
});

export const esquemaVenta = z.object({
  lineas: z
    .array(z.object({ productoId: uuid, cantidad: z.number().int("Usa números enteros.").min(1) }))
    .min(1, "Agrega al menos un producto.")
    .max(50),
  pagos: z
    .array(z.object({ metodo, importe: z.number().positive("El importe debe ser mayor a 0.") }))
    .min(1, "Registra al menos un pago.")
    .max(5),
});

export const esquemaAnulacion = z.object({
  motivo: z.string(),
  destino: z.enum(["REINGRESO", "MERMA"]),
});

export const esquemaProductos = esquemaPaginacion.extend({
  buscar: z.string().trim().max(80).optional(),
  categoriaId: uuid.optional(),
});

export const esquemaCajeros = z.object({ sucursalId: uuid.optional() });

export const esquemaListado = esquemaPaginacion.extend({
  sucursalId: uuid.optional(),
  usuarioId: uuid.optional(),
  metodo: metodo.optional(),
  buscar: z.string().trim().max(60).optional(),
  estado: z.enum(["CONFIRMADA", "ANULADA"]).optional(),
  desde: fecha.optional(),
  hasta: fecha.optional(),
});
