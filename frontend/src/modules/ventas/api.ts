import { api, type Pagina } from "@/shared/api/cliente";
import type { MetodoPago } from "../caja/api";

export interface ProductoVenta {
  id: string;
  nombre: string;
  categoria: string;
  precio: number;
  codigoBarras: string | null;
  tieneFoto: boolean;
  disponible: number;
}

export interface VentaResumen {
  id: string;
  numero: number;
  creadaEn: string;
  sucursal: string;
  cajero: string;
  total: number;
  metodos: MetodoPago[];
  estado: "CONFIRMADA" | "ANULADA";
}

export interface Venta extends VentaResumen {
  caja: string;
  vuelto: number;
  lineas: { productoId: string; nombre: string; cantidad: number; precioUnitario: number; subtotal: number }[];
  pagos: { metodo: MetodoPago; importe: number }[];
  anulacion: { por: string; en: string; motivo: string; destino: "REINGRESO" | "MERMA" } | null;
}

export interface FiltroVentas {
  sucursalId?: string;
  estado?: "CONFIRMADA" | "ANULADA";
  desde?: string;
  hasta?: string;
  pagina?: number;
}

export const ventasApi = {
  productos: (buscar: string, pagina = 1) =>
    api.get<Pagina<ProductoVenta>>("/ventas/productos", { buscar, pagina, porPagina: 24 }),

  /**
   * La clave identifica este intento de cobro: si la red falla y se reintenta
   * con la misma clave, el servidor devuelve la venta ya registrada en vez de duplicarla.
   */
  confirmar: (
    clave: string,
    datos: { lineas: { productoId: string; cantidad: number }[]; pagos: { metodo: MetodoPago; importe: number }[] },
  ) => api.post<Venta>("/ventas", datos, { "Idempotency-Key": clave }),

  listar: (filtro: FiltroVentas) => api.get<Pagina<VentaResumen>>("/ventas", { ...filtro }),
  detalle: (id: string) => api.get<Venta>(`/ventas/${id}`),
  anular: (id: string, datos: { motivo: string; destino: "REINGRESO" | "MERMA" }) =>
    api.post<Venta>(`/ventas/${id}/anulacion`, datos),
};
