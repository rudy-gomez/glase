import { reglaIncumplida } from "../../../shared/dominio/errores";
import { diasEntre, sumarDias } from "../../../shared/dominio/fechas";

/** Máximo de días de un reporte (un año, incluido el bisiesto). */
const MAXIMO_DIAS = 366;

export interface Periodo {
  /** Fechas de Lima "AAAA-MM-DD", ambas inclusive (R2). */
  desde: string;
  hasta: string;
}

/** R1: desde ≤ hasta y como máximo 366 días. */
export function validarPeriodo(periodo: Periodo): Periodo {
  const dias = diasEntre(periodo.desde, periodo.hasta);

  if (dias < 0 || dias >= MAXIMO_DIAS) {
    throw reglaIncumplida(
      "PERIODO_INVALIDO",
      "Elige un periodo válido: la fecha inicial no puede ser posterior y el rango no puede superar un año.",
    );
  }

  return periodo;
}

/** Todos los días del periodo, para mostrar en 0 los días sin ventas (CA-08.2). */
export function diasDelPeriodo({ desde, hasta }: Periodo): string[] {
  return Array.from({ length: diasEntre(desde, hasta) + 1 }, (_, i) => sumarDias(desde, i));
}
