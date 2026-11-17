import { empleadoNoEncontrado } from "../dominio/errores";
import { generarCredencialTemporal } from "../dominio/password";
import type { Hasher, SesionRepository, UsuarioRepository } from "./puertos";

/** CA-02.6: emite una credencial temporal nueva y cierra todas las sesiones del empleado. */
export class RestablecerAcceso {
  constructor(
    private readonly usuarios: UsuarioRepository,
    private readonly sesiones: SesionRepository,
    private readonly hasher: Hasher,
  ) {}

  async ejecutar(negocioId: string, id: string): Promise<{ credencialTemporal: string }> {
    const empleado = await this.usuarios.buscarEmpleado(negocioId, id);
    if (!empleado) throw empleadoNoEncontrado();

    const credencialTemporal = generarCredencialTemporal();

    await this.usuarios.actualizarPassword(id, await this.hasher.hash(credencialTemporal), true);
    await this.sesiones.revocarDelUsuario(id);

    return { credencialTemporal };
  }
}
