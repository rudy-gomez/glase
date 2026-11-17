import { recortar } from "../../../shared/dominio/texto";
import { correoEnUso, limiteUsuarios, sucursalesInvalidas } from "../dominio/errores";
import { generarCredencialTemporal } from "../dominio/password";
import { esPermiso } from "../dominio/permisos";
import type { Empleado, Hasher, UsuarioRepository } from "./puertos";

export interface DatosEmpleado {
  negocioId: string;
  nombre: string;
  email: string;
  rol?: "ADMIN" | "EMPLEADO";
  permisos?: string[];
  sucursalIds?: string[];
}

export interface EmpleadoRegistrado {
  empleado: Empleado;
  /** Se muestra una sola vez; en la base solo queda su hash. */
  credencialTemporal: string;
}

/**
 * CA-02.5: registra personal con credencial temporal.
 * Plataforma también lo usa para crear al administrador de un negocio nuevo.
 */
export class RegistrarEmpleado {
  constructor(
    private readonly usuarios: UsuarioRepository,
    private readonly hasher: Hasher,
  ) {}

  async ejecutar(datos: DatosEmpleado): Promise<EmpleadoRegistrado> {
    const rol = datos.rol ?? "EMPLEADO";
    const email = datos.email.trim().toLowerCase();
    const sucursalIds = [...new Set(datos.sucursalIds ?? [])];

    if (await this.usuarios.emailEnUso(email)) {
      throw correoEnUso();
    }

    const usados = await this.usuarios.contarDelNegocio(datos.negocioId);
    if (usados >= (await this.usuarios.limiteDelNegocio(datos.negocioId))) {
      throw limiteUsuarios();
    }

    // R5: un empleado necesita al menos una sucursal activa de su negocio.
    if (rol === "EMPLEADO") {
      const validas = await this.usuarios.contarSucursalesActivas(datos.negocioId, sucursalIds);
      if (sucursalIds.length === 0 || validas !== sucursalIds.length) {
        throw sucursalesInvalidas();
      }
    }

    const credencialTemporal = generarCredencialTemporal();

    const empleado = await this.usuarios.crear({
      negocioId: datos.negocioId,
      nombre: recortar(datos.nombre),
      email,
      passwordHash: await this.hasher.hash(credencialTemporal),
      rol,
      permisos: rol === "EMPLEADO" ? (datos.permisos ?? []).filter(esPermiso) : [],
      sucursalIds: rol === "EMPLEADO" ? sucursalIds : [],
    });

    return { empleado, credencialTemporal };
  }
}
