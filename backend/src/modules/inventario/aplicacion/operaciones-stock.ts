import { randomUUID } from "node:crypto";
import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import {
  productoInactivo,
  productoNoEncontrado,
  vencimientoPasado,
  vencimientoRequerido,
} from "../dominio/errores";
import { diasEntre, fechaEnLima } from "../../../shared/dominio/fechas";
import { repartirFefo } from "../dominio/fefo";
import type {
  CatalogoConsulta,
  ContextoInventario,
  MovimientoDetalle,
  ProductoInventariable,
  TipoMovimiento,
} from "./puertos";

export interface ResultadoOperacion {
  operacionId: string;
  movimientos: MovimientoDetalle[];
}

/** Producto de la ubicación y activo; si no, la operación no procede. */
export async function productoOperable(
  catalogo: CatalogoConsulta,
  negocioId: string,
  productoId: string,
  ubicacionId: string,
): Promise<ProductoInventariable> {
  const producto = await catalogo.buscarProducto(negocioId, productoId);

  if (!producto || producto.ubicacionId !== ubicacionId) throw productoNoEncontrado();
  if (!producto.activo) throw productoInactivo();

  return producto;
}

/** CA-04.4: un perecible necesita vencimiento y este no puede estar en el pasado. */
export function vencimientoDeEntrada(
  producto: ProductoInventariable,
  vencimiento: string | undefined,
  ahora: Date,
): string | null {
  if (!producto.perecible) return vencimiento ?? null;
  if (!vencimiento) throw vencimientoRequerido();
  if (diasEntre(fechaEnLima(ahora), vencimiento) < 0) throw vencimientoPasado();

  return vencimiento;
}

/** Crea un lote nuevo y su movimiento de entrada. */
export async function aplicarEntrada(
  tx: ContextoInventario,
  actor: ActorDeNegocio,
  datos: {
    tipo: TipoMovimiento;
    productoId: string;
    ubicacionId: string;
    cantidad: number;
    vencimiento: string | null;
    codigoLote: string | null;
    motivo: string | null;
  },
): Promise<ResultadoOperacion> {
  const operacionId = randomUUID();

  const loteId = await tx.crearLote(actor.negocioId, {
    productoId: datos.productoId,
    ubicacionId: datos.ubicacionId,
    cantidad: datos.cantidad,
    vencimiento: datos.vencimiento,
    codigo: datos.codigoLote,
  });

  const movimientos = await tx.registrarMovimientos(actor.negocioId, operacionId, actor.usuarioId, [
    {
      tipo: datos.tipo,
      productoId: datos.productoId,
      ubicacionId: datos.ubicacionId,
      loteId,
      cantidad: datos.cantidad,
      motivo: datos.motivo,
    },
  ]);

  return { operacionId, movimientos };
}

/**
 * Bloquea los lotes, reparte la salida por FEFO y registra un movimiento por lote.
 * Debe ejecutarse dentro de la Unidad de Trabajo. Una venta pasa su propio id como
 * `operacionId` para que su anulación encuentre los lotes descontados.
 */
export async function aplicarSalida(
  tx: ContextoInventario,
  actor: ActorDeNegocio,
  datos: {
    tipo: TipoMovimiento;
    productoId: string;
    ubicacionId: string;
    cantidad: number;
    motivo: string | null;
  },
  ahora: Date,
  operacionId: string = randomUUID(),
): Promise<ResultadoOperacion> {
  const lotes = await tx.bloquearLotes(actor.negocioId, datos.productoId, datos.ubicacionId);
  const descuentos = repartirFefo(lotes, datos.cantidad, fechaEnLima(ahora));

  for (const descuento of descuentos) {
    await tx.descontar(descuento.loteId, descuento.cantidad);
  }

  const movimientos = await tx.registrarMovimientos(
    actor.negocioId,
    operacionId,
    actor.usuarioId,
    descuentos.map((descuento) => ({
      tipo: datos.tipo,
      productoId: datos.productoId,
      ubicacionId: datos.ubicacionId,
      loteId: descuento.loteId,
      cantidad: -descuento.cantidad,
      motivo: datos.motivo,
    })),
  );

  return { operacionId, movimientos };
}
