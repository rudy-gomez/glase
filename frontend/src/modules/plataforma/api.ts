import { api, type Lista, type Pagina } from "@/shared/api/cliente";

export type EstadoSuscripcion = "ACTIVA" | "POR_VENCER" | "VENCIDA" | "SUSPENDIDA" | "SIN_PLAN";
export type MetodoPago = "EFECTIVO" | "TRANSFERENCIA" | "YAPE" | "PLIN" | "TARJETA" | "OTRO";

export const METODOS_PAGO: { valor: MetodoPago; texto: string }[] = [
  { valor: "YAPE", texto: "Yape" },
  { valor: "PLIN", texto: "Plin" },
  { valor: "TRANSFERENCIA", texto: "Transferencia" },
  { valor: "EFECTIVO", texto: "Efectivo" },
  { valor: "TARJETA", texto: "Tarjeta" },
  { valor: "OTRO", texto: "Otro" },
];

export const TEXTO_METODO = Object.fromEntries(METODOS_PAGO.map((m) => [m.valor, m.texto])) as Record<
  MetodoPago,
  string
>;

export interface Plan {
  id: string;
  nombre: string;
  descripcion: string | null;
  precioMensual: number;
  limiteSucursales: number;
  limiteUsuarios: number;
  /** El plan trae la tienda virtual con pedidos en mesa. */
  incluyeTienda: boolean;
  activo: boolean;
  negocios: number;
}

export interface NegocioSaas {
  id: string;
  nombre: string;
  estado: "ACTIVO" | "SUSPENDIDO";
  estadoSuscripcion: EstadoSuscripcion;
  diasRestantes: number | null;
  plan: { id: string; nombre: string; precioMensual: number } | null;
  suscripcionInicio: string | null;
  suscripcionVence: string | null;
  limiteSucursales: number;
  limiteUsuarios: number;
  /** Tienda virtual con pedidos en mesa: viene con el plan o se activa aparte. */
  tiendaHabilitada: boolean;
  sucursales: number;
  usuarios: number;
  administrador: { nombre: string; email: string } | null;
  ultimoPago: { fechaPago: string; monto: number } | null;
  creadoEn: string;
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
  creadoEn: string;
}

export interface ResumenPlataforma {
  negocios: {
    total: number;
    activas: number;
    porVencer: number;
    vencidas: number;
    suspendidas: number;
    sinPlan: number;
  };
  ingresos: {
    mesActual: number;
    mesAnterior: number;
    recurrenteMensual: number;
    porMes: { mes: string; total: number }[];
  };
  planes: { id: string; nombre: string; negocios: number }[];
  atencion: NegocioSaas[];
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

export const plataformaApi = {
  // Superadministrador
  resumen: () => api.get<ResumenPlataforma>("/plataforma/resumen"),
  negocios: (filtro: {
    buscar?: string;
    estado?: EstadoSuscripcion;
    planId?: string;
    orden?: "vencimiento" | "nombre" | "reciente";
  }) => api.get<Lista<NegocioSaas>>("/plataforma/negocios", filtro),
  negocio: (id: string) => api.get<NegocioSaas & { pagos: Pago[] }>(`/plataforma/negocios/${id}`),
  registrarNegocio: (datos: {
    nombre: string;
    planId: string;
    diasPrueba: number;
    administrador: { nombre: string; email: string };
  }) =>
    api.post<{ negocio: NegocioSaas; administrador: { email: string; credencialTemporal: string } }>(
      "/plataforma/negocios",
      datos,
    ),
  editarNegocio: (
    id: string,
    cambios: {
      estado?: "ACTIVO" | "SUSPENDIDO";
      planId?: string;
      limiteSucursales?: number;
      limiteUsuarios?: number;
      tiendaHabilitada?: boolean;
    },
  ) => api.patch<unknown>(`/plataforma/negocios/${id}`, cambios),
  registrarPago: (
    id: string,
    datos: {
      meses: number;
      monto?: number;
      fechaPago?: string;
      metodo: MetodoPago;
      referencia?: string;
      nota?: string;
    },
  ) => api.post<Pago>(`/plataforma/negocios/${id}/pagos`, datos),
  pagos: (filtro: {
    desde?: string;
    hasta?: string;
    negocioId?: string;
    pagina?: number;
    porPagina?: number;
  }) => api.get<Pagina<Pago> & { montoTotal: number }>("/plataforma/pagos", filtro),
  planes: () => api.get<Lista<Plan>>("/plataforma/planes"),
  crearPlan: (datos: Omit<Plan, "id" | "negocios">) => api.post<Plan>("/plataforma/planes", datos),
  editarPlan: (id: string, cambios: Partial<Omit<Plan, "id" | "negocios">>) =>
    api.patch<Plan>(`/plataforma/planes/${id}`, cambios),

  // Administrador del negocio
  sucursales: () => api.get<Lista<Sucursal>>("/sucursales"),
  registrarSucursal: (datos: { nombre: string; direccion?: string }) =>
    api.post<Sucursal>("/sucursales", datos),
  editarSucursal: (id: string, cambios: Partial<Pick<Sucursal, "nombre" | "direccion" | "activa">>) =>
    api.patch<Sucursal>(`/sucursales/${id}`, cambios),
  ubicaciones: () => api.get<Lista<Ubicacion>>("/ubicaciones"),
  registrarAlmacen: (nombre: string) => api.post<Ubicacion>("/ubicaciones", { nombre }),
};
