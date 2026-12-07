import { enlaceEnUso, enlaceInvalido, imagenNoEncontrada, moduloNoHabilitado } from "../dominio/errores";
import { esEnlaceValido, sugerirEnlace } from "../dominio/enlace";
import { SITIO_POR_DEFECTO } from "../dominio/sitio";
import type { AlmacenTienda, DatosTienda, FormatoImagen, ImagenTienda, TiendaRepository } from "./puertos";

const EXTENSION = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

/** Página pública del negocio: sus datos, su logo y su portada. Solo con el módulo habilitado. */
export class ConfigurarTienda {
  constructor(
    private readonly tiendas: TiendaRepository,
    private readonly almacen: AlmacenTienda,
    private readonly detectarImagen: (contenido: Buffer) => FormatoImagen,
  ) {}

  async exigirHabilitada(negocioId: string) {
    if (!(await this.tiendas.habilitada(negocioId))) throw moduloNoHabilitado();
  }

  /** La tienda guardada o, si aún no existe, un borrador con el enlace sugerido. */
  async obtener(negocioId: string) {
    await this.exigirHabilitada(negocioId);
    const tienda = await this.tiendas.buscar(negocioId);
    if (tienda) return tienda;

    const nombre = await this.tiendas.nombreNegocio(negocioId);
    let slug = sugerirEnlace(nombre);
    if (await this.tiendas.slugEnUso(slug, negocioId)) slug = `${slug.slice(0, 35)}-${negocioId.slice(0, 4)}`;

    return {
      negocioId,
      nombre,
      slug,
      descripcion: null,
      colorMarca: "#1b4636",
      whatsapp: null,
      direccion: null,
      horario: null,
      instagram: null,
      publicada: false,
      sitio: SITIO_POR_DEFECTO,
      tieneLogo: false,
      tienePortada: false,
      actualizadaEn: null,
    };
  }

  async guardar(negocioId: string, datos: DatosTienda) {
    await this.exigirHabilitada(negocioId);
    if (!esEnlaceValido(datos.slug)) throw enlaceInvalido();
    if (await this.tiendas.slugEnUso(datos.slug, negocioId)) throw enlaceEnUso();

    return this.tiendas.guardar(negocioId, datos);
  }

  async subirImagen(negocioId: string, imagen: ImagenTienda, contenido: Buffer) {
    await this.exigirHabilitada(negocioId);
    if (!(await this.tiendas.buscar(negocioId))) {
      // La imagen se cuelga de una tienda existente: primero se guardan sus datos.
      await this.guardar(negocioId, { ...(await this.obtener(negocioId)) });
    }

    const tipo = this.detectarImagen(contenido);
    const clave = `${negocioId}/tienda-${imagen}-${Date.now()}.${EXTENSION[tipo]}`;
    await this.almacen.guardar(clave, contenido, tipo);

    return this.tiendas.guardarImagen(negocioId, imagen, clave);
  }

  async obtenerImagen(negocioId: string, imagen: ImagenTienda) {
    const clave = await this.tiendas.claveImagen(negocioId, imagen);
    const archivo = clave ? await this.almacen.obtener(clave) : null;
    if (!archivo) throw imagenNoEncontrada();
    return archivo;
  }
}
