import { empleadoNoEncontrado, sucursalNoAsignada, turnoCruzado } from "../dominio/errores";
import { seCruzan, validarTurno } from "../dominio/turno";
import type { TurnoDetalle, TurnoRepository, UsuarioRepository } from "./puertos";

interface DatosTurno {
  negocioId: string;
  usuarioId: string;
  sucursalId: string;
  inicio: Date;
  fin: Date;
}

/** CA-02.7 y CA-02.8: programa un turno sin cruces y en una sucursal asignada. */
export class ProgramarTurno {
  constructor(
    private readonly usuarios: UsuarioRepository,
    private readonly turnos: TurnoRepository,
  ) {}

  async ejecutar(datos: DatosTurno): Promise<TurnoDetalle> {
    validarTurno(datos);

    const empleado = await this.usuarios.buscarEmpleado(datos.negocioId, datos.usuarioId);
    if (!empleado || !empleado.activo) throw empleadoNoEncontrado();

    // R6: el turno debe ser en una de sus sucursales (el administrador no necesita turno).
    const asignada = empleado.sucursales.some((sucursal) => sucursal.id === datos.sucursalId);
    if (empleado.rol === "EMPLEADO" && !asignada) {
      throw sucursalNoAsignada();
    }

    const cercanos = await this.turnos.delEmpleadoEntre(datos.usuarioId, datos.inicio, datos.fin);
    if (cercanos.some((turno) => seCruzan(turno, datos))) {
      throw turnoCruzado();
    }

    return this.turnos.crear(datos);
  }
}
