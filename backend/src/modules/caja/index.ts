/**
 * Contrato público del módulo Caja.
 * Ventas lo usa para cobrar y devolver dentro de la transacción de la venta (RF10, RF15).
 */
import type { PrismaClient } from "@prisma/client";
import type { TransaccionPrisma } from "../../shared/transacciones/unidad-de-trabajo-prisma";
import { UnidadDeTrabajoPrisma } from "../../shared/transacciones/unidad-de-trabajo-prisma";
import type { Seguridad } from "../acceso";
import { AbrirSesion } from "./aplicacion/abrir-sesion";
import { crearCajaParaVentas } from "./aplicacion/caja-para-ventas";
import { CerrarSesion } from "./aplicacion/cerrar-sesion";
import { ConsultarCaja } from "./aplicacion/consultar-caja";
import type { ContextoCaja, SucursalesConsulta, TurnosConsulta } from "./aplicacion/puertos";
import { RegistrarCaja } from "./aplicacion/registrar-caja";
import { RegistrarRetiro } from "./aplicacion/registrar-retiro";
import { CajaRepositoryPrisma, ContextoCajaPrisma } from "./infraestructura/caja-prisma";
import { crearRutasCaja } from "./presentacion/caja.routes";

export type { CajaParaVentas, ImportePorMetodo } from "./aplicacion/caja-para-ventas";
export type { MetodoPago } from "./dominio/sesion-caja";

interface DependenciasExternas {
  sucursales: SucursalesConsulta;
  turnos: TurnosConsulta;
}

export function crearModuloCaja(prisma: PrismaClient, { sucursales, turnos }: DependenciasExternas) {
  const cajas = new CajaRepositoryPrisma(prisma);
  const uow = new UnidadDeTrabajoPrisma<ContextoCaja>(prisma, (tx) => new ContextoCajaPrisma(tx));

  return {
    /** Operaciones de caja conectadas a la transacción `tx` de otro módulo. */
    paraVentas: (tx: TransaccionPrisma) => crearCajaParaVentas(new ContextoCajaPrisma(tx)),

    /** Sesión abierta del usuario, sin bloquearla (para consultas de Ventas). */
    sesionAbiertaDe: async (negocioId: string, usuarioId: string) => {
      const id = await cajas.sesionAbiertaDeUsuario(negocioId, usuarioId);
      return id ? cajas.buscarSesion(negocioId, id) : null;
    },

    crearRouter(seguridad: Seguridad) {
      return crearRutasCaja(
        {
          registrarCaja: new RegistrarCaja(cajas, sucursales),
          abrirSesion: new AbrirSesion(cajas, sucursales, turnos),
          cerrarSesion: new CerrarSesion(uow, cajas),
          registrarRetiro: new RegistrarRetiro(uow, cajas),
          consultar: new ConsultarCaja(cajas),
        },
        seguridad,
      );
    },
  };
}
