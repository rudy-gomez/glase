import type { Paginacion } from "../../../shared/http/paginacion";
import type { EstadoNegocio } from "../dominio/negocio";
import type { MetodoPago } from "../dominio/suscripcion";

export interface Negocio {
  id: string;
  nombre: string;
  estado: EstadoNegocio;
  limiteSucursales: number;
  limiteUsuarios: number;
  tiendaHabilitada: boolean;
  planId: string | null;
  /** Fechas "AAAA-MM-DD". */
  suscripcionInicio: string | null;
  suscripcionVence: string | null;
  sucursales: number;
  creadoEn: Date;
}

export interface CambiosNegocio {
  estado?: EstadoNegocio;
  limiteSucursales?: number;
  limiteUsuarios?: number;
  tiendaHabilitada?: boolean;
  planId?: string;
}

export interface NuevoNegocio {
  nombre: string;
  limiteSucursales: number;
  limiteUsuarios: number;
  tiendaHabilitada: boolean;
  planId: string;
  suscripcionInicio: string;
  suscripcionVence: string;
}

export interface NegocioRepository {
  listar(): Promise<Negocio[]>;
  buscar(id: string): Promise<Negocio | null>;
  crear(datos: NuevoNegocio): Promise<Negocio>;
  actualizar(id: string, cambios: CambiosNegocio): Promise<Negocio>;
  eliminar(id: string): Promise<void>;
  contarUsuarios(id: string): Promise<number>;
}

export interface Sucursal {
  id: string;
  nombre: string;
  direccion: string | null;
  activa: boolean;
  ubicacionId: string;
}

export interface Ubicacion {
  id: string;
  nombre: string;
  tipo: "TIENDA" | "ALMACEN";
  sucursalId: string | null;
}

export interface SucursalRepository {
  /** Si se indican ids, solo devuelve esas (las asignadas al empleado). */
  listar(negocioId: string, ids?: string[]): Promise<Sucursal[]>;
  buscar(negocioId: string, id: string): Promise<Sucursal | null>;
  contar(negocioId: string): Promise<number>;
  nombreEnUso(negocioId: string, nombre: string, exceptoId?: string): Promise<boolean>;
  /** Crea la sucursal y su ubicación de tienda en una sola operación (R3). */
  crearConTienda(
    negocioId: string,
    datos: { nombre: string; direccion?: string; nombreTienda: string },
  ): Promise<Sucursal>;
  actualizar(
    negocioId: string,
    id: string,
    cambios: { nombre?: string; nombreTienda?: string; direccion?: string; activa?: boolean },
  ): Promise<Sucursal>;
}

export interface UbicacionRepository {
  listar(negocioId: string, sucursalIds?: string[]): Promise<Ubicacion[]>;
  nombreEnUso(negocioId: string, nombre: string): Promise<boolean>;
  crearAlmacen(negocioId: string, nombre: string): Promise<Ubicacion>;
}

/** Puerto hacia Acceso: Plataforma no sabe cómo se guardan las contraseñas. */
export interface AltaDeAdministrador {
  correoDisponible(email: string): Promise<boolean>;
  registrar(
    negocioId: string,
    datos: { nombre: string; email: string },
  ): Promise<{ id: string; email: string; credencialTemporal: string }>;
  revocarSesionesDelNegocio(negocioId: string): Promise<void>;
}

// ─────────────────────────── Suscripciones ───────────────────────────

export interface Plan {
  id: string;
  nombre: string;
  descripcion: string | null;
  precioMensual: number;
  limiteSucursales: number;
  limiteUsuarios: number;
  incluyeTienda: boolean;
  activo: boolean;
  /** Negocios que tienen este plan. */
  negocios: number;
}

export interface DatosPlan {
  nombre: string;
  descripcion?: string | null;
  precioMensual: number;
  limiteSucursales: number;
  limiteUsuarios: number;
  incluyeTienda?: boolean;
  activo?: boolean;
}

export interface PlanRepository {
  listar(): Promise<Plan[]>;
  buscar(id: string): Promise<Plan | null>;
  nombreEnUso(nombre: string, exceptoId?: string): Promise<boolean>;
  crear(datos: DatosPlan): Promise<Plan>;
  actualizar(id: string, datos: Partial<DatosPlan>): Promise<Plan>;
}

/** Lo que el superadministrador ve de cada negocio: datos del servicio, no operativos. */
export interface NegocioSuscripcion {
  id: string;
  nombre: string;
  estado: EstadoNegocio;
  plan: { id: string; nombre: string; precioMensual: number } | null;
  suscripcionInicio: string | null;
  suscripcionVence: string | null;
  limiteSucursales: number;
  limiteUsuarios: number;
  tiendaHabilitada: boolean;
  sucursales: number;
  usuarios: number;
  administrador: { nombre: string; email: string } | null;
  ultimoPago: { fechaPago: string; monto: number } | null;
  creadoEn: Date;
}

export interface Pago {
  id: string;
  negocio: { id: string; nombre: string };
  plan: string;
  monto: number;
  meses: number;
  fechaPago: string;
  periodoDesde: string;
  periodoHasta: string;
  metodo: MetodoPago;
  referencia: string | null;
  nota: string | null;
  registradoPor: string;
  creadoEn: Date;
}

export interface NuevoPago {
  negocioId: string;
  planId: string;
  monto: number;
  meses: number;
  fechaPago: string;
  periodoDesde: string;
  periodoHasta: string;
  metodo: MetodoPago;
  referencia: string | null;
  nota: string | null;
  registradoPorId: string;
}

export interface FiltroPagos {
  desde?: string;
  hasta?: string;
  negocioId?: string;
}

export interface SuscripcionRepository {
  negocios(): Promise<NegocioSuscripcion[]>;
  negocio(id: string): Promise<NegocioSuscripcion | null>;
  /** Guarda el pago y extiende el vencimiento del negocio en una sola transacción. */
  registrarPago(pago: NuevoPago): Promise<Pago>;
  pagos(
    filtro: FiltroPagos,
    paginacion: Paginacion,
  ): Promise<{ datos: Pago[]; total: number; monto: number }>;
  /** Suma de pagos por mes ("AAAA-MM") desde la fecha indicada. */
  ingresosPorMes(desde: string): Promise<{ mes: string; total: number }[]>;
}
