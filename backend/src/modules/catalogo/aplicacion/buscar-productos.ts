import { normalizarBusqueda } from "../../../shared/dominio/texto";
import { type Paginacion, paginar } from "../../../shared/http/paginacion";
import { normalizarCodigoBarras } from "../dominio/codigo-barras";
import { productoNoEncontrado } from "../dominio/errores";
import type { FiltroProductos, Producto, ProductoRepository } from "./puertos";

/** CA-06.1 y CA-06.2: búsqueda por nombre, categoría o código de barras. */
export class BuscarProductos {
  constructor(private readonly productos: ProductoRepository) {}

  async listar(negocioId: string, filtro: FiltroProductos, paginacion: Paginacion) {
    const texto = filtro.buscar ? normalizarBusqueda(filtro.buscar) : undefined;
    const { datos, total } = await this.productos.listar(negocioId, { ...filtro, buscar: texto }, paginacion);

    return paginar(datos, total, paginacion);
  }

  async porId(negocioId: string, id: string): Promise<Producto> {
    const producto = await this.productos.buscar(negocioId, id);
    if (!producto) throw productoNoEncontrado();

    return producto;
  }

  /** Lo que llega del escáner (cámara o lector USB) se normaliza igual que al registrar. */
  async porCodigo(negocioId: string, codigo: string, ubicacionId?: string): Promise<Producto> {
    const normalizado = normalizarCodigoBarras(codigo);
    const producto = normalizado
      ? await this.productos.buscarPorCodigo(negocioId, normalizado, ubicacionId)
      : null;

    if (!producto || !producto.activo) throw productoNoEncontrado();

    return producto;
  }
}
