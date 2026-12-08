import { recortar } from "../../../shared/dominio/texto";
import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import {
  categoriaEnUso,
  categoriaNoEncontrada,
  codigoEnUso,
  ubicacionNoEncontrada,
} from "../dominio/errores";
import { type DatosProducto, prepararProducto } from "../dominio/producto";
import type { CategoriaRepository, Producto, ProductoRepository, UbicacionesCatalogo } from "./puertos";

/**
 * CA-03.1 a CA-03.3: registra un producto con o sin código de barras
 * en la tienda o almacén elegido; cada ubicación tiene su propio catálogo.
 */
export class RegistrarProducto {
  constructor(
    private readonly productos: ProductoRepository,
    private readonly categorias: CategoriaRepository,
    private readonly ubicaciones: UbicacionesCatalogo,
  ) {}

  async ejecutar(actor: ActorDeNegocio, ubicacionId: string, datos: DatosProducto): Promise<Producto> {
    const { negocioId } = actor;
    const producto = prepararProducto(datos);

    // La ubicación debe ser del negocio; el empleado solo registra en las tiendas de sus sucursales.
    const ubicacion = await this.ubicaciones.buscarUbicacion(negocioId, ubicacionId);
    const esSuya =
      actor.rol !== "EMPLEADO" ||
      (ubicacion?.sucursalId != null && actor.sucursalIds.includes(ubicacion.sucursalId));
    if (!ubicacion || !esSuya) throw ubicacionNoEncontrada();

    if (!(await this.categorias.existe(negocioId, producto.categoriaId))) {
      throw categoriaNoEncontrada();
    }

    // El código solo debe ser único dentro de la ubicación; otra tienda puede usar el mismo.
    if (
      producto.codigoBarras &&
      (await this.productos.codigoEnUso(negocioId, ubicacionId, producto.codigoBarras))
    ) {
      throw codigoEnUso();
    }

    return this.productos.crear(negocioId, ubicacionId, producto);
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
