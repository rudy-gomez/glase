import { ErrorDominio } from "../../../shared/dominio/errores";
import { diasEntre, sumarDias, sumarMeses } from "../../../shared/dominio/fechas";
import type { EstadoNegocio } from "./negocio";

export type EstadoSuscripcion = "ACTIVA" | "POR_VENCER" | "VENCIDA" | "SUSPENDIDA" | "SIN_PLAN";

/** Días antes del vencimiento en que el negocio pasa a "por vencer". */
export const DIAS_AVISO_RENOVACION = 7;

export const METODOS_PAGO = ["EFECTIVO", "TRANSFERENCIA", "YAPE", "PLIN", "TARJETA", "OTRO"] as const;
export type MetodoPago = (typeof METODOS_PAGO)[number];

/**
 * R7: estado de la suscripción a partir del estado del negocio y su fecha de vencimiento.
 * La suspensión manual pesa más que las fechas; una suscripción vencida no bloquea
 * el acceso por sí sola: el superadministrador decide si suspende.
 */
export function estadoSuscripcion(
  estadoNegocio: EstadoNegocio,
  vence: string | null,
  hoy: string,
): { estado: EstadoSuscripcion; diasRestantes: number | null } {
  if (estadoNegocio === "SUSPENDIDO") {
    return { estado: "SUSPENDIDA", diasRestantes: vence ? diasEntre(hoy, vence) : null };
  }

  if (!vence) return { estado: "SIN_PLAN", diasRestantes: null };

  const dias = diasEntre(hoy, vence);

  if (dias < 0) return { estado: "VENCIDA", diasRestantes: dias };
  if (dias <= DIAS_AVISO_RENOVACION) return { estado: "POR_VENCER", diasRestantes: dias };
  return { estado: "ACTIVA", diasRestantes: dias };
}

/**
 * R8: periodo que cubre un pago.
 * Si la suscripción sigue vigente, el pago empieza al día siguiente del vencimiento
 * (renovación anticipada sin perder días); si ya venció, empieza el día del pago.
 */
export function periodoDelPago(
  venceActual: string | null,
  fechaPago: string,
  meses: number,
): { desde: string; hasta: string } {
  if (!Number.isInteger(meses) || meses < 1 || meses > 24) {
    throw new ErrorDominio("REGLA", "MESES_INVALIDOS", "Un pago cubre de 1 a 24 meses.");
  }

  const desde = venceActual && venceActual >= fechaPago ? sumarDias(venceActual, 1) : fechaPago;
  const hasta = sumarDias(sumarMeses(desde, meses), -1);

  return { desde, hasta };
}

/** R9: el monto se registra en soles con 2 decimales y no puede ser negativo. */
export function validarMonto(monto: number): number {
  const centimos = Math.round(monto * 100);

  if (!Number.isFinite(monto) || monto < 0 || Math.abs(monto * 100 - centimos) > 1e-6) {
    throw new ErrorDominio("REGLA", "MONTO_INVALIDO", "El monto debe ser 0 o más, con hasta 2 decimales.");
  }

  return centimos / 100;
}
