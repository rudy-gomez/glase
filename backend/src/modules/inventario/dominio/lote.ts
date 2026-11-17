import { diasEntre } from "../../../shared/dominio/fechas";

export type EstadoLote = "VIGENTE" | "POR_VENCER" | "VENCIDO" | "SIN_VENCIMIENTO";

/** Días de anticipación con que se avisa un vencimiento. */
export const DIAS_AVISO = 3;

/**
 * R7: un lote vence al terminar el día de su fecha.
 * El mismo día de vencimiento todavía se puede vender, pero se marca "por vencer".
 */
export function estadoLote(vencimiento: string | null, hoy: string, diasAviso = DIAS_AVISO): EstadoLote {
  if (vencimiento === null) return "SIN_VENCIMIENTO";

  const dias = diasEntre(hoy, vencimiento);

  if (dias < 0) return "VENCIDO";
  if (dias <= diasAviso) return "POR_VENCER";
  return "VIGENTE";
}

export function estaVencido(vencimiento: string | null, hoy: string): boolean {
  return estadoLote(vencimiento, hoy) === "VENCIDO";
}
