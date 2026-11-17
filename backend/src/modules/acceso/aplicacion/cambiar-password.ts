import { ErrorDominio } from "../../../shared/dominio/errores";
import { validarPassword } from "../dominio/password";
import type { Hasher, SesionRepository, UsuarioRepository } from "./puertos";

interface EntradaCambio {
  usuarioId: string;
  sesionId: string;
  actual: string;
  nueva: string;
}

/** CA-11.5: cambia la contraseña y cierra las demás sesiones del usuario. */
export class CambiarPassword {
  constructor(
    private readonly usuarios: UsuarioRepository,
    private readonly sesiones: SesionRepository,
    private readonly hasher: Hasher,
  ) {}

  async ejecutar(entrada: EntradaCambio): Promise<void> {
    const usuario = await this.usuarios.buscarPorId(entrada.usuarioId);
    const coincide = usuario ? await this.hasher.verificar(usuario.passwordHash, entrada.actual) : false;

    if (!usuario || !coincide) {
      throw new ErrorDominio(
        "NO_AUTENTICADO",
        "PASSWORD_ACTUAL_INCORRECTA",
        "La contraseña actual no es correcta.",
      );
    }

    if (entrada.actual === entrada.nueva) {
      throw new ErrorDominio(
        "REGLA",
        "PASSWORD_REPETIDA",
        "La nueva contraseña debe ser distinta de la actual.",
      );
    }

    validarPassword(entrada.nueva);

    const nuevoHash = await this.hasher.hash(entrada.nueva);
    await this.usuarios.actualizarPassword(usuario.id, nuevoHash, false);
    await this.sesiones.revocarDelUsuario(usuario.id, entrada.sesionId);
  }
}
