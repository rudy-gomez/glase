import { conflicto, noEncontrado, reglaIncumplida } from "../../../shared/dominio/errores";

export const cajaNoEncontrada = () =>
  noEncontrado("CAJA_NO_ENCONTRADA", "No se encontró la caja o no tienes acceso a ella.");

export const sesionNoEncontrada = () =>
  noEncontrado("SESION_CAJA_NO_ENCONTRADA", "No se encontró la sesión de caja.");

export const sucursalNoEncontrada = () =>
  noEncontrado("SUCURSAL_NO_ENCONTRADA", "No se encontró la sucursal o está inactiva.");

export const cajaDuplicada = () =>
  conflicto("CAJA_DUPLICADA", "Ya existe una caja con ese nombre en la sucursal.");

export const cajaOcupada = () => conflicto("CAJA_OCUPADA", "La caja ya está abierta por otra persona.");

export const sesionYaAbierta = () =>
  conflicto("SESION_YA_ABIERTA", "Ya tienes una caja abierta. Ciérrala antes de abrir otra.");

export const sesionNoAbierta = () =>
  conflicto("SESION_NO_ABIERTA", "No hay una sesión de caja abierta. Abre tu caja para continuar.");

export const fueraDeTurno = () =>
  reglaIncumplida("FUERA_DE_TURNO", "Solo puedes abrir caja durante tu turno en esta sucursal.");

export const sucursalInactiva = () =>
  reglaIncumplida("SUCURSAL_INACTIVA", "La sucursal está inactiva y no puede abrir cajas.");

export const cajaInactiva = () => reglaIncumplida("CAJA_INACTIVA", "La caja está desactivada.");

export const efectivoInsuficiente = (disponible: string) =>
  reglaIncumplida("EFECTIVO_INSUFICIENTE", `En caja solo hay S/ ${disponible} en efectivo.`);
