/**
 * La tienda pública vive en glase.app/<enlace>/. Como la interfaz es estática,
 * esas rutas caen en la página «no encontrada», que muestra la tienda si el
 * enlace tiene el formato correcto y no es una página del sistema.
 */
const FORMATO = /^\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/;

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

/** Enlace de tienda de una ruta, o null si no lo es. */
export function enlaceDeTienda(ruta: string): string | null {
  const coincide = FORMATO.exec(ruta);
  const enlace = coincide?.[1];
  return enlace && enlace.length >= 3 && enlace.length <= 40 && !RESERVADAS.has(enlace) ? enlace : null;
}
