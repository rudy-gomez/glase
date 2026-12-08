import type { Paginacion } from "../../../shared/http/paginacion";
import type { FormatoImagen } from "../dominio/imagen";
import type { ProductoValido, Unidad } from "../dominio/producto";

export interface Categoria {
  id: string;
  nombre: string;
  productos: number;
}

export interface Producto {
  id: string;
  /** Tienda o almacén al que pertenece: cada ubicación tiene su propio catálogo. */
  ubicacionId: string;
  nombre: string;
  descripcion: string | null;
  categoria: { id: string; nombre: string };
  precio: number;
  unidad: Unidad;
  unidadNombre: string | null;
  codigoBarras: string | null;
  perecible: boolean;
  stockMinimo: number;
  tieneFoto: boolean;
  activo: boolean;
}

export interface FiltroProductos {
  /** Solo los productos de esta tienda o almacén. */
  ubicacionId?: string;
  buscar?: string;
  categoriaId?: string;
  incluirInactivos?: boolean;
  /** Solo activos o solo inactivos; sin valor, según incluirInactivos. */
  activo?: boolean;
  orden?: "nombre" | "precio" | "categoria" | "reciente";
  direccion?: "asc" | "desc";
}

export interface CategoriaRepository {
  /** Con ubicación, cuenta solo los productos activos de esa tienda o almacén. */
  listar(negocioId: string, ubicacionId?: string): Promise<Categoria[]>;
  existe(negocioId: string, id: string): Promise<boolean>;
  nombreEnUso(negocioId: string, nombre: string): Promise<boolean>;
  crear(negocioId: string, nombre: string): Promise<Categoria>;
}

export interface ProductoRepository {
  buscar(negocioId: string, id: string): Promise<Producto | null>;
  buscarPorCodigo(negocioId: string, codigo: string, ubicacionId?: string): Promise<Producto | null>;
  codigoEnUso(negocioId: string, ubicacionId: string, codigo: string, exceptoId?: string): Promise<boolean>;
  listar(
    negocioId: string,
    filtro: FiltroProductos,
    paginacion: Paginacion,
  ): Promise<{ datos: Producto[]; total: number }>;
  crear(negocioId: string, ubicacionId: string, datos: ProductoValido): Promise<Producto>;
  actualizar(
    negocioId: string,
    id: string,
    datos: Partial<ProductoValido> & { activo?: boolean },
  ): Promise<Producto>;
  claveDeFoto(negocioId: string, id: string): Promise<string | null>;
  guardarClaveFoto(negocioId: string, id: string, clave: string): Promise<Producto>;
}

/** Lo que Catálogo necesita saber de una ubicación (lo provee Plataforma). */
export interface UbicacionesCatalogo {
  buscarUbicacion(negocioId: string, id: string): Promise<{ id: string; sucursalId: string | null } | null>;
}

/** Puerto de almacenamiento de fotos: disco en desarrollo, Cloudflare R2 en producción. */
export interface AlmacenImagenes {
  guardar(clave: string, contenido: Buffer, tipo: FormatoImagen): Promise<void>;
  obtener(clave: string): Promise<{ contenido: Buffer; tipo: string } | null>;
}
