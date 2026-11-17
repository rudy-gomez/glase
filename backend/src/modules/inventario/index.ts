/**
 * Contrato público del módulo Inventario.
 * En el sprint de Ventas expondrá el descuento de stock para la venta atómica (RF10).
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
import { crearRutasInventario } from "./presentacion/inventario.routes";

export type { CatalogoConsulta, UbicacionesConsulta };

interface DependenciasExternas {
  catalogo: CatalogoConsulta;
  ubicaciones: UbicacionesConsulta;
}

export function crearModuloInventario(prisma: PrismaClient, { catalogo, ubicaciones }: DependenciasExternas) {
  // Cada operación de stock recibe un contexto conectado a su propia transacción.
  const uow = new UnidadDeTrabajoPrisma<ContextoInventario>(prisma, (tx) => new ContextoInventarioPrisma(tx));
  const consultas = new ConsultasInventarioPrisma(prisma);

  return {
    crearRouter(seguridad: Seguridad) {
      return crearRutasInventario(
        {
          registrarIngreso: new RegistrarIngreso(uow, catalogo, ubicaciones),
          registrarMerma: new RegistrarMerma(uow, catalogo, ubicaciones),
          registrarAjuste: new RegistrarAjuste(uow, catalogo, ubicaciones),
          darBajaLote: new DarBajaLote(uow, ubicaciones),
          consultar: new ConsultarInventario(consultas, ubicaciones),
        },
        seguridad,
      );
    },
  };
}
