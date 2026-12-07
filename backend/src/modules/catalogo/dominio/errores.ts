import { conflicto, noEncontrado, reglaIncumplida } from "../../../shared/dominio/errores";

export const productoNoEncontrado = () =>
  noEncontrado("PRODUCTO_NO_ENCONTRADO", "No se encontró el producto.");

export const categoriaNoEncontrada = () =>
  reglaIncumplida("CATEGORIA_INVALIDA", "La categoría no existe en el negocio.");

export const categoriaEnUso = () => conflicto("CATEGORIA_EN_USO", "Ya existe una categoría con ese nombre.");

export const codigoEnUso = () =>
  conflicto("CODIGO_EN_USO", "Otro producto del negocio ya usa ese código de barras.");

export const fotoNoEncontrada = () => noEncontrado("FOTO_NO_ENCONTRADA", "El producto no tiene foto.");

export const galeriaLlena = (maximo: number) =>
  conflicto("GALERIA_LLENA", `El producto ya tiene ${maximo} fotos extra. Quita una para agregar otra.`);

export const modeloNoEncontrado = () =>
  noEncontrado("MODELO_NO_ENCONTRADO", "El producto no tiene modelo 3D.");
