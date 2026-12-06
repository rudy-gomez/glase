import { fotoNoEncontrada, modeloNoEncontrado, productoNoEncontrado } from "../dominio/errores";
import { detectarFormatoImagen } from "../dominio/imagen";
import { validarModelo3d } from "../dominio/modelo3d";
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

/** Modelo 3D (.glb) del producto para la carta y la realidad aumentada. */
export class GestionarModelo {
  constructor(
    private readonly productos: ProductoRepository,
    private readonly almacen: AlmacenImagenes,
  ) {}

  async subir(negocioId: string, productoId: string, contenido: Buffer): Promise<Producto> {
    if (!(await this.productos.buscar(negocioId, productoId))) {
      throw productoNoEncontrado();
    }

    const tipo = validarModelo3d(contenido);
    const clave = `${negocioId}/${productoId}-modelo-${Date.now()}.glb`;

    await this.almacen.guardar(clave, contenido, tipo);
    return this.productos.guardarClaveModelo(negocioId, productoId, clave);
  }

  async quitar(negocioId: string, productoId: string): Promise<Producto> {
    if (!(await this.productos.buscar(negocioId, productoId))) {
      throw productoNoEncontrado();
    }

    return this.productos.guardarClaveModelo(negocioId, productoId, null);
  }

  async obtener(negocioId: string, productoId: string) {
    const clave = await this.productos.claveDeModelo(negocioId, productoId);
    const modelo = clave ? await this.almacen.obtener(clave) : null;

    if (!modelo) throw modeloNoEncontrado();

    return modelo;
  }
}
