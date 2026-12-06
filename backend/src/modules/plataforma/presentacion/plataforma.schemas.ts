import { z } from "zod";
import { esFechaValida } from "../../../shared/dominio/fechas";
import { esquemaPaginacion } from "../../../shared/http/paginacion";
import { LIMITES } from "../dominio/negocio";
import { METODOS_PAGO } from "../dominio/suscripcion";

const fecha = z.string().refine(esFechaValida, "Usa el formato AAAA-MM-DD.");

const limiteSucursales = z.number().int().min(LIMITES.sucursales.minimo).max(LIMITES.sucursales.maximo);
const limiteUsuarios = z.number().int().min(LIMITES.usuarios.minimo).max(LIMITES.usuarios.maximo);

export const esquemaNuevoNegocio = z.object({
  nombre: z.string().trim().min(2, "Escribe al menos 2 caracteres.").max(80),
  planId: z.string().uuid("Elige un plan."),
  diasPrueba: z.number().int().min(0).max(60).default(14),
  administrador: z.object({
    nombre: z.string().trim().min(2).max(80),
    email: z.string().trim().email("Correo no válido.").max(120),
  }),
});

export const esquemaCambiosNegocio = z
  .object({
    estado: z.enum(["ACTIVO", "SUSPENDIDO"]).optional(),
    planId: z.string().uuid().optional(),
    limiteSucursales: limiteSucursales.optional(),
    limiteUsuarios: limiteUsuarios.optional(),
    tiendaHabilitada: z.boolean().optional(),
  })
  .strict();

export const esquemaListaNegocios = z.object({
  buscar: z.string().trim().max(80).optional(),
  estado: z.enum(["ACTIVA", "POR_VENCER", "VENCIDA", "SUSPENDIDA", "SIN_PLAN"]).optional(),
  planId: z.string().uuid().optional(),
  orden: z.enum(["vencimiento", "nombre", "reciente"]).optional(),
});

export const esquemaNuevoPago = z.object({
  meses: z.number().int().min(1).max(24),
  monto: z.number().min(0).max(1_000_000).optional(),
  fechaPago: fecha.optional(),
  metodo: z.enum(METODOS_PAGO),
  referencia: z.string().trim().max(60).optional(),
  nota: z.string().trim().max(200).optional(),
});

export const esquemaListaPagos = esquemaPaginacion.extend({
  desde: fecha.optional(),
  hasta: fecha.optional(),
  negocioId: z.string().uuid().optional(),
});

const camposPlan = {
  nombre: z.string().trim().min(2).max(40),
  descripcion: z.string().trim().max(160).nullable().optional(),
  precioMensual: z.number().min(0).max(100_000),
  limiteSucursales,
  limiteUsuarios,
  incluyeTienda: z.boolean().optional(),
  activo: z.boolean().optional(),
};

export const esquemaNuevoPlan = z.object(camposPlan);
export const esquemaCambiosPlan = z.object(camposPlan).partial().strict();

export const esquemaNuevaSucursal = z.object({
  nombre: z.string().trim().min(2, "Escribe al menos 2 caracteres.").max(60),
  direccion: z.string().trim().max(120).optional(),
});

export const esquemaCambiosSucursal = z
  .object({
    nombre: z.string().trim().min(2).max(60).optional(),
    direccion: z.string().trim().max(120).optional(),
    activa: z.boolean().optional(),
  })
  .strict();

export const esquemaNuevaUbicacion = z.object({
  nombre: z.string().trim().min(2, "Escribe al menos 2 caracteres.").max(60),
});
