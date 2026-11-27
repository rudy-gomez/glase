/**
 * Contrato público del módulo Inventario.
 * Ventas lo usa para descontar y devolver stock dentro de la transacción de la venta (RF10, RF15).
 */
import type { PrismaClient } from "@prisma/client";
import { UnidadDeTrabajoPrisma } from "../../shared/transacciones/unidad-de-trabajo-prisma";
import type { Seguridad } from "../acceso";
import { ConsultarInventario } from "./aplicacion/consultar-inventario";
import { DarBajaLote } from "./aplicacion/dar-baja-lote";
import type { CatalogoConsulta, ContextoInventario, UbicacionesConsulta } from "./aplicacion/puertos";
import { RegistrarAjuste } from "./aplicacion/registrar-ajuste";
import { RegistrarIngreso } from "./aplicacion/registrar-ingreso";
import { RegistrarMerma } from "./aplicacion/registrar-salida";
import { ConsultasInventarioPrisma, ContextoInventarioPrisma } from "./infraestructura/inventario-prisma";
import { crearStockParaVentas } from "./aplicacion/stock-para-ventas";
import { crearRutasInventario } from "./presentacion/inventario.routes";
import type { TransaccionPrisma } from "../../shared/transacciones/unidad-de-trabajo-prisma";

export type { CatalogoConsulta, UbicacionesConsulta };
export type { StockParaVentas } from "./aplicacion/stock-para-ventas";

interface DependenciasExternas {
  catalogo: CatalogoConsulta;
  ubicaciones: UbicacionesConsulta;
}

export function crearModuloInventario(prisma: PrismaClient, { catalogo, ubicaciones }: DependenciasExternas) {
  // Cada operación de stock recibe un contexto conectado a su propia transacción.
  const uow = new UnidadDeTrabajoPrisma<ContextoInventario>(prisma, (tx) => new ContextoInventarioPrisma(tx));
  const consultas = new ConsultasInventarioPrisma(prisma);
  const consultar = new ConsultarInventario(consultas, ubicaciones);

  return {
    /** Operaciones de stock conectadas a la transacción `tx` de otro módulo. */
    paraVentas: (tx: TransaccionPrisma) => crearStockParaVentas(new ContextoInventarioPrisma(tx)),

    /** Productos con precio y unidades vendibles en una tienda (CA-06.10). */
    productosParaVenta: consultar.paraVenta.bind(consultar),

    crearRouter(seguridad: Seguridad) {
      return crearRutasInventario(
        {
          registrarIngreso: new RegistrarIngreso(uow, catalogo, ubicaciones),
          registrarMerma: new RegistrarMerma(uow, catalogo, ubicaciones),
          registrarAjuste: new RegistrarAjuste(uow, catalogo, ubicaciones),
          darBajaLote: new DarBajaLote(uow, ubicaciones),
          consultar,
        },
        seguridad,
      );
    },
  };
}
