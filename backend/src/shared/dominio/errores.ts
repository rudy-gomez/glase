/**
 * Error del negocio. El dominio no conoce HTTP: solo indica el tipo de falla
 * y la capa de presentación decide el código de estado.
 */
export type TipoError =
  | "VALIDACION"
  | "NO_AUTENTICADO"
  | "SIN_PERMISO"
  | "NO_ENCONTRADO"
  | "CONFLICTO"
  | "REGLA"
  | "LIMITE_INTENTOS";

export class ErrorDominio extends Error {
  constructor(
    readonly tipo: TipoError,
    readonly codigo: string,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDominio";
  }
}

export const noEncontrado = (codigo: string, mensaje: string) =>
  new ErrorDominio("NO_ENCONTRADO", codigo, mensaje);

export const conflicto = (codigo: string, mensaje: string) => new ErrorDominio("CONFLICTO", codigo, mensaje);

export const reglaIncumplida = (codigo: string, mensaje: string) =>
  new ErrorDominio("REGLA", codigo, mensaje);

export const sinPermiso = (mensaje = "No tienes permiso para esta operación.") =>
  new ErrorDominio("SIN_PERMISO", "SIN_PERMISO", mensaje);
