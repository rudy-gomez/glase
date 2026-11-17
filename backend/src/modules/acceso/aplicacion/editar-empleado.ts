import { recortar } from "../../../shared/dominio/texto";
import { empleadoNoEncontrado, sucursalesInvalidas } from "../dominio/errores";
import { esPermiso } from "../dominio/permisos";
import type { CambiosEmpleado, Empleado, SesionRepository, UsuarioRepository } from "./puertos";

/** Cambia nombre, permisos, sucursales o estado de un empleado del negocio. */
export class EditarEmpleado {
  constructor(
    private readonly usuarios: UsuarioRepository,
    private readonly sesiones: SesionRepository,
  ) {}

  async ejecutar(negocioId: string, id: string, cambios: CambiosEmpleado): Promise<Empleado> {
    const actual = await this.usuarios.buscarEmpleado(negocioId, id);
    if (!actual) throw empleadoNoEncontrado();

    const limpio: CambiosEmpleado = {
      nombre: cambios.nombre ? recortar(cambios.nombre) : undefined,
      activo: cambios.activo,
    };

    // Permisos y sucursales solo aplican a empleados; el administrador ya tiene todo.
    if (actual.rol === "EMPLEADO") {
      limpio.permisos = cambios.permisos?.filter(esPermiso);

      if (cambios.sucursalIds) {
        const ids = [...new Set(cambios.sucursalIds)];
        const validas = await this.usuarios.contarSucursalesActivas(negocioId, ids);

        if (ids.length === 0 || validas !== ids.length) {
          throw sucursalesInvalidas();
        }

        limpio.sucursalIds = ids;
      }
    }

    const empleado = await this.usuarios.actualizarEmpleado(negocioId, id, limpio);

    // Al desactivar a alguien, sus sesiones abiertas se cierran de inmediato.
    if (cambios.activo === false) {
      await this.sesiones.revocarDelUsuario(id);
    }

    return empleado;
  }
}
