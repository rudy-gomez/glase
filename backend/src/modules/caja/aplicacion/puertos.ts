import type { Centimos } from "../../../shared/dominio/importe";
import type { Paginacion } from "../../../shared/http/paginacion";
import type { UnidadDeTrabajo } from "../../../shared/transacciones/unidad-de-trabajo";
import type { MetodoPago, MovimientoImporte, TipoMovimientoCaja } from "../dominio/sesion-caja";

// ───────────────────── Puertos hacia otros módulos ─────────────────────

/** Lo provee Plataforma: sucursales activas del negocio. */
export interface SucursalesConsulta {
  sucursalesActivas(negocioId: string): Promise<{ id: string; nombre: string }[]>;
}

/** Lo provee Acceso: si el empleado tiene un turno en curso en la sucursal. */
export interface TurnosConsulta {
  tieneTurnoVigente(usuarioId: string, sucursalId: string, instante: Date): Promise<boolean>;
}

// ─────────────────────────────── Datos ───────────────────────────────

export interface CajaRegistrada {
  id: string;
  nombre: string;
  sucursalId: string;
  activa: boolean;
}

export interface CajaResumen {
  id: string;
  nombre: string;
  sucursal: { id: string; nombre: string };
  activa: boolean;
  sesionAbierta: { id: string; responsable: string; abiertaEn: Date } | null;
}

/** Sesión leída con su caja, sucursal y responsable. Importes en céntimos. */
export interface SesionGuardada {
  id: string;
  caja: { id: string; nombre: string };
  sucursal: { id: string; nombre: string };
  responsable: { id: string; nombre: string };
  fondoInicial: Centimos;
  abiertaEn: Date;
  cerradaEn: Date | null;
  efectivoEsperado: Centimos | null;
  efectivoContado: Centimos | null;
  diferencia: Centimos | null;
}

export interface MovimientoCajaGuardado extends MovimientoImporte {
  id: string;
  sesionId: string;
  ventaId: string | null;
  receptor: string | null;
  motivo: string | null;
  responsable: string;
  creadoEn: Date;
}

export interface FiltroSesiones {
  sucursalIds: string[] | undefined;
  usuarioId?: string;
  estado?: "ABIERTA" | "CERRADA";
  desde?: Date;
  hasta?: Date;
}

// ──────────────────────── Contexto transaccional ────────────────────────

export interface SesionBloqueada {
  id: string;
  cajaId: string;
  sucursalId: string;
  usuarioId: string;
  fondoInicial: Centimos;
  abierta: boolean;
}

export interface MovimientoCajaNuevo {
  /** Opcional: permite leer luego exactamente el movimiento creado. */
  id?: string;
  tipo: TipoMovimientoCaja;
  metodo: MetodoPago;
  /** Con signo: positivo entra, negativo sale. */
  importe: Centimos;
  ventaId?: string;
  receptor?: string;
  motivo?: string;
}

/** Operaciones sobre una sesión que se ejecutan dentro de una misma transacción. */
export interface ContextoCaja {
  /** SELECT … FOR UPDATE: otra operación sobre la sesión espera a que esta termine. */
  bloquearSesion(negocioId: string, sesionId: string): Promise<SesionBloqueada | null>;
  bloquearSesionAbiertaDe(negocioId: string, usuarioId: string): Promise<SesionBloqueada | null>;
  movimientos(sesionId: string): Promise<MovimientoImporte[]>;
  registrarMovimientos(
    negocioId: string,
    sesionId: string,
    usuarioId: string,
    movimientos: MovimientoCajaNuevo[],
  ): Promise<void>;
  cerrar(
    sesionId: string,
    datos: { cerradaPorId: string; esperado: Centimos; contado: Centimos; diferencia: Centimos },
  ): Promise<void>;
}

export type UnidadDeTrabajoCaja = UnidadDeTrabajo<ContextoCaja>;

// ─────────────────────────── Repositorio ───────────────────────────

export interface CajaRepository {
  buscarCaja(negocioId: string, id: string): Promise<CajaRegistrada | null>;
  existeNombre(negocioId: string, sucursalId: string, nombre: string): Promise<boolean>;
  crearCaja(negocioId: string, sucursalId: string, nombre: string): Promise<CajaResumen>;
  listarCajas(negocioId: string, sucursalIds: string[] | undefined): Promise<CajaResumen[]>;
  sesionAbiertaDeUsuario(negocioId: string, usuarioId: string): Promise<string | null>;
  sesionAbiertaDeCaja(negocioId: string, cajaId: string): Promise<string | null>;
  /**
   * Crea la sesión. Si la base rechaza una segunda sesión abierta (índice único parcial),
   * lanza CAJA_OCUPADA o SESION_YA_ABIERTA.
   */
  abrirSesion(
    negocioId: string,
    datos: { cajaId: string; usuarioId: string; fondoInicial: Centimos },
  ): Promise<string>;
  buscarSesion(negocioId: string, id: string): Promise<SesionGuardada | null>;
  listarSesiones(
    negocioId: string,
    filtro: FiltroSesiones,
    paginacion: Paginacion,
  ): Promise<{ datos: SesionGuardada[]; total: number }>;
  /** Movimientos de varias sesiones, para calcular sus resúmenes en una sola consulta. */
  movimientosDe(sesionIds: string[]): Promise<MovimientoCajaGuardado[]>;
}
