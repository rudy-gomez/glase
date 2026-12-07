import { api, type Lista, type Pagina, urlApi } from "@/shared/api/cliente";

export type Unidad = "UNIDAD" | "PORCION" | "KG" | "OTRO";
export type OrdenProductos = "nombre" | "precio" | "categoria" | "reciente";

export interface Categoria {
  id: string;
  nombre: string;
  productos: number;
}

export interface Producto {
  id: string;
  nombre: string;
  descripcion: string | null;
  categoria: { id: string; nombre: string };
  precio: number;
  unidad: Unidad;
  /** Nombre de la unidad cuando es OTRO (ej. docena). */
  unidadNombre: string | null;
  codigoBarras: string | null;
  perecible: boolean;
  stockMinimo: number;
  tieneFoto: boolean;
  /** Referencias de las fotos extra para la carta (hasta 4). */
  galeria: string[];
  /** Modelo 3D (.glb) para la tienda virtual. */
  tieneModelo: boolean;
  activo: boolean;
}

export interface DatosProducto {
  nombre: string;
  descripcion?: string | null;
  categoriaId: string;
  precio: number;
  unidad: Unidad;
  unidadNombre?: string | null;
  codigoBarras?: string | null;
  perecible: boolean;
  stockMinimo: number;
}

export const catalogoApi = {
  categorias: () => api.get<Lista<Categoria>>("/categorias"),
  registrarCategoria: (nombre: string) => api.post<Categoria>("/categorias", { nombre }),

  productos: (consulta: {
    buscar?: string;
    categoriaId?: string;
    incluirInactivos?: boolean;
    activo?: boolean;
    orden?: OrdenProductos;
    direccion?: "asc" | "desc";
    pagina?: number;
    porPagina?: number;
  }) => api.get<Pagina<Producto>>("/productos", consulta),
  producto: (id: string) => api.get<Producto>(`/productos/${id}`),
  porCodigo: (codigo: string) => api.get<Producto>(`/productos/codigo/${encodeURIComponent(codigo)}`),
  registrarProducto: (datos: DatosProducto) => api.post<Producto>("/productos", datos),
  editarProducto: (id: string, cambios: Partial<DatosProducto> & { activo?: boolean }) =>
    api.patch<Producto>(`/productos/${id}`, cambios),

  subirFoto: (id: string, archivo: File) => {
    const formulario = new FormData();
    formulario.append("foto", archivo);
    return api.put<Producto>(`/productos/${id}/foto`, formulario);
  },
  subirModelo: (id: string, archivo: File) => {
    const formulario = new FormData();
    formulario.append("modelo", archivo);
    return api.put<Producto>(`/productos/${id}/modelo`, formulario);
  },
  quitarModelo: (id: string) => api.delete<Producto>(`/productos/${id}/modelo`),
  agregarFotoGaleria: (id: string, foto: Blob) => {
    const formulario = new FormData();
    formulario.append("foto", foto, "foto.webp");
    return api.post<Producto>(`/productos/${id}/fotos`, formulario);
  },
  quitarFotoGaleria: (id: string, referencia: string) =>
    api.delete<Producto>(`/productos/${id}/fotos/${referencia}`),
};

/** Fotos extra de la galería: la referencia no cambia, la caché puede ser larga. */
export const urlFotoGaleria = (id: string, referencia: string) => urlApi(`/productos/${id}/fotos/${referencia}`);

export const MAX_FOTOS_GALERIA = 4;

/** La foto se pide a la API con la cookie de sesión (no es pública). */
export const urlFoto = (id: string, version?: string | number) =>
  `${urlApi(`/productos/${id}/foto`)}${version ? `?v=${version}` : ""}`;

/** Modelo 3D con la cookie de sesión; sin caché, para ver al instante el que se acaba de subir. */
export async function descargarModelo(id: string): Promise<Blob> {
  const respuesta = await fetch(urlApi(`/productos/${id}/modelo`), {
    credentials: "include",
    cache: "no-store",
  });
  if (!respuesta.ok) throw new Error("No se pudo cargar el modelo 3D.");
  return respuesta.blob();
}
