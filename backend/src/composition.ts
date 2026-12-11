/**
 * Raíz de composición: el único lugar que conoce a todos los módulos
 * y conecta cada contrato con su implementación.
 */
import type { PrismaClient } from "@prisma/client";
import { crearModuloAcceso, type VerificadorGoogle } from "./modules/acceso";
import { crearModuloCaja } from "./modules/caja";
import { crearModuloCatalogo } from "./modules/catalogo";
import type { AlmacenImagenes } from "./modules/catalogo/aplicacion/puertos";
import { crearModuloInventario } from "./modules/inventario";
import { crearModuloPlataforma } from "./modules/plataforma";
import { crearModuloReportes } from "./modules/reportes";
import { crearModuloVentas } from "./modules/ventas";
import type { CacheRedis } from "./shared/cache/cache-redis";

export interface OpcionesComposicion {
  produccion: boolean;
  /** Disco en desarrollo y pruebas; Cloudflare R2 en producción. */
  almacenImagenes: AlmacenImagenes;
  /** Vencimiento de la caché del catálogo; 0 la desactiva. */
  cacheCatalogoMs?: number;
  /** Caché compartida entre réplicas (Redis). Sin ella, cada réplica usa solo su memoria. */
  cacheCompartida?: CacheRedis | null;
  /** Ingreso con Google (opcional). */
  google?: VerificadorGoogle | null;
}

export function componerModulos(prisma: PrismaClient, opciones: OpcionesComposicion) {
  const plataforma = crearModuloPlataforma(prisma);

  const acceso = crearModuloAcceso(prisma, {
    produccion: opciones.produccion,
    sucursalesDelNegocio: plataforma.sucursalesActivas,
    google: opciones.google,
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

  const catalogo = crearModuloCatalogo(
    prisma,
    opciones.almacenImagenes,
    opciones.cacheCatalogoMs ?? 30_000,
    {
      buscarUbicacion: plataforma.buscarUbicacion,
    },
    opciones.cacheCompartida,
  );

  // Inventario conoce productos y ubicaciones solo por sus contratos públicos.
  const inventario = crearModuloInventario(prisma, {
    catalogo: { buscarProducto: catalogo.buscarProducto },
    ubicaciones: {
      buscarUbicacion: plataforma.buscarUbicacion,
      tiendasDeSucursales: plataforma.tiendasDeSucursales,
    },
  });

  // Caja conoce las sucursales solo por el contrato de Plataforma.
  const caja = crearModuloCaja(prisma, {
    sucursales: { sucursalesActivas: plataforma.sucursalesActivas },
  });

  // Ventas une venta, stock y cobro en una sola transacción usando los contratos de cada módulo.
  const ventas = crearModuloVentas(prisma, {
    catalogo: { buscarProducto: catalogo.buscarProducto },
    ubicaciones: { tiendasDeSucursales: plataforma.tiendasDeSucursales },
    sesiones: { sesionAbiertaDe: caja.sesionAbiertaDe },
    inventario: { productosParaVenta: inventario.productosParaVenta },
    stockEn: inventario.paraVentas,
    cajaEn: caja.paraVentas,
  });

  return {
    routers: [
      acceso.router,
      plataformaRouter,
      catalogo.crearRouter(acceso.seguridad),
      inventario.crearRouter(acceso.seguridad),
      caja.crearRouter(acceso.seguridad),
      ventas.crearRouter(acceso.seguridad),
      crearModuloReportes(prisma).crearRouter(acceso.seguridad),
    ],
  };
}
