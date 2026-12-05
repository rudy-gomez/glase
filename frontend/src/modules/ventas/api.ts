import { api, conConsulta, type Pagina, urlApi } from "@/shared/api/cliente";
import type { MetodoPago } from "../caja/api";

export interface ProductoVenta {
  id: string;
  nombre: string;
  categoria: string;
  precio: number;
  codigoBarras: string | null;
  tieneFoto: boolean;
  disponible: number;
  vencido: number;
}

export interface VentaResumen {
  id: string;
  numero: number;
  creadaEn: string;
  sucursal: string;
  cajero: string;
  caja: string;
  total: number;
  metodos: MetodoPago[];
  estado: "CONFIRMADA" | "ANULADA";
}

export interface Venta extends VentaResumen {
  vuelto: number;
  lineas: {
    productoId: string;
    nombre: string;
    cantidad: number;
    precioUnitario: number;
    subtotal: number;
  }[];
  pagos: { metodo: MetodoPago; importe: number }[];
  anulacion: { por: string; en: string; motivo: string; destino: "REINGRESO" | "MERMA" } | null;
}

export interface FiltroVentas {
  sucursalId?: string;
  usuarioId?: string;
  metodo?: MetodoPago;
  /** Número de venta o nombre de quien atendió. */
  buscar?: string;
  estado?: "CONFIRMADA" | "ANULADA";
  desde?: string;
  hasta?: string;
  pagina?: number;
  porPagina?: number;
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
    datos: {
      lineas: { productoId: string; cantidad: number }[];
      pagos: { metodo: MetodoPago; importe: number }[];
    },
  ) => api.post<Venta>("/ventas", datos, { "Idempotency-Key": clave }),

  /** Quienes registraron ventas: para filtrar por personal. */
  cajeros: (sucursalId?: string) =>
    api.get<{ datos: { id: string; nombre: string }[] }>("/ventas/cajeros", { sucursalId }),
  /** Enlace directo de descarga del Excel con los filtros: el navegador envía la cookie de sesión. */
  urlExcel: (filtro: Omit<FiltroVentas, "pagina">) => conConsulta(urlApi("/ventas/excel"), { ...filtro }),
  listar: (filtro: FiltroVentas) => api.get<Pagina<VentaResumen>>("/ventas", { ...filtro }),
  detalle: (id: string) => api.get<Venta>(`/ventas/${id}`),
  anular: (id: string, datos: { motivo: string; destino: "REINGRESO" | "MERMA" }) =>
    api.post<Venta>(`/ventas/${id}/anulacion`, datos),
};
