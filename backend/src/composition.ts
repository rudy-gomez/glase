/**
 * Raíz de composición: el único lugar que conoce a todos los módulos
 * y conecta cada contrato con su implementación.
 */
import type { PrismaClient } from "@prisma/client";
import { crearModuloAcceso } from "./modules/acceso";
import { crearModuloCaja } from "./modules/caja";
import { crearModuloCatalogo } from "./modules/catalogo";
import type { AlmacenImagenes } from "./modules/catalogo/aplicacion/puertos";
import { crearModuloInventario } from "./modules/inventario";
import { crearModuloPlataforma } from "./modules/plataforma";

export interface OpcionesComposicion {
  produccion: boolean;
  /** Disco en desarrollo y pruebas; Cloudflare R2 en producción. */
  almacenImagenes: AlmacenImagenes;
}

export function componerModulos(prisma: PrismaClient, opciones: OpcionesComposicion) {
  const plataforma = crearModuloPlataforma(prisma);

  const acceso = crearModuloAcceso(prisma, {
    produccion: opciones.produccion,
    sucursalesDelNegocio: plataforma.sucursalesActivas,
  });

  // Plataforma crea administradores a través del contrato de Acceso.
  const plataformaRouter = plataforma.crearRouter(acceso.seguridad, {
    correoDisponible: async (email) => {
      const libre = await prisma.usuario.count({ where: { email: email.trim().toLowerCase() } });
      return libre === 0;
    },
    registrar: async (negocioId, datos) => {
      const { empleado, credencialTemporal } = await acceso.registrarEmpleado.ejecutar({
        negocioId,
        ...datos,
        rol: "ADMIN",
      });
      return { id: empleado.id, email: empleado.email, credencialTemporal };
    },
    revocarSesionesDelNegocio: acceso.revocarSesionesDelNegocio,
  });

  const catalogo = crearModuloCatalogo(prisma, opciones.almacenImagenes);

  // Inventario conoce productos y ubicaciones solo por sus contratos públicos.
  const inventario = crearModuloInventario(prisma, {
    catalogo: { buscarProducto: catalogo.buscarProducto },
    ubicaciones: {
      buscarUbicacion: plataforma.buscarUbicacion,
      tiendasDeSucursales: plataforma.tiendasDeSucursales,
    },
  });

  // Caja conoce sucursales y turnos solo por los contratos de Plataforma y Acceso.
  const caja = crearModuloCaja(prisma, {
    sucursales: { sucursalesActivas: plataforma.sucursalesActivas },
    turnos: { tieneTurnoVigente: acceso.tieneTurnoVigente },
  });

  return {
    routers: [
      acceso.router,
      plataformaRouter,
      catalogo.crearRouter(acceso.seguridad),
      inventario.crearRouter(acceso.seguridad),
      caja.crearRouter(acceso.seguridad),
    ],
  };
}
