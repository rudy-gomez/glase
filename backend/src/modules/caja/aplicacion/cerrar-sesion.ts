import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { sinPermiso } from "../../../shared/dominio/errores";
import { aCentimos } from "../../../shared/dominio/importe";
import { sesionNoAbierta, sesionNoEncontrada } from "../dominio/errores";
import { diferencia, efectivoEsperado } from "../dominio/sesion-caja";
import type { CajaRepository, SesionBloqueada, UnidadDeTrabajoCaja } from "./puertos";
import { vistaSesion } from "./vista-sesion";

/**
 * Comprueba que el actor pueda operar la sesión: el empleado solo la suya
 * (CA-06.8) y el administrador cualquiera de su negocio.
 */
export function verificarResponsable(actor: ActorDeNegocio, sesion: SesionBloqueada | null): SesionBloqueada {
  if (!sesion) throw sesionNoEncontrada();
  if (actor.rol === "EMPLEADO" && sesion.usuarioId !== actor.usuarioId) throw sinPermiso();
  if (!sesion.abierta) throw sesionNoAbierta();
  return sesion;
}

/** CA-06.7 y CA-06.8: cierra la sesión con el efectivo contado y guarda la diferencia. */
export class CerrarSesion {
  constructor(
    private readonly uow: UnidadDeTrabajoCaja,
    private readonly cajas: CajaRepository,
  ) {}

  async ejecutar(actor: ActorDeNegocio, sesionId: string, datos: { efectivoContado: number }) {
    const contado = aCentimos(datos.efectivoContado, { permitirCero: true });

    await this.uow.ejecutar(async (tx) => {
      // Bloquear la sesión impide que una venta o un retiro entre mientras se cierra.
      const sesion = verificarResponsable(actor, await tx.bloquearSesion(actor.negocioId, sesionId));

      const esperado = efectivoEsperado(sesion.fondoInicial, await tx.movimientos(sesion.id));

      await tx.cerrar(sesion.id, {
        cerradaPorId: actor.usuarioId,
        esperado,
        contado,
        diferencia: diferencia(contado, esperado),
      });
    });

    const sesion = await this.cajas.buscarSesion(actor.negocioId, sesionId);
    return vistaSesion(sesion!, await this.cajas.movimientosDe([sesionId]));
  }
}
