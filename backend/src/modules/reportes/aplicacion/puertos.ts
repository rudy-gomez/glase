import type { Reporte } from "./consultar-reporte";

/** Filtro de las consultas: instantes [inicio, fin) y sucursal opcional. */
export interface FiltroReporte {
  negocioId: string;
  inicio: Date;
  fin: Date;
  sucursalId?: string;
}

export interface ResumenVentas {
  cantidad: number;
  total: number;
  anuladas: number;
  totalAnulado: number;
}

export interface VentaDelReporte {
  numero: number;
  creadaEn: Date;
  sucursal: string;
  cajero: string;
  metodos: string;
  total: number;
  estado: "CONFIRMADA" | "ANULADA";
}

/** Consultas de solo lectura sobre ventas, caja e inventario (R4). */
export interface ConsultasReportes {
  resumenVentas(filtro: FiltroReporte): Promise<ResumenVentas>;
  ventasPorDia(filtro: FiltroReporte): Promise<{ fecha: string; cantidad: number; total: number }[]>;
  cobradoPorMetodo(filtro: FiltroReporte): Promise<{ metodo: string; total: number }[]>;
  productosMasVendidos(
    filtro: FiltroReporte,
    limite: number,
  ): Promise<{ productoId: string; nombre: string; unidades: number; total: number }[]>;
  mermasPorProducto(filtro: FiltroReporte): Promise<{ nombre: string; unidades: number }[]>;
  /** Ventas confirmadas por categoría de producto. */
  ventasPorCategoria(filtro: FiltroReporte): Promise<{ categoria: string; unidades: number; total: number }[]>;
  /** Todas las sucursales activas del negocio con sus ventas del periodo (ignora el filtro de sucursal). */
  resumenPorSucursal(
    filtro: FiltroReporte,
  ): Promise<{ sucursalId: string; nombre: string; cantidad: number; total: number; anuladas: number }[]>;
  /** Total vendido por día y sucursal (ignora el filtro de sucursal). */
  ventasPorDiaYSucursal(filtro: FiltroReporte): Promise<{ sucursalId: string; fecha: string; total: number }[]>;
  ventas(filtro: FiltroReporte): Promise<VentaDelReporte[]>;
}

/** Convierte el reporte en un archivo. Hoy Excel; podría ser CSV o PDF sin cambiar el caso de uso. */
export interface GeneradorExcel {
  generar(reporte: Reporte, ventas: VentaDelReporte[]): Promise<Buffer>;
}
