import { type Centimos, sumar } from "../../../shared/dominio/importe";
import { ErrorDominio } from "../../../shared/dominio/errores";
import { pagoExcedido, pagoInsuficiente, productoRepetido } from "./errores";

export type MetodoPago = "EFECTIVO" | "TARJETA" | "YAPE" | "PLIN" | "TRANSFERENCIA" | "OTRO";

export interface LineaPedida {
  productoId: string;
  cantidad: number;
}

export interface LineaValorizada extends LineaPedida {
  nombre: string;
  precioUnitario: Centimos;
  subtotal: Centimos;
}

export interface Pago {
  metodo: MetodoPago;
  importe: Centimos;
}

/** Máximo de unidades de un producto en una sola venta. */
const MAXIMO_POR_LINEA = 10_000;

/** R1: cantidades enteras mayores a 0 y cada producto una sola vez. */
export function validarLineas(lineas: LineaPedida[]): void {
  if (lineas.length === 0) {
    throw new ErrorDominio("VALIDACION", "VENTA_VACIA", "Agrega al menos un producto.");
  }

  for (const linea of lineas) {
    if (!Number.isInteger(linea.cantidad) || linea.cantidad < 1 || linea.cantidad > MAXIMO_POR_LINEA) {
      throw new ErrorDominio("VALIDACION", "CANTIDAD_INVALIDA", "Las cantidades deben ser enteros mayores a 0.");
    }
  }

  if (new Set(lineas.map((linea) => linea.productoId)).size !== lineas.length) {
    throw productoRepetido();
  }
}

/** R2: el precio viene del catálogo; la línea guarda nombre y precio del momento. */
export function valorizar(linea: LineaPedida, producto: { nombre: string; precio: Centimos }): LineaValorizada {
  return {
    ...linea,
    nombre: producto.nombre,
    precioUnitario: producto.precio,
    subtotal: producto.precio * linea.cantidad,
  };
}

export const totalDe = (lineas: LineaValorizada[]): Centimos => sumar(lineas.map((linea) => linea.subtotal));

/**
 * R8: los pagos deben cubrir el total; solo el efectivo puede excederlo
 * y ese exceso es el vuelto (CA-06.14, CA-06.15).
 */
export function liquidarPagos(total: Centimos, pagos: Pago[]): { vuelto: Centimos } {
  const pagado = sumar(pagos.map((pago) => pago.importe));
  if (pagado < total) throw pagoInsuficiente(((total - pagado) / 100).toFixed(2));

  const noEfectivo = sumar(pagos.filter((pago) => pago.metodo !== "EFECTIVO").map((pago) => pago.importe));
  if (noEfectivo > total) throw pagoExcedido();

  return { vuelto: pagado - total };
}

/** Une pagos del mismo método: dos pagos en efectivo se registran como uno. */
export function agruparPagos(pagos: Pago[]): Pago[] {
  const porMetodo = new Map<MetodoPago, Centimos>();
  for (const pago of pagos) porMetodo.set(pago.metodo, (porMetodo.get(pago.metodo) ?? 0) + pago.importe);
  return [...porMetodo].map(([metodo, importe]) => ({ metodo, importe }));
}

/**
 * R10: al anular se devuelve lo que realmente quedó en caja por cada método:
 * en efectivo, lo pagado menos el vuelto entregado.
 */
export function devolucionesDe(pagos: Pago[], vuelto: Centimos): Pago[] {
  return agruparPagos(pagos)
    .map((pago) => (pago.metodo === "EFECTIVO" ? { ...pago, importe: pago.importe - vuelto } : pago))
    .filter((pago) => pago.importe > 0);
}
