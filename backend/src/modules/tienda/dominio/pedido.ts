/** Minutos que dura el permiso para pedir después de escanear el QR de la mesa. */
export const MINUTOS_PASE = 15;
/** Un pedido que nadie atiende en este tiempo vence solo, sin dejar rastro en caja ni stock. */
export const MINUTOS_PEDIDO = 15;
/** Varias personas de una mesa pueden pedir, pero con un tope contra el abuso. */
export const MAXIMO_PENDIENTES_POR_MESA = 3;

export type EstadoPedido = "PENDIENTE" | "ATENDIDO" | "DESCARTADO";
export type EstadoVisible = EstadoPedido | "VENCIDO";

/** El vencimiento se deduce de la hora: no hace falta un proceso que lo marque. */
export function estadoVisible(estado: EstadoPedido, venceEn: Date, ahora: Date): EstadoVisible {
  return estado === "PENDIENTE" && venceEn <= ahora ? "VENCIDO" : estado;
}

export const sumarMinutos = (instante: Date, minutos: number) =>
  new Date(instante.getTime() + minutos * 60_000);

/** Junta las líneas repetidas del mismo producto. */
export function agruparLineas(lineas: { productoId: string; cantidad: number }[]) {
  const porProducto = new Map<string, number>();
  for (const linea of lineas) {
    porProducto.set(linea.productoId, (porProducto.get(linea.productoId) ?? 0) + linea.cantidad);
  }
  return [...porProducto].map(([productoId, cantidad]) => ({ productoId, cantidad }));
}
