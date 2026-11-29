import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { paginar, type Paginacion } from "../../../shared/http/paginacion";
import { sesionNoEncontrada } from "../dominio/errores";
import type { CajaRepository, FiltroSesiones } from "./puertos";
import { vistaMovimiento, vistaSesion } from "./vista-sesion";

/** El empleado solo ve sus sucursales; el administrador, todas las de su negocio. */
const sucursalesVisibles = (actor: ActorDeNegocio, sucursalId?: string) => {
  if (actor.rol === "ADMIN") return sucursalId ? [sucursalId] : undefined;
  if (sucursalId) return actor.sucursalIds.includes(sucursalId) ? [sucursalId] : [];
  return actor.sucursalIds;
};

/** CA-06.6 y CA-06.9: cajas, sesión actual, historial y detalle. */
export class ConsultarCaja {
  constructor(private readonly cajas: CajaRepository) {}

  async cajasDisponibles(actor: ActorDeNegocio, sucursalId?: string) {
    return this.cajas.listarCajas(actor.negocioId, sucursalesVisibles(actor, sucursalId));
  }

  async sesionActual(actor: ActorDeNegocio) {
    const id = await this.cajas.sesionAbiertaDeUsuario(actor.negocioId, actor.usuarioId);
    if (!id) return null;

    const sesion = await this.cajas.buscarSesion(actor.negocioId, id);
    return vistaSesion(sesion!, await this.cajas.movimientosDe([id]));
  }

  async sesiones(
    actor: ActorDeNegocio,
    filtro: Omit<FiltroSesiones, "sucursalIds"> & { sucursalId?: string },
    paginacion: Paginacion,
  ) {
    const { sucursalId, ...resto } = filtro;

    // El empleado solo ve sus propias sesiones.
    const usuarioId = actor.rol === "EMPLEADO" ? actor.usuarioId : resto.usuarioId;

    const { datos, total } = await this.cajas.listarSesiones(
      actor.negocioId,
      { ...resto, usuarioId, sucursalIds: sucursalesVisibles(actor, sucursalId) },
      paginacion,
    );

    const movimientos = await this.cajas.movimientosDe(datos.map((sesion) => sesion.id));
    const vistas = datos.map((sesion) =>
      vistaSesion(
        sesion,
        movimientos.filter((m) => m.sesionId === sesion.id),
      ),
    );

    return paginar(vistas, total, paginacion);
  }

  async detalle(actor: ActorDeNegocio, id: string) {
    const sesion = await this.cajas.buscarSesion(actor.negocioId, id);
    if (!sesion || (actor.rol === "EMPLEADO" && sesion.responsable.id !== actor.usuarioId)) {
      throw sesionNoEncontrada();
    }

    const movimientos = await this.cajas.movimientosDe([id]);
    return { ...vistaSesion(sesion, movimientos), movimientos: movimientos.map(vistaMovimiento) };
  }
}
