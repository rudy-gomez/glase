import { z } from "zod";

/** Valida y convierte la entrada; si falla, Zod lanza un error que responde 400. */
export function validar<E extends z.ZodTypeAny>(esquema: E, datos: unknown): z.output<E> {
  return esquema.parse(datos);
}

/** Parámetro de ruta {id}. */
export const esquemaId = z.object({ id: z.string().uuid("Identificador no válido.") });
