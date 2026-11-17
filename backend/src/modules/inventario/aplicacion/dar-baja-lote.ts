import { randomUUID } from "node:crypto";
import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { validarMotivo } from "../dominio/existencia";
import { loteNoEncontrado, loteNoVencido, loteSinSaldo } from "../dominio/errores";
import { fechaEnLima } from "../../../shared/dominio/fechas";
import { estaVencido } from "../dominio/lote";
import { verificarUbicacion } from "./acceso-ubicacion";
import type { UbicacionesConsulta, UnidadDeTrabajoInventario } from "./puertos";

/** CA-13.3: retira todo el saldo de un lote vencido y deja el movimiento de baja. */
export class DarBajaLote {
  constructor(
    private readonly uow: UnidadDeTrabajoInventario,
    private readonly ubicaciones: UbicacionesConsulta,
  ) {}

  async ejecutar(actor: ActorDeNegocio, loteId: string, motivoIngresado: string, ahora = new Date()) {
    const motivo = validarMotivo(motivoIngresado);

    return this.uow.ejecutar(async (tx) => {
      const lote = await tx.bloquearLote(actor.negocioId, loteId);
      if (!lote) throw loteNoEncontrado();

      await verificarUbicacion(this.ubicaciones, actor, lote.ubicacionId);

      if (lote.cantidad === 0) throw loteSinSaldo();
      if (!estaVencido(lote.vencimiento, fechaEnLima(ahora))) throw loteNoVencido();

      const operacionId = randomUUID();
      await tx.descontar(lote.id, lote.cantidad);

      const movimientos = await tx.registrarMovimientos(actor.negocioId, operacionId, actor.usuarioId, [
        {
          tipo: "BAJA_VENCIMIENTO",
          productoId: lote.productoId,
          ubicacionId: lote.ubicacionId,
          loteId: lote.id,
          cantidad: -lote.cantidad,
          motivo,
        },
      ]);

      return { operacionId, movimientos };
    });
  }
}
