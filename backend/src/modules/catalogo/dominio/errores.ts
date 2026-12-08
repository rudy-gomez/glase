import { conflicto, noEncontrado, reglaIncumplida } from "../../../shared/dominio/errores";

export const productoNoEncontrado = () =>
  noEncontrado("PRODUCTO_NO_ENCONTRADO", "No se encontró el producto.");

export const categoriaNoEncontrada = () =>
  reglaIncumplida("CATEGORIA_INVALIDA", "La categoría no existe en el negocio.");

export const categoriaEnUso = () => conflicto("CATEGORIA_EN_USO", "Ya existe una categoría con ese nombre.");

export const codigoEnUso = () =>
  conflicto("CODIGO_EN_USO", "Otro producto de esta ubicación ya usa ese código de barras.");

export const ubicacionNoEncontrada = () =>
  noEncontrado("UBICACION_NO_ENCONTRADA", "No se encontró la tienda o almacén.");

export const fotoNoEncontrada = () => noEncontrado("FOTO_NO_ENCONTRADA", "El producto no tiene foto.");
