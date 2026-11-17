import { conflicto, noEncontrado, reglaIncumplida } from "../../../shared/dominio/errores";

export const negocioNoEncontrado = () => noEncontrado("NEGOCIO_NO_ENCONTRADO", "No se encontró el negocio.");

export const sucursalNoEncontrada = () =>
  noEncontrado("SUCURSAL_NO_ENCONTRADA", "No se encontró la sucursal.");

export const nombreSucursalEnUso = () =>
  conflicto("NOMBRE_EN_USO", "Ya existe una sucursal con ese nombre en el negocio.");

export const nombreUbicacionEnUso = () =>
  conflicto("NOMBRE_EN_USO", "Ya existe una ubicación con ese nombre en el negocio.");

export const correoAdministradorEnUso = () =>
  conflicto("CORREO_EN_USO", "El correo del administrador ya está registrado.");

export const planNoEncontrado = () => noEncontrado("PLAN_NO_ENCONTRADO", "No se encontró el plan.");

export const planNoDisponible = () =>
  reglaIncumplida("PLAN_NO_DISPONIBLE", "Elige un plan activo para el negocio.");

export const nombrePlanEnUso = () => conflicto("NOMBRE_EN_USO", "Ya existe un plan con ese nombre.");

export const negocioSinPlan = () =>
  reglaIncumplida("NEGOCIO_SIN_PLAN", "Asigna un plan al negocio antes de registrar pagos.");
