import { randomUUID } from "node:crypto";
import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { aplicarSalida } from "./operaciones-stock";
import type { ContextoInventario } from "./puertos";

/**
 * Lo que Ventas puede hacer con el stock **dentro de su propia transacción**:
 * descontar por FEFO al vender y devolver a los mismos lotes al anular.
 */
export interface StockParaVentas {
  salidaPorVenta(
    actor: ActorDeNegocio,
    datos: { ventaId: string; productoId: string; ubicacionId: string; cantidad: number },
    ahora: Date,
  ): Promise<void>;
  reingresoPorAnulacion(actor: ActorDeNegocio, ventaId: string, motivo: string): Promise<void>;
}

export function crearStockParaVentas(tx: ContextoInventario): StockParaVentas {
  return {
    async salidaPorVenta(actor, { ventaId, ...datos }, ahora) {
      // R3 y R4 (Ventas): lotes bloqueados, sin vencidos y primero el que vence antes.
      await aplicarSalida(tx, actor, { tipo: "VENTA", ...datos, motivo: null }, ahora, ventaId);
    },

    async reingresoPorAnulacion(actor, ventaId, motivo) {
      const vendidos = await tx.movimientosDeOperacion(actor.negocioId, ventaId, "VENTA");

      for (const movimiento of vendidos) {
        // Los movimientos de venta son negativos: se repone la misma cantidad al mismo lote.
        await tx.reponer(movimiento.loteId, -movimiento.cantidad);
      }

      await tx.registrarMovimientos(
        actor.negocioId,
        randomUUID(),
        actor.usuarioId,
        vendidos.map((movimiento) => ({
          tipo: "ANULACION_VENTA",
          productoId: movimiento.productoId,
          ubicacionId: movimiento.ubicacionId,
          loteId: movimiento.loteId,
          cantidad: -movimiento.cantidad,
          motivo,
        })),
      );
    },
  };
}
