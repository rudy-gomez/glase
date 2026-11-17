import { fotoNoEncontrada, productoNoEncontrado } from "../dominio/errores";
import { detectarFormatoImagen } from "../dominio/imagen";
import type { AlmacenImagenes, Producto, ProductoRepository } from "./puertos";

const EXTENSION = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

/** CA-03.4: guarda la foto con un nombre generado por el servidor, separada por negocio. */
export class SubirFoto {
  constructor(
    private readonly productos: ProductoRepository,
    private readonly almacen: AlmacenImagenes,
  ) {}

  async ejecutar(negocioId: string, productoId: string, contenido: Buffer): Promise<Producto> {
    if (!(await this.productos.buscar(negocioId, productoId))) {
      throw productoNoEncontrado();
    }

    const tipo = detectarFormatoImagen(contenido);
    const clave = `${negocioId}/${productoId}-${Date.now()}.${EXTENSION[tipo]}`;

    await this.almacen.guardar(clave, contenido, tipo);
    return this.productos.guardarClaveFoto(negocioId, productoId, clave);
  }
}

/** Entrega la foto solo si el producto es del negocio de la sesión. */
export class ObtenerFoto {
  constructor(
    private readonly productos: ProductoRepository,
    private readonly almacen: AlmacenImagenes,
  ) {}

  async ejecutar(negocioId: string, productoId: string) {
    const clave = await this.productos.claveDeFoto(negocioId, productoId);
    const foto = clave ? await this.almacen.obtener(clave) : null;

    if (!foto) throw fotoNoEncontrada();

    return foto;
  }
}
