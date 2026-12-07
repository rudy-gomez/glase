/**
 * Personalización del sitio público de la tienda. Cada pastelería elige su
 * estilo, su titular, el producto de la portada, sus destacados y qué secciones
 * muestra. Lo que falte o no sea válido toma el valor por defecto.
 */

export const ESTILOS_SITIO = ["clasico", "moderno", "artesanal"] as const;
export type EstiloSitio = (typeof ESTILOS_SITIO)[number];

/** Diseños de la primera sección: la bandeja que gira o la vitrina con arco. */
export const PORTADAS_SITIO = ["bandeja", "vitrina"] as const;
export type PortadaSitio = (typeof PORTADAS_SITIO)[number];

export const SECCIONES_SITIO = ["favoritos", "carta", "ver3d", "galeria", "comoPedir", "visitanos"] as const;
export type SeccionSitio = (typeof SECCIONES_SITIO)[number];

/** Máximo de productos destacados que se eligen a mano. */
export const MAX_DESTACADOS = 8;

export interface SitioTienda {
  estilo: EstiloSitio;
  portada: PortadaSitio;
  /** Frase grande de la portada; sin ella se usa el nombre del negocio. */
  titular: string | null;
  /** Producto de la portada; sin él se usa el de mayor precio con foto. */
  estrellaId: string | null;
  /** Productos de «Nuestros favoritos», en orden; vacío = los de mayor precio con foto. */
  destacados: string[];
  secciones: Record<SeccionSitio, boolean>;
}

export const SITIO_POR_DEFECTO: SitioTienda = {
  estilo: "clasico",
  portada: "bandeja",
  titular: null,
  estrellaId: null,
  destacados: [],
  secciones: { favoritos: true, carta: true, ver3d: true, galeria: true, comoPedir: true, visitanos: true },
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lee lo guardado (JSON libre) y devuelve un sitio completo y válido. */
export function normalizarSitio(valor: unknown): SitioTienda {
  const datos = (valor && typeof valor === "object" ? valor : {}) as Record<string, unknown>;
  const secciones = (datos.secciones && typeof datos.secciones === "object" ? datos.secciones : {}) as Record<
    string,
    unknown
  >;
  const titular = typeof datos.titular === "string" ? datos.titular.trim().slice(0, 80) : "";
  const destacados = Array.isArray(datos.destacados)
    ? [...new Set(datos.destacados.filter((id): id is string => typeof id === "string" && UUID.test(id)))]
    : [];

  return {
    estilo: ESTILOS_SITIO.includes(datos.estilo as EstiloSitio)
      ? (datos.estilo as EstiloSitio)
      : SITIO_POR_DEFECTO.estilo,
    portada: PORTADAS_SITIO.includes(datos.portada as PortadaSitio)
      ? (datos.portada as PortadaSitio)
      : SITIO_POR_DEFECTO.portada,
    titular: titular || null,
    estrellaId: typeof datos.estrellaId === "string" && UUID.test(datos.estrellaId) ? datos.estrellaId : null,
    destacados: destacados.slice(0, MAX_DESTACADOS),
    secciones: Object.fromEntries(
      SECCIONES_SITIO.map((s) => [s, typeof secciones[s] === "boolean" ? secciones[s] : true]),
    ) as Record<SeccionSitio, boolean>,
  };
}
