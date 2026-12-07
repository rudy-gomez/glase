import { api, urlApi } from "@/shared/api/cliente";
import type { MetodoPago } from "../caja/api";
import type { Venta } from "../ventas/api";

// ───────────────────────────── Público ─────────────────────────────

/** Estilos del sitio: cambian letras, fondo, formas y adornos. */
export type EstiloSitio = "clasico" | "moderno" | "artesanal";
/** Diseño de la primera sección del sitio. */
export type PortadaSitio = "bandeja" | "vitrina";
export type SeccionSitio = "favoritos" | "carta" | "ver3d" | "galeria" | "comoPedir" | "visitanos";

/** Lo que cada pastelería personaliza de su sitio. */
export interface SitioTienda {
  estilo: EstiloSitio;
  portada: PortadaSitio;
  titular: string | null;
  estrellaId: string | null;
  destacados: string[];
  secciones: Record<SeccionSitio, boolean>;
}

export const SITIO_POR_DEFECTO: SitioTienda = {
  estilo: "clasico",
  portada: "bandeja",
  titular: null,
  estrellaId: null,
  destacados: [],
  secciones: { favoritos: true, carta: true, ver3d: true, galeria: true, comoPedir: true, visitanos: true },
};

export interface TiendaVisible {
  slug: string;
  nombre: string;
  descripcion: string | null;
  colorMarca: string;
  whatsapp: string | null;
  direccion: string | null;
  horario: string | null;
  instagram: string | null;
  sitio: SitioTienda;
  tieneLogo: boolean;
  tienePortada: boolean;
  /** Cambia cada vez que se guarda la tienda: refresca el logo y la portada. */
  version: string;
}

export interface ProductoCarta {
  id: string;
  nombre: string;
  descripcion: string | null;
  categoria: { id: string; nombre: string };
  precio: number;
  unidad: string;
  unidadNombre: string | null;
  tieneFoto: boolean;
  /** Referencias de las fotos extra (galería), en orden. */
  galeria: string[];
  tieneModelo: boolean;
}

export interface Carta {
  tienda: TiendaVisible;
  categorias: { id: string; nombre: string }[];
  productos: ProductoCarta[];
}

/**
 * PENDIENTE: enviado, esperando que lo acepten (vence a los 15 minutos).
 * EN_PREPARACION y LISTO: aceptado. COBRADO: su mesa ya pagó.
 */
export type EstadoPedido = "PENDIENTE" | "EN_PREPARACION" | "LISTO" | "COBRADO" | "DESCARTADO" | "VENCIDO";

export interface PedidoMesa {
  id: string;
  mesa: { id: string; nombre: string };
  sucursalId: string;
  estado: EstadoPedido;
  nota: string | null;
  total: number;
  creadoEn: string;
  venceEn: string;
  lineas: { productoId: string; nombre: string; precio: number; cantidad: number }[];
}

export interface PaseMesa {
  slug: string | null;
  mesa: { nombre: string; sucursal: string };
  expiraEn: string;
  atencionAbierta: boolean;
  disponibles: Record<string, number>;
  pedido: PedidoMesa | null;
}

export const tiendaPublicaApi = {
  carta: (slug: string) => api.get<Carta>(`/publico/tiendas/${slug}`),
  mesa: () => api.get<{ pase: PaseMesa | null }>("/publico/mesa"),
  pedir: (datos: { lineas: { productoId: string; cantidad: number }[]; nota?: string }) =>
    api.post<PedidoMesa>("/publico/pedidos", datos),
};

export const urlImagenTienda = (slug: string, imagen: "logo" | "portada", version?: string) =>
  `${urlApi(`/publico/tiendas/${slug}/${imagen}`)}${version ? `?v=${encodeURIComponent(version)}` : ""}`;

export const urlFotoCarta = (slug: string, productoId: string) =>
  urlApi(`/publico/tiendas/${slug}/productos/${productoId}/foto`);

