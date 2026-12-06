/**
 * Contrato público del módulo Ventas.
 * La venta une, en una sola transacción, sus propias tablas con el stock de Inventario
 * y el cobro de Caja, cada uno a través del contrato público de su módulo (RF10).
 */
import type { PrismaClient } from "@prisma/client";
import type { TransaccionPrisma } from "../../shared/transacciones/unidad-de-trabajo-prisma";
import { UnidadDeTrabajoPrisma } from "../../shared/transacciones/unidad-de-trabajo-prisma";
import type { Seguridad } from "../acceso";
import type { CajaParaVentas } from "../caja";
import type { StockParaVentas } from "../inventario";
import { AnularVenta } from "./aplicacion/anular-venta";
import type { ActorDeNegocio } from "../../shared/dominio/actor";
import { ConfirmarVenta, type DatosVenta } from "./aplicacion/confirmar-venta";
import { ConsultarVentas } from "./aplicacion/consultar-ventas";
import type {
  CatalogoVenta,
  ContextoVenta,
  ProductosParaVentaConsulta,
  SesionesCajaConsulta,
  UbicacionesVenta,
} from "./aplicacion/puertos";
import { ExportadorVentasExcel } from "./infraestructura/excel-ventas";
import { EscriturasVentasPrisma, VentaRepositoryPrisma } from "./infraestructura/ventas-prisma";
import { crearRutasVentas } from "./presentacion/ventas.routes";

interface DependenciasExternas {
  catalogo: CatalogoVenta;
  ubicaciones: UbicacionesVenta;
  sesiones: SesionesCajaConsulta;
  inventario: ProductosParaVentaConsulta;
  /** Fábricas que conectan Inventario y Caja a la transacción de la venta. */
  stockEn: (tx: TransaccionPrisma) => StockParaVentas;
  cajaEn: (tx: TransaccionPrisma) => CajaParaVentas;
}

export function crearModuloVentas(prisma: PrismaClient, dependencias: DependenciasExternas) {
  const ventas = new VentaRepositoryPrisma(prisma);

  // R5: los tres módulos escriben sobre la misma transacción `tx`.
  const uow = new UnidadDeTrabajoPrisma<ContextoVenta>(prisma, (tx) => ({
    ventas: new EscriturasVentasPrisma(tx),
    stock: dependencias.stockEn(tx),
    caja: dependencias.cajaEn(tx),
  }));

  const confirmarVenta = new ConfirmarVenta(uow, ventas, dependencias.catalogo, dependencias.ubicaciones);

  return {
    /** Registra una venta como en Vender (lo usa Tienda para cobrar la cuenta de una mesa). */
    registrarVenta: async (actor: ActorDeNegocio, datos: DatosVenta) =>
      (await confirmarVenta.ejecutar(actor, datos)).venta,

    crearRouter(seguridad: Seguridad) {
      return crearRutasVentas(
        {
          confirmarVenta,
          anularVenta: new AnularVenta(uow, ventas),
          consultar: new ConsultarVentas(
            ventas,
            dependencias.sesiones,
            dependencias.ubicaciones,
            dependencias.inventario,
            new ExportadorVentasExcel(),
          ),
        },
        seguridad,
      );
    },
  };
}
