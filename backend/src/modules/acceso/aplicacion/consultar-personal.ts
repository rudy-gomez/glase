import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { type Paginacion, paginar } from "../../../shared/http/paginacion";
import { turnoNoEncontrado } from "../dominio/errores";
import type { FiltroPersonal, TurnoRepository, UsuarioRepository } from "./puertos";

/** Consultas de personal y turnos (solo lectura, más la eliminación de un turno). */
export class ConsultarPersonal {
  constructor(
    private readonly usuarios: UsuarioRepository,
    private readonly turnos: TurnoRepository,
  ) {}

  async listar(negocioId: string, filtro: FiltroPersonal, paginacion: Paginacion) {
    const { datos, total } = await this.usuarios.listar(negocioId, filtro, paginacion);
    return paginar(datos, total, paginacion);
  }

  /** El empleado solo ve sus propios turnos; el administrador ve los de todo el negocio. */
  listarTurnos(actor: ActorDeNegocio, filtro: { desde: Date; hasta: Date; sucursalId?: string }) {
    return this.turnos.listar(actor.negocioId, {
      ...filtro,
      usuarioId: actor.rol === "EMPLEADO" ? actor.usuarioId : undefined,
    });
  }

  async eliminarTurno(negocioId: string, id: string): Promise<void> {
    const eliminado = await this.turnos.eliminar(negocioId, id);
    if (!eliminado) throw turnoNoEncontrado();
  }
}