export const urlFotoGaleriaCarta = (slug: string, productoId: string, referencia: string) =>
  urlApi(`/publico/tiendas/${slug}/productos/${productoId}/fotos/${referencia}`);

/** Dirección absoluta: la abren los visores de realidad aumentada del teléfono. */
export const urlModeloCarta = (slug: string, productoId: string) =>
  new URL(
    urlApi(`/publico/tiendas/${slug}/productos/${productoId}/modelo.glb`),
    window.location.href,
  ).toString();

// ─────────────────────────── Administración ───────────────────────────

export interface ConfigTienda {
  negocioId: string;
  nombre: string;
  slug: string;
  descripcion: string | null;
  colorMarca: string;
  whatsapp: string | null;
  direccion: string | null;
  horario: string | null;
  instagram: string | null;
  publicada: boolean;
  sitio: SitioTienda;
  tieneLogo: boolean;
  tienePortada: boolean;
  actualizadaEn: string | null;
}

export type DatosTienda = Pick<
  ConfigTienda,
  | "slug"
  | "descripcion"
  | "colorMarca"
  | "whatsapp"
  | "direccion"
  | "horario"
  | "instagram"
  | "publicada"
  | "sitio"
>;

export interface Mesa {
  id: string;
  sucursalId: string;
  sucursal: string;
  nombre: string;
  codigo: string;
  activa: boolean;
}

export const tiendaApi = {
  estado: () => api.get<{ habilitada: boolean }>("/tienda/estado"),
  obtener: () => api.get<ConfigTienda>("/tienda"),
  guardar: (datos: DatosTienda) => api.put<ConfigTienda>("/tienda", datos),
  subirImagen: (imagen: "logo" | "portada", archivo: Blob) => {
    const formulario = new FormData();
    formulario.append("imagen", archivo, `${imagen}.webp`);
    return api.put<ConfigTienda>(`/tienda/${imagen}`, formulario);
  },
  mesas: (sucursalId?: string) => api.get<{ datos: Mesa[] }>("/mesas", { sucursalId }),
  crearMesa: (datos: { sucursalId: string; nombre: string }) => api.post<Mesa>("/mesas", datos),
  editarMesa: (id: string, cambios: { nombre?: string; activa?: boolean }) =>
    api.patch<Mesa>(`/mesas/${id}`, cambios),
  regenerarCodigo: (id: string) => api.post<Mesa>(`/mesas/${id}/codigo`),
  pendientes: (sucursalId?: string) =>
    api.get<{ datos: PedidoMesa[] }>("/pedidos/pendientes", { sucursalId }),
  activos: (sucursalId?: string) => api.get<{ datos: PedidoMesa[] }>("/pedidos/activos", { sucursalId }),
  aceptar: (id: string) => api.post<PedidoMesa>(`/pedidos/${id}/aceptar`),
  listo: (id: string) => api.post<PedidoMesa>(`/pedidos/${id}/listo`),
  descartar: (id: string) => api.post<PedidoMesa>(`/pedidos/${id}/descartar`),
  /** Cobra con una sola venta los pedidos aceptados de la mesa. */
  cobrarMesa: (mesaId: string, clave: string, pagos: { metodo: MetodoPago; importe: number }[]) =>
    api.post<{ mesa: { id: string; nombre: string }; pedidos: string[]; venta: Venta }>(
      `/mesas/${mesaId}/cobro`,
      { pagos },
      { "Idempotency-Key": clave },
    ),
};

export const urlImagenAdmin = (imagen: "logo" | "portada", version?: string | null) =>
  `${urlApi(`/tienda/${imagen}`)}${version ? `?v=${encodeURIComponent(version)}` : ""}`;

/** Lo que codifica el QR fijo de la mesa: al escanearlo, la API entrega el pase y lleva a la carta. */
export const urlQrMesa = (codigo: string) =>
  new URL(urlApi(`/publico/q/${codigo}`), window.location.href).toString();

/** Enlace público de la tienda: glase.app/<enlace>/. */
export const urlTienda = (slug: string) => `${window.location.origin}/${slug}/`;
