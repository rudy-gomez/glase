import { api, type Lista, type Pagina } from "@/shared/api/cliente";

export type MetodoPago = "EFECTIVO" | "TARJETA" | "YAPE" | "PLIN" | "TRANSFERENCIA" | "OTRO";

export const METODOS: { valor: MetodoPago; texto: string }[] = [
  { valor: "EFECTIVO", texto: "Efectivo" },
  { valor: "YAPE", texto: "Yape" },
  { valor: "PLIN", texto: "Plin" },
  { valor: "TARJETA", texto: "Tarjeta" },
  { valor: "TRANSFERENCIA", texto: "Transferencia" },
  { valor: "OTRO", texto: "Otro" },
];

export const textoMetodo = (metodo: string) => METODOS.find((m) => m.valor === metodo)?.texto ?? metodo;

export interface Caja {
  id: string;
  nombre: string;
  sucursal: { id: string; nombre: string };
  activa: boolean;
  sesionAbierta: { id: string; responsable: string; abiertaEn: string } | null;
}

export interface SesionCaja {
  id: string;
  caja: { id: string; nombre: string };
  sucursal: { id: string; nombre: string };
  responsable: { id: string; nombre: string };
  estado: "ABIERTA" | "CERRADA";
  fondoInicial: number;
  abiertaEn: string;
  cerradaEn: string | null;
  ventas: number;
  porMetodo: { metodo: MetodoPago; cobros: number; devoluciones: number }[];
  vuelto: number;
  retiros: number;
  efectivoEsperado: number;
  efectivoContado: number | null;
  diferencia: number | null;
}

export interface MovimientoCaja {
  id: string;
  tipo: "COBRO" | "VUELTO" | "RETIRO" | "ENTREGA" | "DEVOLUCION";
  metodo: MetodoPago;
  importe: number;
  ventaId: string | null;
  receptor: string | null;
  motivo: string | null;
  responsable: string;
  creadoEn: string;
}

export interface FiltroSesiones {
  sucursalId?: string;
  estado?: "ABIERTA" | "CERRADA";
  desde?: string;
  hasta?: string;
  pagina?: number;
  porPagina?: number;
}

export const cajaApi = {
  cajas: (sucursalId?: string) => api.get<Lista<Caja>>("/cajas", { sucursalId }),
  registrarCaja: (sucursalId: string, nombre: string) => api.post<Caja>("/cajas", { sucursalId, nombre }),
  sesionActual: () => api.get<{ sesion: SesionCaja | null }>("/caja/sesion-actual"),
  abrir: (cajaId: string, fondoInicial: number) => api.post<SesionCaja>("/caja/sesiones", { cajaId, fondoInicial }),
  cerrar: (id: string, efectivoContado: number) =>
    api.post<SesionCaja>(`/caja/sesiones/${id}/cierre`, { efectivoContado }),
  retirar: (
    id: string,
    datos: { tipo: "RETIRO" | "ENTREGA"; importe: number; receptor: string; motivo: string },
  ) => api.post<MovimientoCaja>(`/caja/sesiones/${id}/retiros`, datos),
  sesiones: (filtro: FiltroSesiones) => api.get<Pagina<SesionCaja>>("/caja/sesiones", { ...filtro }),
  detalle: (id: string) => api.get<SesionCaja & { movimientos: MovimientoCaja[] }>(`/caja/sesiones/${id}`),
};
