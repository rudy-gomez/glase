import type { Actor } from "../../../shared/dominio/actor";
import { noAutenticado } from "../dominio/errores";
import type { SesionRepository, SucursalResumen, UsuarioConAcceso } from "./puertos";
import { hashToken } from "./token";

export interface SesionResuelta {
  sesionId: string;
  actor: Actor;
  usuario: UsuarioConAcceso;
}

/** Convierte el token de la cookie en el actor que realiza la solicitud. */
export class ResolverSesion {
  constructor(
    private readonly sesiones: SesionRepository,
    private readonly sucursalesDelNegocio: (negocioId: string) => Promise<SucursalResumen[]>,
  ) {}

  async ejecutar(token: string | undefined, ahora = new Date()): Promise<SesionResuelta> {
    if (!token) throw noAutenticado();

    const sesion = await this.sesiones.buscarActiva(hashToken(token), ahora);
    if (!sesion) throw noAutenticado();

    const { usuario } = sesion;
    const negocioSuspendido = usuario.rol !== "SUPERADMIN" && usuario.negocio?.estado !== "ACTIVO";

    if (!usuario.activo || negocioSuspendido) {
      await this.sesiones.revocar(sesion.sesionId);
      throw noAutenticado();
    }

    // El administrador opera en todas las sucursales activas de su negocio.
    const sucursales =
      usuario.rol === "ADMIN" && usuario.negocio
        ? await this.sucursalesDelNegocio(usuario.negocio.id)
        : usuario.sucursales;

    return {
      sesionId: sesion.sesionId,
      // Quien entra con Google ya probó que es dueño del correo: la contraseña
      // temporal solo se exige al ingresar con el formulario.
      usuario: { ...usuario, sucursales, debeCambiarPassword: sesion.conGoogle ? false : usuario.debeCambiarPassword },
      actor: {
        usuarioId: usuario.id,
        nombre: usuario.nombre,
        rol: usuario.rol,
        negocioId: usuario.negocio?.id ?? null,
        permisos: usuario.permisos,
        sucursalIds: sucursales.map((sucursal) => sucursal.id),
      },
    };
  }
}
