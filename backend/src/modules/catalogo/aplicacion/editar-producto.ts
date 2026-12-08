import { categoriaNoEncontrada, codigoEnUso, productoNoEncontrado } from "../dominio/errores";
import { type DatosProducto, prepararProducto } from "../dominio/producto";
import type { CategoriaRepository, Producto, ProductoRepository } from "./puertos";

/** Edita un producto o lo desactiva (CA-03.5); su historial se conserva. */
export class EditarProducto {
  constructor(
    private readonly productos: ProductoRepository,
    private readonly categorias: CategoriaRepository,
  ) {}

  async ejecutar(
    negocioId: string,
    id: string,
    cambios: Partial<DatosProducto> & { activo?: boolean },
  ): Promise<Producto> {
    const actual = await this.productos.buscar(negocioId, id);
    if (!actual) throw productoNoEncontrado();

    // Se combinan los datos actuales con los cambios y se validan juntos.
    const producto = prepararProducto({
      nombre: cambios.nombre ?? actual.nombre,
      descripcion: cambios.descripcion !== undefined ? cambios.descripcion : actual.descripcion,
      categoriaId: cambios.categoriaId ?? actual.categoria.id,
      precio: cambios.precio ?? actual.precio,
      unidad: cambios.unidad ?? actual.unidad,
      unidadNombre: cambios.unidadNombre !== undefined ? cambios.unidadNombre : actual.unidadNombre,
      codigoBarras: cambios.codigoBarras !== undefined ? cambios.codigoBarras : actual.codigoBarras,
      perecible: cambios.perecible ?? actual.perecible,
      stockMinimo: cambios.stockMinimo ?? actual.stockMinimo,
    });

    if (cambios.categoriaId && !(await this.categorias.existe(negocioId, cambios.categoriaId))) {
      throw categoriaNoEncontrada();
    }

    if (
      producto.codigoBarras &&
      (await this.productos.codigoEnUso(negocioId, actual.ubicacionId, producto.codigoBarras, id))
    ) {
      throw codigoEnUso();
    }

    return this.productos.actualizar(negocioId, id, { ...producto, activo: cambios.activo });
  }
}
