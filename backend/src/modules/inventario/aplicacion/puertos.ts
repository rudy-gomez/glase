import type { Paginacion } from "../../../shared/http/paginacion";
import type { UnidadDeTrabajo } from "../../../shared/transacciones/unidad-de-trabajo";
import type { EstadoExistencia } from "../dominio/existencia";
import type { LoteConSaldo } from "../dominio/fefo";
import type { EstadoLote } from "../dominio/lote";

export type TipoMovimiento =
  "INGRESO" | "MERMA" | "AJUSTE" | "BAJA_VENCIMIENTO" | "VENTA" | "ANULACION_VENTA";

// ───────────────────── Puertos hacia otros módulos ─────────────────────

/** Lo que Inventario necesita saber de un producto (lo provee Catálogo). */
export interface ProductoInventariable {
  id: string;
  /** Cada producto pertenece a una sola tienda o almacén. */
  ubicacionId: string;
  nombre: string;
  perecible: boolean;
  activo: boolean;
}

export interface CatalogoConsulta {
  buscarProducto(negocioId: string, id: string): Promise<ProductoInventariable | null>;
}

/** Lo que Inventario necesita saber de una ubicación (lo provee Plataforma). */
export interface UbicacionesConsulta {
  buscarUbicacion(
    negocioId: string,
    id: string,
  ): Promise<{ id: string; nombre: string; sucursalId: string | null } | null>;
  /** Ubicaciones de tienda de las sucursales indicadas. */
  tiendasDeSucursales(negocioId: string, sucursalIds: string[]): Promise<string[]>;
}

// ──────────────────────── Contexto transaccional ────────────────────────

export interface LoteBloqueado extends LoteConSaldo {
  productoId: string;
  ubicacionId: string;
}

export interface MovimientoNuevo {
  tipo: TipoMovimiento;
  productoId: string;
  ubicacionId: string;
  loteId: string;
  cantidad: number;
  motivo: string | null;
}

export interface MovimientoDetalle {
  id: string;
  operacionId: string;
  tipo: TipoMovimiento;
  productoId: string;
  producto: string;
  ubicacion: string;
  cantidad: number;
  motivo: string | null;
  responsable: string;
  creadoEn: Date;
}

/** Operaciones de stock que se ejecutan dentro de una misma transacción. */
export interface ContextoInventario {
  /** Lotes con saldo del producto en la ubicación, bloqueados con FOR UPDATE. */
  bloquearLotes(negocioId: string, productoId: string, ubicacionId: string): Promise<LoteBloqueado[]>;
  bloquearLote(negocioId: string, loteId: string): Promise<LoteBloqueado | null>;
  crearLote(
    negocioId: string,
    datos: {
      productoId: string;
      ubicacionId: string;
      cantidad: number;
      vencimiento: string | null;
      codigo: string | null;
    },
  ): Promise<string>;
  descontar(loteId: string, cantidad: number): Promise<void>;
  /** Devuelve unidades a un lote existente (anulación de venta). */
  reponer(loteId: string, cantidad: number): Promise<void>;
  /** Movimientos de un tipo registrados en una operación (por ejemplo, los de una venta). */
  movimientosDeOperacion(
    negocioId: string,
    operacionId: string,
    tipo: TipoMovimiento,
  ): Promise<{ loteId: string; productoId: string; ubicacionId: string; cantidad: number }[]>;
  registrarMovimientos(
    negocioId: string,
    operacionId: string,
    usuarioId: string,
    movimientos: MovimientoNuevo[],
  ): Promise<MovimientoDetalle[]>;
}

export type UnidadDeTrabajoInventario = UnidadDeTrabajo<ContextoInventario>;

// ─────────────────────────────── Consultas ───────────────────────────────

export interface Existencia {
  producto: {
    id: string;
    nombre: string;
    categoria: string;
    unidad: string;
    codigoBarras: string | null;
    tieneFoto: boolean;
  };
  stockMinimo: number;
  existencia: number;
  disponible: number;
  vencido: number;
  proximoVencimiento: string | null;
  estado: EstadoExistencia;
}

export interface LoteDetalle {
  id: string;
  producto: string;
  productoId: string;
  codigo: string | null;
  vencimiento: string | null;
  cantidad: number;
  estado: EstadoLote;
  diasParaVencer: number | null;
}

export interface ResumenInventario {
  productos: number;
  normales: number;
  bajoMinimo: number;
  agotados: number;
  porVencer: number;
  vencidos: number;
}

export type OrdenExistencias = "nombre" | "disponible" | "vencimiento";

export interface FiltroExistencias {
  buscar?: string;
  estado?: "NORMAL" | "BAJO_MINIMO" | "AGOTADO";
  orden?: OrdenExistencias;
  direccion?: "asc" | "desc";
}

export interface FiltroMovimientos {
  ubicacionIds: string[] | undefined;
  productoId?: string;
  tipo?: TipoMovimiento;
  usuarioId?: string;
  /** Texto en el nombre del producto. */
  buscar?: string;
  /** Fechas de Lima "AAAA-MM-DD", inclusivas. */
  desde?: string;
  hasta?: string;
}

/** Suma de cantidades por día y tipo de movimiento. */
export interface TendenciaDia {
  fecha: string;
  ingresos: number;
  mermas: number;
  ajustesPositivos: number;
  ajustesNegativos: number;
  bajas: number;
}

/** Producto con su precio y unidades vendibles (sin vencidas) en una tienda. */
export interface ProductoParaVenta {
  id: string;
  nombre: string;
  categoria: string;
  precio: number;
  codigoBarras: string | null;
  tieneFoto: boolean;
  disponible: number;
  /** Unidades vencidas aún sin dar de baja: no se venden, pero explican un «agotado». */
  vencido: number;
}

export interface ConsultasInventario {
  paraVenta(
    negocioId: string,
    ubicacionId: string,
    hoy: string,
    filtro: { buscar?: string; categoriaId?: string },
    paginacion: Paginacion,
  ): Promise<{ datos: ProductoParaVenta[]; total: number }>;
  existencias(
    negocioId: string,
    ubicacionId: string,
    hoy: string,
    filtro: FiltroExistencias,
    paginacion: Paginacion,
  ): Promise<{ datos: Omit<Existencia, "estado">[]; total: number }>;
  lotes(
    negocioId: string,
    ubicacionId: string,
    filtro: { productoId?: string; desde?: string; hasta?: string },
  ): Promise<
    {
      id: string;
      producto: string;
      productoId: string;
      codigo: string | null;
      vencimiento: string | null;
      cantidad: number;
    }[]
  >;
  resumen(
    negocioId: string,
    ubicacionId: string,
    hoy: string,
    limiteAviso: string,
  ): Promise<ResumenInventario>;
  movimientos(
    negocioId: string,
    filtro: FiltroMovimientos,
    paginacion: Paginacion,
  ): Promise<{ datos: MovimientoDetalle[]; total: number }>;
  tendencia(negocioId: string, ubicacionId: string, desde: string): Promise<TendenciaDia[]>;
  /** Personas que registraron movimientos en las ubicaciones indicadas. */
  responsables(
    negocioId: string,
    ubicacionIds: string[] | undefined,
  ): Promise<{ id: string; nombre: string }[]>;
}
