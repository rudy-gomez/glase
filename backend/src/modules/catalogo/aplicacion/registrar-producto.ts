import { recortar } from "../../../shared/dominio/texto";
import { categoriaEnUso, categoriaNoEncontrada, codigoEnUso } from "../dominio/errores";
import { type DatosProducto, prepararProducto } from "../dominio/producto";
import type { CategoriaRepository, Producto, ProductoRepository } from "./puertos";

/** CA-03.1 a CA-03.3: registra un producto con o sin código de barras. */
export class RegistrarProducto {
  constructor(
    private readonly productos: ProductoRepository,
    private readonly categorias: CategoriaRepository,
  ) {}

  async ejecutar(negocioId: string, datos: DatosProducto): Promise<Producto> {
    const producto = prepararProducto(datos);

    if (!(await this.categorias.existe(negocioId, producto.categoriaId))) {
      throw categoriaNoEncontrada();
    }

    // El código solo debe ser único dentro del negocio; otro negocio puede usar el mismo.
    if (producto.codigoBarras && (await this.productos.codigoEnUso(negocioId, producto.codigoBarras))) {
      throw codigoEnUso();
    }

    return this.productos.crear(negocioId, producto);
  }
}

/** R6: registra una categoría con nombre único dentro del negocio. */
export class RegistrarCategoria {
  constructor(private readonly categorias: CategoriaRepository) {}

  async ejecutar(negocioId: string, nombre: string) {
    const limpio = recortar(nombre);

    if (await this.categorias.nombreEnUso(negocioId, limpio)) {
      throw categoriaEnUso();
    }

    return this.categorias.crear(negocioId, limpio);
  }
}
