import { z } from "zod";
import { esquemaPaginacion } from "../../../shared/http/paginacion";
import { UNIDADES } from "../dominio/producto";

// Las reglas finas (decimales, código de barras) las valida el dominio.
const camposProducto = {
  nombre: z.string().trim().min(2, "Escribe al menos 2 caracteres.").max(80),
  descripcion: z.string().trim().max(240).nullable().optional(),
  categoriaId: z.string().uuid("Elige una categoría."),
  precio: z.number({ invalid_type_error: "El precio debe ser un número." }),
  unidad: z.enum(UNIDADES).optional(),
  unidadNombre: z.string().trim().max(20).nullable().optional(),
  codigoBarras: z.string().max(20).nullable().optional(),
  perecible: z.boolean().optional(),
  stockMinimo: z.number().int().min(0).max(100_000).optional(),
};

export const esquemaNuevoProducto = z.object(camposProducto);

export const esquemaEdicionProducto = z
  .object({
    ...camposProducto,
    nombre: camposProducto.nombre.optional(),
    categoriaId: camposProducto.categoriaId.optional(),
    precio: camposProducto.precio.optional(),
    activo: z.boolean().optional(),
  })
  .strict();

export const esquemaListaProductos = esquemaPaginacion.extend({
  buscar: z.string().trim().max(80).optional(),
  categoriaId: z.string().uuid().optional(),
  incluirInactivos: z
    .enum(["true", "false"])
    .transform((valor) => valor === "true")
    .optional(),
  activo: z
    .enum(["true", "false"])
    .transform((valor) => valor === "true")
    .optional(),
  orden: z.enum(["nombre", "precio", "categoria", "reciente"]).optional(),
  direccion: z.enum(["asc", "desc"]).optional(),
});

export const esquemaNuevaCategoria = z.object({
  nombre: z.string().trim().min(2, "Escribe al menos 2 caracteres.").max(40),
});

export const esquemaCodigo = z.object({ codigo: z.string().max(20) });

export const esquemaFotoGaleria = z.object({
  id: z.string().uuid("Identificador no válido."),
  referencia: z.string().regex(/^\d{10,16}$/, "Foto no válida."),
});
