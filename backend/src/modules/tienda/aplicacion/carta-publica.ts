import { tiendaNoEncontrada } from "../dominio/errores";
import type { AlmacenTienda, CartaConsulta, ImagenTienda, TiendaPublica, TiendaRepository } from "./puertos";

/**
 * La tienda virtual que cualquiera puede ver en glase.app/<enlace>.
 * Solo se muestra si el negocio está activo, tiene el módulo y la publicó.
 */
export class CartaPublica {
  constructor(
    private readonly tiendas: TiendaRepository,
    private readonly carta: CartaConsulta,
    private readonly almacen: AlmacenTienda,
  ) {}

  async tienda(slug: string): Promise<TiendaPublica> {
    const tienda = await this.tiendas.buscarPorSlug(slug);
    if (!tienda || !tienda.habilitada || !tienda.publicada || !tienda.negocioActivo)
      throw tiendaNoEncontrada();
    return tienda;
  }

  async ver(slug: string) {
    const tienda = await this.tienda(slug);
    const productos = await this.carta.productos(tienda.negocioId);

    // Solo las categorías con productos, en el orden en que aparecen.
    const categorias = [...new Map(productos.map((p) => [p.categoria.id, p.categoria])).values()];

    return {
      tienda: {
        slug: tienda.slug,
        nombre: tienda.nombre,
        descripcion: tienda.descripcion,
        colorMarca: tienda.colorMarca,
        whatsapp: tienda.whatsapp,
        direccion: tienda.direccion,
        horario: tienda.horario,
        instagram: tienda.instagram,
        sitio: tienda.sitio,
        tieneLogo: tienda.tieneLogo,
        tienePortada: tienda.tienePortada,
        version: tienda.actualizadaEn,
      },
      categorias,
      productos,
    };
  }

  async imagen(slug: string, imagen: ImagenTienda) {
    const tienda = await this.tienda(slug);
    return this.archivo(await this.tiendas.claveImagen(tienda.negocioId, imagen));
  }

  async archivoDeProducto(slug: string, productoId: string, tipo: "foto" | "modelo") {
    const tienda = await this.tienda(slug);
    return this.archivo(await this.carta.claveArchivo(tienda.negocioId, productoId, tipo));
  }

  async fotoDeGaleria(slug: string, productoId: string, referencia: string) {
    const tienda = await this.tienda(slug);
    return this.archivo(await this.carta.claveDeGaleria(tienda.negocioId, productoId, referencia));
  }

  private async archivo(clave: string | null) {
    const archivo = clave ? await this.almacen.obtener(clave) : null;
    if (!archivo) throw tiendaNoEncontrada();
    return archivo;
  }
}
