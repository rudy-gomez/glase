import { cuentaGoogleNoRegistrada, googleNoDisponible } from "../dominio/errores";
import { DURACION_SESION_MS, puedeIngresar } from "./iniciar-sesion";
import type { SesionRepository, UsuarioRepository, VerificadorGoogle } from "./puertos";
import { generarToken, hashToken } from "./token";

/**
 * CA-11.6: ingresar con Google. No crea cuentas: solo entra quien ya está
 * registrado con ese correo. Como Google prueba que es dueño del correo,
 * la sesión no exige cambiar la contraseña temporal.
 */
export class IniciarSesionGoogle {
  constructor(
    private readonly verificador: VerificadorGoogle | null,
    private readonly usuarios: UsuarioRepository,
    private readonly sesiones: SesionRepository,
  ) {}

  async ejecutar(credencial: string, ahora = new Date()) {
    if (!this.verificador) throw googleNoDisponible();

    const cuenta = await this.verificador.verificar(credencial);
    if (!cuenta) throw cuentaGoogleNoRegistrada();

    const usuario = await this.usuarios.buscarPorEmail(cuenta.email.trim().toLowerCase());
    if (!usuario || !puedeIngresar(usuario)) throw cuentaGoogleNoRegistrada();

    const token = generarToken();
    const expiraEn = new Date(ahora.getTime() + DURACION_SESION_MS);
    await this.sesiones.crear(usuario.id, hashToken(token), expiraEn, true);

    return { token, expiraEn, usuario };
  }
}
