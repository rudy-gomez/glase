import { stockInsuficiente } from "./errores";
import { estaVencido } from "./lote";

export interface LoteConSaldo {
  id: string;
  vencimiento: string | null;
  cantidad: number;
  creadoEn: Date;
}

export interface Descuento {
  loteId: string;
  cantidad: number;
}

/**
 * R3 · FEFO (First Expired, First Out): reparte una salida entre los lotes,
 * empezando por el que vence antes. Los lotes sin fecha van al final
 * y los vencidos no se usan (se dan de baja por separado).
 */
export function repartirFefo(lotes: LoteConSaldo[], cantidad: number, hoy: string): Descuento[] {
  const aptos = lotes
    .filter((lote) => lote.cantidad > 0 && !estaVencido(lote.vencimiento, hoy))
    .sort(compararFefo);

  const disponible = aptos.reduce((total, lote) => total + lote.cantidad, 0);
  if (disponible < cantidad) {
    throw stockInsuficiente(disponible);
  }

  const descuentos: Descuento[] = [];
  let pendiente = cantidad;

  for (const lote of aptos) {
    if (pendiente === 0) break;

    const tomar = Math.min(lote.cantidad, pendiente);
    descuentos.push({ loteId: lote.id, cantidad: tomar });
    pendiente -= tomar;
  }

  return descuentos;
}

function compararFefo(a: LoteConSaldo, b: LoteConSaldo): number {
  if (a.vencimiento !== b.vencimiento) {
    if (a.vencimiento === null) return 1;
    if (b.vencimiento === null) return -1;
    return a.vencimiento < b.vencimiento ? -1 : 1;
  }

  // Misma fecha: primero el que ingresó antes.
  return a.creadoEn.getTime() - b.creadoEn.getTime();
}
