import type { Rol } from "../../../shared/dominio/actor";
import type { Paginacion } from "../../../shared/http/paginacion";

/** Puerto para el hash de contraseñas; el adaptador usa Argon2id. */
export interface Hasher {
  hash(password: string): Promise<string>;
  verificar(hash: string, password: string): Promise<boolean>;
}

export interface SucursalResumen {
  id: string;
  nombre: string;
}

/** Usuario con lo necesario para autenticar y autorizar. */
export interface UsuarioConAcceso {
  id: string;
  nombre: string;
  email: string;
  passwordHash: string;
  rol: Rol;
  permisos: string[];
  activo: boolean;
  debeCambiarPassword: boolean;
  negocio: { id: string; nombre: string; estado: "ACTIVO" | "SUSPENDIDO" } | null;
  sucursales: SucursalResumen[];
}

export interface Empleado {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
  activo: boolean;
  permisos: string[];
  sucursales: SucursalResumen[];
}

export interface NuevoUsuario {
  negocioId: string;
  nombre: string;
  email: string;
  passwordHash: string;
  rol: "ADMIN" | "EMPLEADO";
  permisos: string[];
  sucursalIds: string[];
}

export interface CambiosEmpleado {
  nombre?: string;
  permisos?: string[];
  sucursalIds?: string[];
  activo?: boolean;
}

export interface UsuarioRepository {
  buscarPorEmail(email: string): Promise<UsuarioConAcceso | null>;
  buscarPorId(id: string): Promise<UsuarioConAcceso | null>;
  emailEnUso(email: string): Promise<boolean>;
  actualizarPassword(id: string, passwordHash: string, debeCambiar: boolean): Promise<void>;
  contarDelNegocio(negocioId: string): Promise<number>;
  limiteDelNegocio(negocioId: string): Promise<number>;
  /** Cuántas de las sucursales indicadas existen y están activas en el negocio. */
  contarSucursalesActivas(negocioId: string, ids: string[]): Promise<number>;
  crear(datos: NuevoUsuario): Promise<Empleado>;
  listar(
    negocioId: string,
    buscar: string | undefined,
    paginacion: Paginacion,
  ): Promise<{ datos: Empleado[]; total: number }>;
  buscarEmpleado(negocioId: string, id: string): Promise<Empleado | null>;
  actualizarEmpleado(negocioId: string, id: string, cambios: CambiosEmpleado): Promise<Empleado>;
}

export interface SesionActiva {
  sesionId: string;
  usuario: UsuarioConAcceso;
}

export interface SesionRepository {
  crear(usuarioId: string, tokenHash: string, expiraEn: Date): Promise<string>;
  buscarActiva(tokenHash: string, ahora: Date): Promise<SesionActiva | null>;
  revocar(sesionId: string): Promise<void>;
  /** Revoca todas las sesiones del usuario, salvo la indicada. */
  revocarDelUsuario(usuarioId: string, exceptoSesionId?: string): Promise<void>;
  revocarDelNegocio(negocioId: string): Promise<void>;
}

export interface IntentoRepository {
  fallidosDesde(email: string, desde: Date): Promise<number>;
  registrar(email: string, exitoso: boolean): Promise<void>;
}

export interface TurnoDetalle {
  id: string;
  usuarioId: string;
  usuario: string;
  sucursalId: string;
  sucursal: string;
  inicio: Date;
  fin: Date;
}

export interface FiltroTurnos {
  desde: Date;
  hasta: Date;
  sucursalId?: string;
  usuarioId?: string;
}

export interface TurnoRepository {
  delEmpleadoEntre(usuarioId: string, inicio: Date, fin: Date): Promise<{ inicio: Date; fin: Date }[]>;
  /** Si el empleado tiene un turno en curso en la sucursal en ese instante. */
  vigente(usuarioId: string, sucursalId: string, instante: Date): Promise<boolean>;
  crear(datos: {
    negocioId: string;
    usuarioId: string;
    sucursalId: string;
    inicio: Date;
    fin: Date;
  }): Promise<TurnoDetalle>;
  listar(negocioId: string, filtro: FiltroTurnos): Promise<TurnoDetalle[]>;
  eliminar(negocioId: string, id: string): Promise<boolean>;
}
