import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { ubicacionNoEncontrada } from "../dominio/errores";
import type { UbicacionesConsulta } from "./puertos";

/**
 * Comprueba que la ubicación sea del negocio y que el actor pueda operar en ella.
 * El empleado solo accede a las tiendas de sus sucursales; los almacenes son del administrador.
 * Si no puede, responde "no encontrada" para no revelar que existe.
 */
export async function verificarUbicacion(
  ubicaciones: UbicacionesConsulta,
  actor: ActorDeNegocio,
  ubicacionId: string,
) {
  const ubicacion = await ubicaciones.buscarUbicacion(actor.negocioId, ubicacionId);
  if (!ubicacion) throw ubicacionNoEncontrada();

  if (actor.rol === "EMPLEADO") {
    const esSuya = ubicacion.sucursalId !== null && actor.sucursalIds.includes(ubicacion.sucursalId);
    if (!esSuya) throw ubicacionNoEncontrada();
  }

  return ubicacion;
}
