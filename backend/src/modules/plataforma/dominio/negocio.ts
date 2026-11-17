import { reglaIncumplida } from "../../../shared/dominio/errores";

export const LIMITES = {
  sucursales: { minimo: 1, maximo: 50 },
  usuarios: { minimo: 1, maximo: 500 },
} as const;

export type EstadoNegocio = "ACTIVO" | "SUSPENDIDO";

/** R2: comprueba que el negocio pueda registrar otra sucursal. */
export function verificarCupoDeSucursales(registradas: number, limite: number): void {
  if (registradas >= limite) {
    throw reglaIncumplida("LIMITE_SUCURSALES", `El negocio alcanzó su límite de ${limite} sucursales.`);
  }
}

/** Un límite nuevo no puede quedar por debajo de lo que el negocio ya tiene registrado. */
export function verificarNuevoLimite(
  nuevo: number,
  registrados: number,
  recurso: "sucursales" | "usuarios",
): void {
  const { minimo, maximo } = LIMITES[recurso];

  if (nuevo < minimo || nuevo > maximo) {
    throw reglaIncumplida(
      "LIMITE_INVALIDO",
      `El límite de ${recurso} debe estar entre ${minimo} y ${maximo}.`,
    );
  }

  if (nuevo < registrados) {
    throw reglaIncumplida(
      "LIMITE_INVALIDO",
      `El negocio ya tiene ${registrados} ${recurso}; el límite no puede ser menor.`,
    );
  }
}

/** La ubicación de tienda toma el nombre de su sucursal (R3). */
export function nombreDeTienda(nombreSucursal: string): string {
  return `Tienda ${nombreSucursal}`;
}
