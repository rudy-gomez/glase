import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import type { Centimos } from "../../../shared/dominio/importe";
import type { Pagina, Paginacion } from "../../../shared/http/paginacion";
import type { UnidadDeTrabajo } from "../../../shared/transacciones/unidad-de-trabajo";
import type { CajaParaVentas } from "../../caja";
import type { StockParaVentas } from "../../inventario";
import type { LineaValorizada, Pago } from "../dominio/venta";

// ───────────────────── Puertos hacia otros módulos ─────────────────────

/** Lo provee Catálogo. El precio llega en soles. */
export interface CatalogoVenta {
  buscarProducto(
    negocioId: string,
    id: string,
  ): Promise<{ id: string; nombre: string; precio: number; activo: boolean } | null>;
}

/** Lo provee Plataforma: la tienda de una sucursal. */
export interface UbicacionesVenta {
  tiendasDeSucursales(negocioId: string, sucursalIds: string[]): Promise<string[]>;
}

/** Lo provee Caja: la sesión abierta del cajero, sin bloquearla. */
export interface SesionesCajaConsulta {
  sesionAbiertaDe(negocioId: string, usuarioId: string): Promise<{ sucursal: { id: string } } | null>;
}

/** Lo provee Inventario: productos con precio y unidades vendibles. */
export interface ProductosParaVentaConsulta {
  productosParaVenta(
    actor: ActorDeNegocio,
    ubicacionId: string,
    filtro: { buscar?: string; categoriaId?: string },
    paginacion: Paginacion,
  ): Promise<Pagina<unknown>>;
}

// ──────────────────────── Contexto transaccional ────────────────────────

export interface VentaNueva {
  id: string;
  numero: number;
  sucursalId: string;
  ubicacionId: string;
  sesionCajaId: string;
  usuarioId: string;
  total: Centimos;
  vuelto: Centimos;
  claveIdempotencia: string;
  lineas: LineaValorizada[];
  pagos: Pago[];
}

export interface VentaBloqueada {
  id: string;
  sucursalId: string;
  estado: "CONFIRMADA" | "ANULADA";
  vuelto: Centimos;
  pagos: Pago[];
}

/** Escrituras de Ventas dentro de la transacción. */
export interface EscriturasVentas {
  /** Correlativo atómico por negocio (INSERT … ON CONFLICT … RETURNING). */
  siguienteNumero(negocioId: string): Promise<number>;
  /** Si la clave de idempotencia ya existe, la base la rechaza y se lanza VENTA_DUPLICADA. */
  crear(negocioId: string, venta: VentaNueva): Promise<void>;
  bloquear(negocioId: string, id: string): Promise<VentaBloqueada | null>;
  marcarAnulada(
    id: string,
    datos: { anuladaPorId: string; motivo: string; destino: "REINGRESO" | "MERMA" },
  ): Promise<void>;
}

/** Venta, stock y caja conectados a la **misma** transacción (R5). */
export interface ContextoVenta {
  ventas: EscriturasVentas;
  stock: StockParaVentas;
  caja: CajaParaVentas;
}

export type UnidadDeTrabajoVenta = UnidadDeTrabajo<ContextoVenta>;

// ─────────────────────────────── Consultas ───────────────────────────────

export interface VentaDetalle {
  id: string;
  numero: number;
  creadaEn: Date;
  sucursal: string;
  sucursalId: string;
  cajero: string;
  caja: string;
  total: number;
  vuelto: number;
  metodos: string[];
  estado: "CONFIRMADA" | "ANULADA";
  lineas: { productoId: string; nombre: string; cantidad: number; precioUnitario: number; subtotal: number }[];
  pagos: { metodo: string; importe: number }[];
  anulacion: { por: string; en: Date; motivo: string; destino: "REINGRESO" | "MERMA" } | null;
}

export type VentaResumen = Omit<VentaDetalle, "lineas" | "pagos" | "anulacion" | "vuelto">;

export interface FiltroVentas {
  sucursalIds: string[] | undefined;
  usuarioId?: string;
  /** Ventas que tienen al menos un pago con este método. */
  metodo?: string;
  /** Número de venta exacto o parte del nombre de quien atendió. */
  buscar?: string;
  estado?: "CONFIRMADA" | "ANULADA";
  desde?: Date;
  hasta?: Date;
}

export interface VentaRepository {
  idPorClave(negocioId: string, claveIdempotencia: string): Promise<string | null>;
  detalle(negocioId: string, id: string): Promise<VentaDetalle | null>;
  /** Quienes registraron ventas en esas sucursales (todas si no se indican). */
  cajeros(negocioId: string, sucursalIds: string[] | undefined): Promise<{ id: string; nombre: string }[]>;
  /** Ventas con su detalle para exportar, de la más antigua a la más reciente. */
  paraExportar(negocioId: string, filtro: FiltroVentas, limite: number): Promise<VentaDetalle[]>;
  listar(
    negocioId: string,
    filtro: FiltroVentas,
    paginacion: Paginacion,
  ): Promise<{ datos: VentaResumen[]; total: number }>;
}

/** Convierte las ventas filtradas en un archivo descargable (hoy, Excel). */
export interface DatosExportacion {
  ventas: VentaDetalle[];
  /** Filtros aplicados, en palabras, para que el archivo se entienda solo. */
  filtros: { nombre: string; valor: string }[];
  generadoEn: Date;
}

export interface ExportadorVentas {
  generar(datos: DatosExportacion): Promise<Buffer>;
}
