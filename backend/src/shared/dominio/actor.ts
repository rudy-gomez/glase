/**
 * Quién realiza la operación. Se arma a partir de la sesión y viaja
 * a cada caso de uso; nunca se toma del cuerpo de la solicitud.
 */
export type Rol = "SUPERADMIN" | "ADMIN" | "EMPLEADO";

export interface Actor {
  usuarioId: string;
  nombre: string;
  rol: Rol;
  /** Nulo solo para el superadministrador. */
  negocioId: string | null;
  permisos: string[];
  /** Sucursales asignadas. El administrador opera en todas las de su negocio. */
  sucursalIds: string[];
}

/** Actor que pertenece a un negocio (administrador o empleado). */
export interface ActorDeNegocio extends Actor {
  negocioId: string;
}
