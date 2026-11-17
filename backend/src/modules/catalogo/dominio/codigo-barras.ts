import { ErrorDominio } from "../../../shared/dominio/errores";

/**
 * R3: el código de barras es opcional. Se aceptan EAN-8, UPC-A, EAN-13 y GTIN-14
 * (8 a 14 dígitos). Espacios y guiones se quitan antes de validar.
 *
 * Devuelve null cuando el producto no tiene código (tortas, porciones, bocaditos).
 */
export function normalizarCodigoBarras(valor: string | null | undefined): string | null {
  if (valor === null || valor === undefined) return null;

  const limpio = valor.replace(/[\s-]/g, "");
  if (limpio === "") return null;

  if (!/^\d{8,14}$/.test(limpio)) {
    throw new ErrorDominio("REGLA", "CODIGO_INVALIDO", "El código de barras debe tener de 8 a 14 dígitos.");
  }

  return limpio;
}
