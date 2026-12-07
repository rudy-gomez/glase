/**
 * Contrato público del módulo Catálogo.
 * Inventario lo usa para validar productos sin conocer sus tablas.
 */
import type { PrismaClient } from "@prisma/client";
import type { Seguridad } from "../acceso";
import { BuscarProductos } from "./aplicacion/buscar-productos";
import { EditarProducto } from "./aplicacion/editar-producto";
import type { AlmacenImagenes, Producto } from "./aplicacion/puertos";
export { ImagenesAzure } from "./infraestructura/imagenes-azure";
import { RegistrarCategoria, RegistrarProducto } from "./aplicacion/registrar-producto";
import { GestionarGaleria, GestionarModelo, ObtenerFoto, SubirFoto } from "./aplicacion/subir-foto";
import { CacheMemoria } from "../../shared/cache/cache-memoria";
import { CategoriaRepositoryConCache, ProductoRepositoryConCache } from "./infraestructura/catalogo-con-cache";
import { CategoriaRepositoryPrisma, ProductoRepositoryPrisma } from "./infraestructura/catalogo-prisma";
import { crearRutasCatalogo } from "./presentacion/catalogo.routes";

export type { Producto };
/** Validación de imágenes por firma binaria, compartida con la Tienda. */
export { detectarFormatoImagen } from "./dominio/imagen";
/** Referencias de la galería, compartidas con la carta pública de la Tienda. */
export { claveDeReferencia, referenciaDe } from "./dominio/galeria";
export { ImagenesLocal } from "./infraestructura/imagenes-local";
export { ImagenesR2 } from "./infraestructura/imagenes-r2";

export function crearModuloCatalogo(prisma: PrismaClient, almacen: AlmacenImagenes, cacheMs: number) {
  // Estrategia de caché (EQ-01): los repositorios se decoran sin que los casos de uso lo noten.
  const cache = new CacheMemoria(cacheMs);
  const productos = new ProductoRepositoryConCache(new ProductoRepositoryPrisma(prisma), cache);
  const categorias = new CategoriaRepositoryConCache(new CategoriaRepositoryPrisma(prisma), cache);

  return {
    /** Producto del negocio, o null si no existe o es de otro negocio. */
    buscarProducto: (negocioId: string, id: string) => productos.buscar(negocioId, id),

    crearRouter(seguridad: Seguridad) {
      return crearRutasCatalogo(
        {
          registrarProducto: new RegistrarProducto(productos, categorias),
          editarProducto: new EditarProducto(productos, categorias),
          buscarProductos: new BuscarProductos(productos),
          registrarCategoria: new RegistrarCategoria(categorias),
          subirFoto: new SubirFoto(productos, almacen),
          obtenerFoto: new ObtenerFoto(productos, almacen),
          galeria: new GestionarGaleria(productos, almacen),
          modelo: new GestionarModelo(productos, almacen),
          categorias,
        },
        seguridad,
      );
    },
  };
}
