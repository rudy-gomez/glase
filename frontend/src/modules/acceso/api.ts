import { api, type Lista, type Pagina } from "@/shared/api/cliente";

export type Rol = "SUPERADMIN" | "ADMIN" | "EMPLEADO";

export type Permiso =
  | "catalogo.gestionar"
  | "inventario.consultar"
  | "inventario.ingresar"
  | "inventario.merma"
  | "inventario.ajustar"
  | "caja.operar"
  | "caja.retirar"
  | "ventas.registrar"
  | "ventas.anular";

/** Textos de cada permiso, en el orden en que se muestran. */
export const PERMISOS: { clave: Permiso; titulo: string; detalle: string }[] = [
  { clave: "inventario.consultar", titulo: "Ver inventario", detalle: "Existencias, lotes y movimientos" },
  { clave: "inventario.ingresar", titulo: "Registrar ingresos", detalle: "Producción y compras que llegan" },
  { clave: "inventario.merma", titulo: "Registrar mermas", detalle: "Pérdidas y bajas por vencimiento" },
  { clave: "inventario.ajustar", titulo: "Ajustar conteos", detalle: "Corregir el stock tras contar" },
  { clave: "catalogo.gestionar", titulo: "Editar catálogo", detalle: "Productos, precios y fotos" },
  { clave: "ventas.registrar", titulo: "Vender", detalle: "Cobrar ventas y ver las de su sucursal" },
  { clave: "ventas.anular", titulo: "Anular ventas", detalle: "Con motivo y devolución del cobro" },
  { clave: "caja.operar", titulo: "Operar caja", detalle: "Abrir y cerrar su caja con arqueo" },
  { clave: "caja.retirar", titulo: "Retirar efectivo", detalle: "Retiros y entregas de la caja" },
];

export interface SucursalResumen {
  id: string;
  nombre: string;
}

export interface UsuarioSesion {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
  permisos: Permiso[];
  debeCambiarPassword: boolean;
  negocio: { id: string; nombre: string } | null;
  sucursales: SucursalResumen[];
}

export interface Empleado {
  id: string;
  nombre: string;
  email: string;
  rol: "ADMIN" | "EMPLEADO";
  activo: boolean;
  permisos: Permiso[];
  sucursales: SucursalResumen[];
}

export interface Turno {
  id: string;
  usuarioId: string;
  usuario: string;
  sucursalId: string;
  sucursal: string;
  inicio: string;
  fin: string;
}

export const accesoApi = {
  ingresar: (email: string, password: string) => api.post<UsuarioSesion>("/auth/login", { email, password }),
  salir: () => api.post<void>("/auth/logout"),
  yo: () => api.get<UsuarioSesion>("/auth/me"),
  cambiarPassword: (actual: string, nueva: string) =>
    api.post<void>("/auth/cambiar-password", { actual, nueva }),

  personal: (consulta: { buscar?: string; pagina?: number; porPagina?: number }) =>
    api.get<Pagina<Empleado>>("/personal", consulta),
  registrarEmpleado: (datos: { nombre: string; email: string; sucursalIds: string[]; permisos: Permiso[] }) =>
    api.post<{ empleado: Empleado; credencialTemporal: string }>("/personal", datos),
  editarEmpleado: (
    id: string,
    cambios: Partial<Pick<Empleado, "nombre" | "permisos" | "activo">> & { sucursalIds?: string[] },
  ) => api.patch<Empleado>(`/personal/${id}`, cambios),
  restablecerAcceso: (id: string) => api.post<{ credencialTemporal: string }>(`/personal/${id}/restablecer`),

  turnos: (desde: string, hasta: string, sucursalId?: string) =>
    api.get<Lista<Turno>>("/turnos", { desde, hasta, sucursalId }),
  programarTurno: (datos: { usuarioId: string; sucursalId: string; inicio: string; fin: string }) =>
    api.post<Turno>("/turnos", datos),
  eliminarTurno: (id: string) => api.delete<void>(`/turnos/${id}`),
};
