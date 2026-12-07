import type { Paginacion } from "../../../shared/http/paginacion";
import type { FormatoImagen } from "../dominio/imagen";
import type { TipoModelo } from "../dominio/modelo3d";
import type { ProductoValido, Unidad } from "../dominio/producto";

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
  unidadNombre: string | null;
  codigoBarras: string | null;
  perecible: boolean;
  stockMinimo: number;
  tieneFoto: boolean;
  /** Referencias de las fotos extra, en orden. */
  galeria: string[];
  tieneModelo: boolean;
  activo: boolean;
}

export interface FiltroProductos {
  buscar?: string;
  categoriaId?: string;
  incluirInactivos?: boolean;
  /** Solo activos o solo inactivos; sin valor, según incluirInactivos. */
  activo?: boolean;
  orden?: "nombre" | "precio" | "categoria" | "reciente";
  direccion?: "asc" | "desc";
}

export interface CategoriaRepository {
  listar(negocioId: string): Promise<Categoria[]>;
  existe(negocioId: string, id: string): Promise<boolean>;
  nombreEnUso(negocioId: string, nombre: string): Promise<boolean>;
  crear(negocioId: string, nombre: string): Promise<Categoria>;
}

export interface ProductoRepository {
  buscar(negocioId: string, id: string): Promise<Producto | null>;
  buscarPorCodigo(negocioId: string, codigo: string): Promise<Producto | null>;
  codigoEnUso(negocioId: string, codigo: string, exceptoId?: string): Promise<boolean>;
  listar(
    negocioId: string,
    filtro: FiltroProductos,
    paginacion: Paginacion,
  ): Promise<{ datos: Producto[]; total: number }>;
  crear(negocioId: string, datos: ProductoValido): Promise<Producto>;
  actualizar(
    negocioId: string,
    id: string,
    datos: Partial<ProductoValido> & { activo?: boolean },
  ): Promise<Producto>;
  claveDeFoto(negocioId: string, id: string): Promise<string | null>;
  guardarClaveFoto(negocioId: string, id: string, clave: string): Promise<Producto>;
  clavesDeGaleria(negocioId: string, id: string): Promise<string[]>;
  guardarGaleria(negocioId: string, id: string, claves: string[]): Promise<Producto>;
  claveDeModelo(negocioId: string, id: string): Promise<string | null>;
  guardarClaveModelo(negocioId: string, id: string, clave: string | null): Promise<Producto>;
}

/** Puerto de almacenamiento de fotos: disco en desarrollo, Cloudflare R2 en producción. */
export interface AlmacenImagenes {
  guardar(clave: string, contenido: Buffer, tipo: FormatoImagen | TipoModelo): Promise<void>;
  obtener(clave: string): Promise<{ contenido: Buffer; tipo: string } | null>;
}
