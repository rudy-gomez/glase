/**
 * Galería del producto: fotos que acompañan a la principal en la carta.
 * Cada foto se nombra por una referencia corta (la marca de tiempo de su
 * clave), que no cambia aunque se quiten otras.
 */

export const MAX_FOTOS_GALERIA = 4;

const REFERENCIA = /-galeria-(\d+)\.[a-z]+$/;

export function claveDeGaleria(negocioId: string, productoId: string, extension: string, ahora = Date.now()) {
  return `${negocioId}/${productoId}-galeria-${ahora}.${extension}`;
}

/** Referencia pública de una clave de la galería («1733550000000»). */
export function referenciaDe(clave: string): string {
  return REFERENCIA.exec(clave)?.[1] ?? clave;
}

export function claveDeReferencia(claves: string[], referencia: string): string | null {
  return claves.find((clave) => referenciaDe(clave) === referencia) ?? null;
}
