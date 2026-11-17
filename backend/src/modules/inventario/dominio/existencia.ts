import { ErrorDominio } from "../../../shared/dominio/errores";

export type EstadoExistencia = "NORMAL" | "BAJO_MINIMO" | "AGOTADO";

/** CA-04.1 y CA-04.2: estado según lo disponible para venta y el stock mínimo. */
export function estadoExistencia(disponible: number, stockMinimo: number): EstadoExistencia {
  if (disponible <= 0) return "AGOTADO";
  if (disponible < stockMinimo) return "BAJO_MINIMO";
  return "NORMAL";
}

/** R1: cantidades enteras y mayores a 0. */
export function validarCantidad(cantidad: number): void {
  if (!Number.isInteger(cantidad) || cantidad <= 0) {
    throw new ErrorDominio("REGLA", "CANTIDAD_INVALIDA", "La cantidad debe ser un número entero mayor a 0.");
  }
}

/** R4: merma, ajuste y baja exigen un motivo claro. */
export function validarMotivo(motivo: string | undefined): string {
  const limpio = motivo?.trim() ?? "";

  if (limpio.length < 3 || limpio.length > 120) {
    throw new ErrorDominio("REGLA", "MOTIVO_REQUERIDO", "Indica el motivo (de 3 a 120 caracteres).");
  }

  return limpio;
}
