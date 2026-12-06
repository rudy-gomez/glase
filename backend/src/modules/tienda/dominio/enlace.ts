/**
 * Enlace público de la tienda: glase.app/<enlace>. Es único entre todos los negocios
 * y no puede chocar con las páginas del sistema.
 */
const FORMATO = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const ENLACES_RESERVADOS = new Set([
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

export function esEnlaceValido(enlace: string): boolean {
  return enlace.length >= 3 && enlace.length <= 40 && FORMATO.test(enlace) && !ENLACES_RESERVADOS.has(enlace);
}

/** Sugerencia a partir del nombre del negocio: «Pastelería Dulce Ayacucho» → «pasteleria-dulce-ayacucho». */
export function sugerirEnlace(nombre: string): string {
  const base = nombre
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");

  return esEnlaceValido(base) ? base : `tienda-${base || "glase"}`.slice(0, 40).replace(/-+$/g, "");
}
