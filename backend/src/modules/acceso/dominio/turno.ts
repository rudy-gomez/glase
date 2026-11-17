import { ErrorDominio } from "../../../shared/dominio/errores";

const DURACION_MAXIMA_HORAS = 16;

export interface Intervalo {
  inicio: Date;
  fin: Date;
}

/** CA-02.8: el fin debe ser posterior al inicio y el turno no puede pasar de 16 horas. */
export function validarTurno({ inicio, fin }: Intervalo): void {
  const horas = (fin.getTime() - inicio.getTime()) / 3_600_000;

  if (horas <= 0 || horas > DURACION_MAXIMA_HORAS) {
    throw new ErrorDominio(
      "REGLA",
      "TURNO_INVALIDO",
      `El turno debe terminar después de iniciar y durar como máximo ${DURACION_MAXIMA_HORAS} horas.`,
    );
  }
}

/** Dos turnos se cruzan si uno empieza antes de que el otro termine. Tocarse no es cruzarse. */
export function seCruzan(a: Intervalo, b: Intervalo): boolean {
  return a.inicio < b.fin && b.inicio < a.fin;
}
