import type { CacheMemoria } from "../../../shared/cache/cache-memoria";
import type { Paginacion } from "../../../shared/http/paginacion";
import type { CategoriaRepository, FiltroProductos, ProductoRepository } from "../aplicacion/puertos";

/**
 * Decoradores con caché de los repositorios del catálogo (patrón Decorator).
 * Implementan el mismo puerto: los casos de uso no saben que existe la caché.
 *
 * Se guardan la búsqueda de productos y la lista de categorías. `buscar` (un producto
 * por id) no se guarda: Ventas lo usa para tomar el precio vigente al confirmar.
 */
export class ProductoRepositoryConCache implements ProductoRepository {
  constructor(
    private readonly repositorio: ProductoRepository,
    private readonly cache: CacheMemoria,
  ) {}

  listar(negocioId: string, filtro: FiltroProductos, paginacion: Paginacion) {
    const clave = `${negocioId}:productos:${JSON.stringify(filtro)}:${paginacion.pagina}:${paginacion.porPagina}`;
    return this.cache.obtener(clave, () => this.repositorio.listar(negocioId, filtro, paginacion));
  }

  buscar(negocioId: string, id: string) {
    return this.repositorio.buscar(negocioId, id);
  }

  buscarPorCodigo(negocioId: string, codigo: string) {
    return this.repositorio.buscarPorCodigo(negocioId, codigo);
  }

  codigoEnUso(negocioId: string, codigo: string, exceptoId?: string) {
    return this.repositorio.codigoEnUso(negocioId, codigo, exceptoId);
  }

  claveDeFoto(negocioId: string, id: string) {
    return this.repositorio.claveDeFoto(negocioId, id);
  }

  clavesDeGaleria(negocioId: string, id: string) {
    return this.repositorio.clavesDeGaleria(negocioId, id);
  }

  claveDeModelo(negocioId: string, id: string) {
    return this.repositorio.claveDeModelo(negocioId, id);
  }

  // Toda escritura borra la caché del negocio: la siguiente búsqueda ya ve el cambio.

  async crear(...argumentos: Parameters<ProductoRepository["crear"]>) {
    const producto = await this.repositorio.crear(...argumentos);
    this.cache.invalidar(`${argumentos[0]}:`);
    return producto;
  }

  async actualizar(...argumentos: Parameters<ProductoRepository["actualizar"]>) {
    const producto = await this.repositorio.actualizar(...argumentos);
    this.cache.invalidar(`${argumentos[0]}:`);
    return producto;
  }

  async guardarClaveFoto(...argumentos: Parameters<ProductoRepository["guardarClaveFoto"]>) {
    const producto = await this.repositorio.guardarClaveFoto(...argumentos);
    this.cache.invalidar(`${argumentos[0]}:`);
    return producto;
  }

  async guardarGaleria(...argumentos: Parameters<ProductoRepository["guardarGaleria"]>) {
    const producto = await this.repositorio.guardarGaleria(...argumentos);
    this.cache.invalidar(`${argumentos[0]}:`);
    return producto;
  }

  async guardarClaveModelo(...argumentos: Parameters<ProductoRepository["guardarClaveModelo"]>) {
    const producto = await this.repositorio.guardarClaveModelo(...argumentos);
    this.cache.invalidar(`${argumentos[0]}:`);
    return producto;
  }
}

export class CategoriaRepositoryConCache implements CategoriaRepository {
  constructor(
    private readonly repositorio: CategoriaRepository,
    private readonly cache: CacheMemoria,
  ) {}

  listar(negocioId: string) {
    return this.cache.obtener(`${negocioId}:categorias`, () => this.repositorio.listar(negocioId));
  }

  existe(negocioId: string, id: string) {
    return this.repositorio.existe(negocioId, id);
  }

  nombreEnUso(negocioId: string, nombre: string) {
    return this.repositorio.nombreEnUso(negocioId, nombre);
  }

  async crear(negocioId: string, nombre: string) {
    const categoria = await this.repositorio.crear(negocioId, nombre);
    this.cache.invalidar(`${negocioId}:`);
    return categoria;
  }
}
