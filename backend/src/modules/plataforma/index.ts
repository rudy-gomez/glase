/**
 * Contrato público del módulo Plataforma.
 * Expone consultas de sucursales y ubicaciones para Acceso e Inventario,
 * y la construcción de sus rutas.
 */
import type { PrismaClient } from "@prisma/client";
import type { Seguridad } from "../acceso";
import { CambiarEstadoNegocio } from "./aplicacion/cambiar-estado-negocio";
import type { AltaDeAdministrador, Ubicacion } from "./aplicacion/puertos";
import { RegistrarNegocio } from "./aplicacion/registrar-negocio";
import { EditarSucursal, RegistrarSucursal } from "./aplicacion/registrar-sucursal";
import { RegistrarUbicacion } from "./aplicacion/registrar-ubicacion";
import { ConsultarPlataforma, GestionarPlanes, RegistrarPago } from "./aplicacion/suscripciones";
import {
  NegocioRepositoryPrisma,
  SucursalRepositoryPrisma,
  UbicacionRepositoryPrisma,
} from "./infraestructura/plataforma-prisma";
import { PlanRepositoryPrisma, SuscripcionRepositoryPrisma } from "./infraestructura/suscripciones-prisma";
import { crearRutasPlataforma } from "./presentacion/plataforma.routes";

export type { AltaDeAdministrador, Ubicacion };

export function crearModuloPlataforma(prisma: PrismaClient) {
  const negocios = new NegocioRepositoryPrisma(prisma);
  const sucursales = new SucursalRepositoryPrisma(prisma);
  const ubicaciones = new UbicacionRepositoryPrisma(prisma);
  const planes = new PlanRepositoryPrisma(prisma);
  const suscripciones = new SuscripcionRepositoryPrisma(prisma);

  return {
    /** Sucursales activas de un negocio (las usa Acceso para el administrador). */
    async sucursalesActivas(negocioId: string) {
      const todas = await sucursales.listar(negocioId);
      return todas.filter((s) => s.activa).map(({ id, nombre }) => ({ id, nombre }));
    },

    /** Ubicación del negocio, o null si no existe o es de otro negocio. */
    async buscarUbicacion(negocioId: string, id: string): Promise<Ubicacion | null> {
      const lista = await ubicaciones.listar(negocioId);
      return lista.find((ubicacion) => ubicacion.id === id) ?? null;
    },

    /** Ubicaciones de tienda de las sucursales indicadas. */
    async tiendasDeSucursales(negocioId: string, sucursalIds: string[]) {
      const tiendas = await ubicaciones.listar(negocioId, sucursalIds);
      return tiendas.map((tienda) => tienda.id);
    },

    crearRouter(seguridad: Seguridad, administradores: AltaDeAdministrador) {
      return crearRutasPlataforma(
        {
          registrarNegocio: new RegistrarNegocio(negocios, planes, administradores),
          cambiarEstadoNegocio: new CambiarEstadoNegocio(negocios, planes, administradores),
          registrarSucursal: new RegistrarSucursal(negocios, sucursales),
          editarSucursal: new EditarSucursal(sucursales),
          registrarUbicacion: new RegistrarUbicacion(ubicaciones),
          consultarPlataforma: new ConsultarPlataforma(suscripciones),
          registrarPago: new RegistrarPago(suscripciones, planes),
          planes: new GestionarPlanes(planes),
          negocios,
          sucursales,
          ubicaciones,
        },
        seguridad,
      );
    },
  };
}
