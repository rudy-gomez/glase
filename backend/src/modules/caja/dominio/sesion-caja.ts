import { ErrorDominio } from "../../../shared/dominio/errores";
import { type Centimos, aSoles, sumar } from "../../../shared/dominio/importe";

export const METODOS_PAGO = ["EFECTIVO", "TARJETA", "YAPE", "PLIN", "TRANSFERENCIA", "OTRO"] as const;
export type MetodoPago = (typeof METODOS_PAGO)[number];

export type TipoMovimientoCaja = "COBRO" | "VUELTO" | "RETIRO" | "ENTREGA" | "DEVOLUCION";

/** Movimiento de caja con signo: positivo entra, negativo sale. */
export interface MovimientoImporte {
  tipo: TipoMovimientoCaja;
  metodo: MetodoPago;
  importe: Centimos;
}

export interface ResumenSesion {
  porMetodo: { metodo: MetodoPago; cobros: Centimos; devoluciones: Centimos }[];
  vuelto: Centimos;
  retiros: Centimos;
  efectivoEsperado: Centimos;
}

/** Efectivo que debería haber: fondo + todo lo que entró y salió en efectivo. */
export function efectivoEsperado(fondoInicial: Centimos, movimientos: MovimientoImporte[]): Centimos {
  return fondoInicial + sumar(movimientos.filter((m) => m.metodo === "EFECTIVO").map((m) => m.importe));
}

/** CA-06.6: cobros y devoluciones por método, vuelto entregado, retiros y efectivo esperado. */
export function resumirSesion(fondoInicial: Centimos, movimientos: MovimientoImporte[]): ResumenSesion {
  const porMetodo = METODOS_PAGO.map((metodo) => {
    const delMetodo = movimientos.filter((m) => m.metodo === metodo);
    return {
      metodo,
      cobros: sumar(delMetodo.filter((m) => m.tipo === "COBRO").map((m) => m.importe)),
      devoluciones: 0 - sumar(delMetodo.filter((m) => m.tipo === "DEVOLUCION").map((m) => m.importe)),
    };
  }).filter((total) => total.cobros !== 0 || total.devoluciones !== 0);

  // "0 -" y no "-": así una suma vacía da 0 y no -0.
  const salidas = (tipos: TipoMovimientoCaja[]) =>
    0 - sumar(movimientos.filter((m) => tipos.includes(m.tipo)).map((m) => m.importe));

  return {
    porMetodo,
    vuelto: salidas(["VUELTO"]),
    retiros: salidas(["RETIRO", "ENTREGA"]),
    efectivoEsperado: efectivoEsperado(fondoInicial, movimientos),
  };
}

/** R7: la diferencia se calcula al cerrar. Positiva es sobrante; negativa, faltante. */
export function diferencia(contado: Centimos, esperado: Centimos): Centimos {
  return contado - esperado;
}

/** No se puede sacar más efectivo del que hay (CA-07.2). */
export function puedeRetirar(importe: Centimos, esperado: Centimos): boolean {
  return importe <= esperado;
}

export const formatoSoles = (centimos: Centimos) => aSoles(centimos).toFixed(2);

/** R4: textos obligatorios con largo mínimo y máximo. */
export function validarTexto(valor: string, campo: string, minimo: number, maximo: number): string {
  const limpio = valor.trim().replace(/\s+/g, " ");

  if (limpio.length < minimo || limpio.length > maximo) {
    throw new ErrorDominio(
      "VALIDACION",
      `${campo.toUpperCase()}_INVALIDO`,
      `El ${campo} debe tener entre ${minimo} y ${maximo} caracteres.`,
    );
  }

  return limpio;
}
