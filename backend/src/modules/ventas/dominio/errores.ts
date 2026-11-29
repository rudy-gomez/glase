import { ErrorDominio, conflicto, noEncontrado, reglaIncumplida } from "../../../shared/dominio/errores";

export const ventaNoEncontrada = () => noEncontrado("VENTA_NO_ENCONTRADA", "No se encontró la venta.");

export const productoNoEncontrado = () =>
  noEncontrado("PRODUCTO_NO_ENCONTRADO", "Uno de los productos no existe en tu catálogo.");

export const productoInactivo = (nombre: string) =>
  reglaIncumplida("PRODUCTO_INACTIVO", `${nombre} está desactivado en el catálogo.`);

export const productoRepetido = () =>
  new ErrorDominio("VALIDACION", "PRODUCTO_REPETIDO", "Cada producto debe aparecer una sola vez en la venta.");

export const stockInsuficientePara = (nombre: string, mensaje: string) =>
  reglaIncumplida("STOCK_INSUFICIENTE", `${nombre}: ${mensaje}`);

export const pagoInsuficiente = (falta: string) =>
  reglaIncumplida("PAGO_INSUFICIENTE", `Faltan S/ ${falta} para cubrir el total.`);

export const pagoExcedido = () =>
  reglaIncumplida(
    "PAGO_EXCEDIDO",
    "Solo el efectivo puede superar el total. Ajusta el importe de tarjeta, Yape, Plin o transferencia.",
  );

export const ventaYaAnulada = () => conflicto("VENTA_YA_ANULADA", "La venta ya fue anulada.");

/** Lo usa la infraestructura cuando la base rechaza una clave de idempotencia repetida. */
export const ventaDuplicada = () => conflicto("VENTA_DUPLICADA", "La venta ya fue registrada.");

export const sinTiendaEnSucursal = () =>
  reglaIncumplida("SUCURSAL_SIN_TIENDA", "La sucursal de la caja no tiene una tienda donde vender.");

/** Sin una sesión de caja abierta no se puede cobrar ni devolver (CA-06.16). */
export const sesionNoAbierta = () => conflicto("SESION_NO_ABIERTA", "Abre tu caja antes de vender o anular.");
