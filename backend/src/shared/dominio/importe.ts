import { ErrorDominio } from "./errores";

/**
 * Importes de dinero en céntimos enteros: S/ 12.30 → 1230.
 * Sumar céntimos es exacto; sumar soles con decimales no (0.1 + 0.2 = 0.30000000000000004).
 */
export type Centimos = number;

/** Importe máximo de una operación: S/ 1 000 000.00. */
const MAXIMO = 100_000_000;

export const aSoles = (centimos: Centimos): number => centimos / 100;

/**
 * Convierte soles a céntimos validando que tenga como máximo dos decimales.
 * `permitirCero` se usa para el fondo inicial y el efectivo contado.
 */
export function aCentimos(soles: number, { permitirCero = false } = {}): Centimos {
  const centimos = Math.round(soles * 100);

  const valido =
    Number.isFinite(soles) &&
    Math.abs(soles * 100 - centimos) < 1e-6 &&
    centimos <= MAXIMO &&
    (permitirCero ? centimos >= 0 : centimos > 0);

  if (!valido) {
    throw new ErrorDominio(
      "VALIDACION",
      "IMPORTE_INVALIDO",
      permitirCero
        ? "El importe debe ser 0 o mayor, con dos decimales como máximo."
        : "El importe debe ser mayor a 0, con dos decimales como máximo.",
    );
  }

  return centimos;
}

export const sumar = (importes: Centimos[]): Centimos => importes.reduce((total, importe) => total + importe, 0);
