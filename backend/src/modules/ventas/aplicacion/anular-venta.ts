import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { ErrorDominio } from "../../../shared/dominio/errores";
import { sesionNoAbierta, ventaNoEncontrada, ventaYaAnulada } from "../dominio/errores";
import { devolucionesDe } from "../dominio/venta";
import type { UnidadDeTrabajoVenta, VentaRepository } from "./puertos";

export interface DatosAnulacion {
  motivo: string;
  destino: "REINGRESO" | "MERMA";
}

/** R9: motivo obligatorio de 3 a 120 caracteres. */
function validarMotivo(motivo: string): string {
  const limpio = motivo.trim().replace(/\s+/g, " ");
  if (limpio.length < 3 || limpio.length > 120) {
    throw new ErrorDominio("VALIDACION", "MOTIVO_INVALIDO", "El motivo debe tener entre 3 y 120 caracteres.");
  }
  return limpio;
}

/**
 * CA-10.1 a CA-10.4: anula la venta completa, devuelve el cobro en la caja
 * de quien anula y, si corresponde, repone las unidades en sus lotes originales.
 */
export class AnularVenta {
  constructor(
    private readonly uow: UnidadDeTrabajoVenta,
    private readonly ventas: VentaRepository,
  ) {}

  async ejecutar(actor: ActorDeNegocio, ventaId: string, datos: DatosAnulacion) {
    const motivo = validarMotivo(datos.motivo);

    await this.uow.ejecutar(async (tx) => {
      // FOR UPDATE: dos anulaciones simultáneas de la misma venta no devuelven dos veces.
      const venta = await tx.ventas.bloquear(actor.negocioId, ventaId);
      if (!venta || (actor.rol === "EMPLEADO" && !actor.sucursalIds.includes(venta.sucursalId))) {
        throw ventaNoEncontrada();
      }
      if (venta.estado === "ANULADA") throw ventaYaAnulada();

      const sesion = await tx.caja.sesionAbiertaDe(actor);
      if (!sesion) throw sesionNoAbierta();

      if (datos.destino === "REINGRESO") {
        await tx.stock.reingresoPorAnulacion(actor, venta.id, motivo);
      }

      await tx.caja.registrarDevolucion(actor, sesion, venta.id, devolucionesDe(venta.pagos, venta.vuelto), motivo);
      await tx.ventas.marcarAnulada(venta.id, { anuladaPorId: actor.usuarioId, motivo, destino: datos.destino });
    });

    return (await this.ventas.detalle(actor.negocioId, ventaId))!;
  }
}
