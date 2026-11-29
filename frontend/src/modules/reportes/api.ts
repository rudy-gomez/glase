import { api, conConsulta, urlApi } from "@/shared/api/cliente";
import type { MetodoPago } from "../caja/api";

export interface Reporte {
  periodo: { desde: string; hasta: string };
  ventas: { cantidad: number; total: number; ticketPromedio: number; anuladas: number; totalAnulado: number };
  porDia: { fecha: string; cantidad: number; total: number }[];
  porMetodo: { metodo: MetodoPago; total: number }[];
  productos: { productoId: string; nombre: string; unidades: number; total: number }[];
  mermas: { unidades: number; porProducto: { nombre: string; unidades: number }[] };
}

export interface FiltroReporte {
  desde: string;
  hasta: string;
  sucursalId?: string;
}

export const reportesApi = {
  resumen: (filtro: FiltroReporte) => api.get<Reporte>("/reportes/resumen", { ...filtro }),
  /** Enlace directo de descarga: el navegador envía la cookie de sesión. */
  urlExcel: (filtro: FiltroReporte) => conConsulta(urlApi("/reportes/excel"), { ...filtro }),
};
