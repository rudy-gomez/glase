import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import type { Centimos } from "../../../shared/dominio/importe";
import { efectivoInsuficiente } from "../dominio/errores";
import { efectivoEsperado, formatoSoles, type MetodoPago } from "../dominio/sesion-caja";
import type { ContextoCaja, MovimientoCajaNuevo, SesionBloqueada } from "./puertos";

export interface ImportePorMetodo {
  metodo: MetodoPago;
  importe: Centimos;
}

/**
 * Lo que Ventas puede hacer con la caja **dentro de su propia transacción**:
 * bloquear la sesión del cajero, registrar el cobro y devolverlo al anular.
 */
export interface CajaParaVentas {
  sesionAbiertaDe(actor: ActorDeNegocio): Promise<SesionBloqueada | null>;
  registrarCobro(
    actor: ActorDeNegocio,
    sesionId: string,
    ventaId: string,
    pagos: ImportePorMetodo[],
    vuelto: Centimos,
  ): Promise<void>;
  registrarDevolucion(
    actor: ActorDeNegocio,
    sesion: SesionBloqueada,
    ventaId: string,
    devoluciones: ImportePorMetodo[],
    motivo: string,
  ): Promise<void>;
}

export function crearCajaParaVentas(tx: ContextoCaja): CajaParaVentas {
  return {
    sesionAbiertaDe: (actor) => tx.bloquearSesionAbiertaDe(actor.negocioId, actor.usuarioId),

    async registrarCobro(actor, sesionId, ventaId, pagos, vuelto) {
      const movimientos: MovimientoCajaNuevo[] = pagos.map((pago) => ({
        tipo: "COBRO",
        metodo: pago.metodo,
        importe: pago.importe,
        ventaId,
      }));

      if (vuelto > 0) {
        movimientos.push({ tipo: "VUELTO", metodo: "EFECTIVO", importe: -vuelto, ventaId });
      }

      await tx.registrarMovimientos(actor.negocioId, sesionId, actor.usuarioId, movimientos);
    },

    async registrarDevolucion(actor, sesion, ventaId, devoluciones, motivo) {
      // R10 (Ventas): el efectivo devuelto sale del cajón de quien anula; no puede faltar.
      const efectivo = devoluciones.find((d) => d.metodo === "EFECTIVO")?.importe ?? 0;
      const disponible = efectivoEsperado(sesion.fondoInicial, await tx.movimientos(sesion.id));
      if (efectivo > disponible) throw efectivoInsuficiente(formatoSoles(disponible));

      await tx.registrarMovimientos(
        actor.negocioId,
        sesion.id,
        actor.usuarioId,
        devoluciones
          .filter((devolucion) => devolucion.importe > 0)
          .map((devolucion) => ({
            tipo: "DEVOLUCION" as const,
            metodo: devolucion.metodo,
            importe: -devolucion.importe,
            ventaId,
            motivo,
          })),
      );
    },
  };
}
