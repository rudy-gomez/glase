import { z } from "zod";
import { ESTILOS_SITIO, MAX_DESTACADOS, PORTADAS_SITIO, SECCIONES_SITIO } from "../dominio/sitio";

const textoOpcional = (maximo: number) =>
  z
    .string()
    .trim()
    .max(maximo)
    .nullish()
    .transform((valor) => valor || null);

export const esquemaTienda = z.object({
  slug: z.string().trim().toLowerCase().min(3, "Usa al menos 3 caracteres.").max(40),
  descripcion: textoOpcional(300),
  colorMarca: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Color no válido."),
  whatsapp: z
    .string()
    .trim()
    .nullish()
    .transform((valor) => (valor ? valor.replace(/[^\d]/g, "") : null))
    .refine(
      (valor) => valor === null || (valor.length >= 9 && valor.length <= 15),
      "Número de WhatsApp no válido.",
    ),
  direccion: textoOpcional(120),
  horario: textoOpcional(120),
  instagram: z
    .string()
    .trim()
    .nullish()
    .transform((valor) => (valor ? valor.replace(/^@/, "") : null))
    .refine(
      (valor) => valor === null || /^[A-Za-z0-9._]{1,30}$/.test(valor),
      "Usuario de Instagram no válido.",
    ),
  publicada: z.boolean(),
  sitio: z
    .object({
      estilo: z.enum(ESTILOS_SITIO),
      portada: z.enum(PORTADAS_SITIO).default("bandeja"),
      titular: textoOpcional(80),
      estrellaId: z.string().uuid().nullish().transform((valor) => valor ?? null),
      destacados: z
        .array(z.string().uuid())
        .max(MAX_DESTACADOS, `Elige hasta ${MAX_DESTACADOS} favoritos.`)
        .transform((ids) => [...new Set(ids)]),
      secciones: z.object(
        Object.fromEntries(SECCIONES_SITIO.map((s) => [s, z.boolean()])) as Record<
          (typeof SECCIONES_SITIO)[number],
          z.ZodBoolean
        >,
      ),
    })
    .optional(),
});

export const esquemaImagen = z.object({ imagen: z.enum(["logo", "portada"]) });

export const esquemaNuevaMesa = z.object({
  sucursalId: z.string().uuid(),
  nombre: z.string().trim().min(1, "Escribe el nombre de la mesa.").max(30),
});

export const esquemaCambiosMesa = z
  .object({ nombre: z.string().trim().min(1).max(30).optional(), activa: z.boolean().optional() })
  .refine((cambios) => Object.keys(cambios).length > 0, "No hay cambios.");

export const esquemaFiltroMesas = z.object({ sucursalId: z.string().uuid().optional() });

export const esquemaSlug = z.object({ slug: z.string().trim().toLowerCase().max(40) });

export const esquemaArchivoProducto = z.object({
  slug: z.string().trim().toLowerCase().max(40),
  id: z.string().uuid(),
});

export const esquemaFotoGaleria = esquemaArchivoProducto.extend({
  referencia: z.string().regex(/^\d{10,16}$/),
});

export const esquemaCodigoMesa = z.object({
  codigo: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{6,16}$/),
});

export const esquemaPedido = z.object({
  lineas: z
    .array(z.object({ productoId: z.string().uuid(), cantidad: z.number().int().min(1).max(50) }))
    .min(1, "Agrega al menos un producto.")
    .max(30),
  nota: z.string().trim().max(140).optional(),
});

export const esquemaCobroMesa = z.object({
  pagos: z
    .array(
      z.object({
        metodo: z.enum(["EFECTIVO", "TARJETA", "YAPE", "PLIN", "TRANSFERENCIA", "OTRO"]),
        importe: z.number().positive("El importe debe ser mayor a 0."),
      }),
    )
    .min(1, "Registra al menos un pago.")
    .max(5),
});

export const esquemaClaveCobro = z.object({
  "idempotency-key": z
    .string({ required_error: "Falta la cabecera Idempotency-Key." })
    .uuid("La cabecera Idempotency-Key debe ser un UUID."),
});
