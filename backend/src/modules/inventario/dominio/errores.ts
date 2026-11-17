import { noEncontrado, reglaIncumplida } from "../../../shared/dominio/errores";

export const stockInsuficiente = (disponible: number) =>
  reglaIncumplida(
    "STOCK_INSUFICIENTE",
    disponible === 0
      ? "No hay stock disponible de este producto."
      : `Solo hay ${disponible} disponibles de este producto.`,
  );

export const vencimientoRequerido = () =>
  reglaIncumplida("VENCIMIENTO_REQUERIDO", "Los productos perecibles necesitan fecha de vencimiento.");

export const vencimientoPasado = () =>
  reglaIncumplida("VENCIMIENTO_PASADO", "La fecha de vencimiento no puede ser anterior a hoy.");

export const productoInactivo = () =>
  reglaIncumplida("PRODUCTO_INACTIVO", "El producto está desactivado en el catálogo.");

export const productoNoEncontrado = () =>
  noEncontrado("PRODUCTO_NO_ENCONTRADO", "No se encontró el producto.");

export const ubicacionNoEncontrada = () =>
  noEncontrado("UBICACION_NO_ENCONTRADA", "No se encontró la ubicación o no tienes acceso a ella.");

export const loteNoEncontrado = () => noEncontrado("LOTE_NO_ENCONTRADO", "No se encontró el lote.");

export const loteSinSaldo = () => reglaIncumplida("LOTE_SIN_SALDO", "El lote ya no tiene unidades.");

export const loteNoVencido = () =>
  reglaIncumplida("LOTE_NO_VENCIDO", "El lote aún no vence; para retirarlo registra una merma.");

export const ajusteInvalido = () =>
  reglaIncumplida("AJUSTE_INVALIDO", "El ajuste debe ser un entero distinto de 0.");
