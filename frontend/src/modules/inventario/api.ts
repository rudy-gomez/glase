import { api, type Lista, type Pagina } from "@/shared/api/cliente";

export type EstadoExistencia = "NORMAL" | "BAJO_MINIMO" | "AGOTADO";
export type EstadoLote = "VIGENTE" | "POR_VENCER" | "VENCIDO" | "SIN_VENCIMIENTO";
export type TipoMovimiento = "INGRESO" | "MERMA" | "AJUSTE" | "BAJA_VENCIMIENTO" | "VENTA" | "ANULACION_VENTA";
export type OrdenExistencias = "nombre" | "disponible" | "vencimiento";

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

export interface Lote {
  id: string;
  producto: string;
  productoId: string;
  codigo: string | null;
  vencimiento: string | null;
  cantidad: number;
  estado: EstadoLote;
  diasParaVencer: number | null;
}

export interface Movimiento {
  id: string;
  operacionId: string;
  tipo: TipoMovimiento;
  productoId: string;
  producto: string;
  ubicacion: string;
  cantidad: number;
  motivo: string | null;
  responsable: string;
  creadoEn: string;
}

export interface Resumen {
  productos: number;
  normales: number;
  bajoMinimo: number;
  agotados: number;
  porVencer: number;
  vencidos: number;
}

export interface TendenciaDia {
  fecha: string;
  ingresos: number;
  mermas: number;
  ajustesPositivos: number;
  ajustesNegativos: number;
  bajas: number;
}

export interface FiltroHistorial {
  ubicacionId?: string;
  tipo?: TipoMovimiento;
  usuarioId?: string;
  buscar?: string;
  desde?: string;
  hasta?: string;
  pagina?: number;
  porPagina?: number;
}

interface Operacion {
  operacionId: string;
  movimientos: Movimiento[];
}

export const inventarioApi = {
  resumen: (ubicacionId: string) => api.get<Resumen>("/inventario/resumen", { ubicacionId }),
  tendencia: (ubicacionId: string, dias: number) =>
    api.get<Lista<TendenciaDia>>("/inventario/tendencia", { ubicacionId, dias }),
  existencias: (consulta: {
    ubicacionId: string;
    buscar?: string;
    estado?: EstadoExistencia;
    orden?: OrdenExistencias;
    direccion?: "asc" | "desc";
    pagina?: number;
    porPagina?: number;
  }) => api.get<Pagina<Existencia>>("/inventario/existencias", consulta),
  lotes: (consulta: {
    ubicacionId: string;
    productoId?: string;
    vencimiento?: "POR_VENCER" | "VENCIDOS";
    dias?: number;
  }) => api.get<Lista<Lote>>("/inventario/lotes", consulta),
  movimientos: (filtro: FiltroHistorial) =>
    api.get<Pagina<Movimiento>>("/inventario/movimientos", { ...filtro }),
  responsables: (ubicacionId?: string) =>
    api.get<Lista<{ id: string; nombre: string }>>("/inventario/movimientos/responsables", { ubicacionId }),

  ingreso: (datos: {
    ubicacionId: string;
    productoId: string;
    cantidad: number;
    vencimiento?: string;
    motivo?: string;
  }) => api.post<Operacion>("/inventario/ingresos", datos),
  merma: (datos: { ubicacionId: string; productoId: string; cantidad: number; motivo: string }) =>
    api.post<Operacion>("/inventario/mermas", datos),
  ajuste: (datos: {
    ubicacionId: string;
    productoId: string;
    cantidad: number;
    vencimiento?: string;
    motivo: string;
  }) => api.post<Operacion>("/inventario/ajustes", datos),
  bajaLote: (id: string, motivo: string) => api.post<Operacion>(`/inventario/lotes/${id}/baja`, { motivo }),
};

export const TIPO_MOVIMIENTO: Record<TipoMovimiento, string> = {
  INGRESO: "Ingreso",
  MERMA: "Merma",
  AJUSTE: "Ajuste",
  BAJA_VENCIMIENTO: "Baja por vencimiento",
  VENTA: "Venta",
  ANULACION_VENTA: "Venta anulada",
};
