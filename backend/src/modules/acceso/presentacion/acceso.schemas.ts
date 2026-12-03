import { z } from "zod";
import { esquemaPaginacion } from "../../../shared/http/paginacion";
import { PERMISOS } from "../dominio/permisos";

const email = z.string().trim().email("Correo no válido.").max(120);
const nombre = z.string().trim().min(2, "Escribe al menos 2 caracteres.").max(80);
const permisos = z.array(z.enum(PERMISOS)).max(PERMISOS.length);
const sucursalIds = z.array(z.string().uuid()).max(50);

export const esquemaGoogle = z.object({
  credencial: z.string().min(20, "Falta la credencial de Google.").max(4096),
});

export const esquemaLogin = z.object({
  email,
  password: z.string().min(1, "Escribe tu contraseña.").max(200),
});

export const esquemaCambioPassword = z.object({
  actual: z.string().min(1).max(200),
  nueva: z.string().max(200),
});

export const esquemaNuevoEmpleado = z.object({
  nombre,
  email,
  permisos: permisos.default([]),
  sucursalIds: sucursalIds.min(1, "Asigna al menos una sucursal."),
});

export const esquemaEdicionEmpleado = z
  .object({
    nombre: nombre.optional(),
    permisos: permisos.optional(),
    sucursalIds: sucursalIds.optional(),
    activo: z.boolean().optional(),
  })
  .strict();

export const esquemaListaPersonal = esquemaPaginacion.extend({
  buscar: z.string().trim().max(80).optional(),
  rol: z.enum(["ADMIN", "EMPLEADO"]).optional(),
  sucursalId: z.string().uuid().optional(),
});

export const esquemaNuevoTurno = z.object({
  usuarioId: z.string().uuid(),
  sucursalId: z.string().uuid(),
  inicio: z.coerce.date(),
  fin: z.coerce.date(),
});

export const esquemaListaTurnos = z.object({
  desde: z.coerce.date(),
  hasta: z.coerce.date(),
  sucursalId: z.string().uuid().optional(),
});
