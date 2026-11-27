import type { Actor } from "../../../shared/dominio/actor";

/** Permisos que el administrador puede otorgar a un empleado (spec 002). */
export const PERMISOS = [
  "catalogo.gestionar",
  "inventario.consultar",
  "inventario.ingresar",
  "inventario.merma",
  "inventario.ajustar",
  "caja.operar",
  "caja.retirar",
  "ventas.registrar",
  "ventas.anular",
] as const;

export type Permiso = (typeof PERMISOS)[number];

export function esPermiso(valor: string): valor is Permiso {
  return (PERMISOS as readonly string[]).includes(valor);
}

/**
 * El administrador tiene todos los permisos de su negocio.
 * El superadministrador no opera dentro de los negocios.
 */
export function tienePermiso(actor: Actor, permiso: Permiso): boolean {
  if (actor.rol === "ADMIN") return true;
  if (actor.rol === "EMPLEADO") return actor.permisos.includes(permiso);
  return false;
}

export function operaEnSucursal(actor: Actor, sucursalId: string): boolean {
  if (actor.rol === "ADMIN") return true;
  return actor.sucursalIds.includes(sucursalId);
}
