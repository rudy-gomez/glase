/**
 * La tienda pública vive en glase.app/<enlace>/. Como la interfaz es estática,
 * esas rutas caen en la página «no encontrada», que muestra la tienda si el
 * enlace tiene el formato correcto y no es una página del sistema.
 */
const FORMATO = /^\/([a-z0-9]+(?:-[a-z0-9]+)*)(\/carta)?\/?$/;

// Las mismas palabras que reserva la API (dominio/enlace.ts).
const RESERVADAS = new Set([
  "api",
  "q",
  "tienda",
  "ingresar",
  "cambiar-password",
  "privacidad",
  "terminos",
  "caja",
  "catalogo",
  "cuenta",
  "inicio",
  "inventario",
  "negocios",
  "pagos",
  "panel",
  "personal",
  "planes",
  "reportes",
  "sucursales",
  "vender",
  "ventas",
  "mi-tienda",
  "pedidos",
  "health",
  "iconos",
  "admin",
  "glase",
  "soporte",
  "ayuda",
  "docs",
  "www",
  "app",
]);

export type VistaTienda = "sitio" | "carta";

/** Enlace y vista de una ruta de tienda (`/<enlace>/` o `/<enlace>/carta/`), o null si no lo es. */
export function rutaDeTienda(ruta: string): { enlace: string; vista: VistaTienda } | null {
  const coincide = FORMATO.exec(ruta);
  const enlace = coincide?.[1];
  if (!enlace || enlace.length < 3 || enlace.length > 40 || RESERVADAS.has(enlace)) return null;
  return { enlace, vista: coincide[2] ? "carta" : "sitio" };
}

/** Enlace de tienda de una ruta, o null si no lo es. */
export function enlaceDeTienda(ruta: string): string | null {
  return rutaDeTienda(ruta)?.enlace ?? null;
}
