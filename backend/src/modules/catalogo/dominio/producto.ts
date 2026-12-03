import { ErrorDominio } from "../../../shared/dominio/errores";
import { normalizarBusqueda, recortar } from "../../../shared/dominio/texto";
import { normalizarCodigoBarras } from "./codigo-barras";

export const UNIDADES = ["UNIDAD", "PORCION", "KG", "OTRO"] as const;
export type Unidad = (typeof UNIDADES)[number];

const PRECIO_MAXIMO = 99_999.99;

export interface DatosProducto {
  nombre: string;
  descripcion?: string | null;
  categoriaId: string;
  precio: number;
  unidad?: Unidad;
  /** Obligatorio solo si la unidad es OTRO. */
  unidadNombre?: string | null;
  codigoBarras?: string | null;
  perecible?: boolean;
  stockMinimo?: number;
}

/** Datos listos para guardar, ya validados y normalizados. */
export interface ProductoValido {
  nombre: string;
  nombreBusqueda: string;
  descripcion: string | null;
  categoriaId: string;
  precio: number;
  unidad: Unidad;
  unidadNombre: string | null;
  codigoBarras: string | null;
  perecible: boolean;
  stockMinimo: number;
}

/** R1: precio mayor a 0, en soles y con máximo 2 decimales. */
export function validarPrecio(precio: number): number {
  const centimos = Math.round(precio * 100);
  const tieneMasDecimales = Math.abs(precio * 100 - centimos) > 1e-6;

  if (!Number.isFinite(precio) || precio <= 0 || precio > PRECIO_MAXIMO || tieneMasDecimales) {
    throw new ErrorDominio(
      "REGLA",
      "PRECIO_INVALIDO",
      "El precio debe ser mayor a 0 y tener como máximo 2 decimales.",
    );
  }

  return centimos / 100;
}

/** R5: el stock mínimo es un entero de 0 o más. */
export function validarStockMinimo(valor: number): number {
  if (!Number.isInteger(valor) || valor < 0) {
    throw new ErrorDominio(
      "REGLA",
      "STOCK_MINIMO_INVALIDO",
      "El stock mínimo debe ser un entero de 0 o más.",
    );
  }

  return valor;
}

/** R6: con unidad OTRO se nombra la unidad (1 a 20 caracteres); con las demás no se guarda nombre. */
export function validarUnidad(unidad: Unidad, nombre?: string | null): string | null {
  if (unidad !== "OTRO") return null;
  const limpio = nombre ? recortar(nombre) : "";
  if (limpio.length < 1 || limpio.length > 20) {
    throw new ErrorDominio(
      "REGLA",
      "UNIDAD_INVALIDA",
      "Escribe el nombre de la unidad (hasta 20 caracteres), por ejemplo: docena.",
    );
  }
  return limpio.toLowerCase();
}

export function prepararProducto(datos: DatosProducto): ProductoValido {
  const nombre = recortar(datos.nombre);
  const descripcion = datos.descripcion ? recortar(datos.descripcion) : null;

  const unidad = datos.unidad ?? "UNIDAD";

  return {
    nombre,
    nombreBusqueda: normalizarBusqueda(nombre),
    descripcion: descripcion || null,
    categoriaId: datos.categoriaId,
    precio: validarPrecio(datos.precio),
    unidad,
    unidadNombre: validarUnidad(unidad, datos.unidadNombre),
    codigoBarras: normalizarCodigoBarras(datos.codigoBarras),
    perecible: datos.perecible ?? true,
    stockMinimo: validarStockMinimo(datos.stockMinimo ?? 0),
  };
}
