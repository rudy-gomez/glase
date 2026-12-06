/**
 * Contrato público del módulo Tienda: la tienda virtual de cada negocio,
 * sus mesas con QR y los pedidos que se preparan y se cobran por mesa.
 * Usa Plataforma (sucursales), Caja (atención abierta) y Ventas (cobro) solo por sus contratos.
 */
import type { PrismaClient } from "@prisma/client";
import type { Seguridad } from "../acceso";
import { CartaPublica } from "./aplicacion/carta-publica";
import { ConfigurarTienda } from "./aplicacion/configurar-tienda";
import { GestionarMesas } from "./aplicacion/gestionar-mesas";
import { PedidosMesa } from "./aplicacion/pedidos-mesa";
import type {
  AlmacenTienda,
  AtencionTienda,
  CobroTienda,
  FormatoImagen,
  SucursalesTienda,
} from "./aplicacion/puertos";
import {
  CartaConsultaPrisma,
  MesaRepositoryPrisma,
  PaseRepositoryPrisma,
  PedidoRepositoryPrisma,
  TiendaRepositoryPrisma,
} from "./infraestructura/tienda-prisma";
import { crearRutasTienda, type OpcionesRutasTienda } from "./presentacion/tienda.routes";

interface DependenciasExternas {
  sucursales: SucursalesTienda;
  atencion: AtencionTienda;
  /** Caja y Ventas: para cobrar la cuenta de una mesa con una venta normal. */
  cobro: CobroTienda;
  almacen: AlmacenTienda;
  detectarImagen: (contenido: Buffer) => FormatoImagen;
}

export function crearModuloTienda(prisma: PrismaClient, dependencias: DependenciasExternas) {
  const tiendas = new TiendaRepositoryPrisma(prisma);
  const mesas = new MesaRepositoryPrisma(prisma);
  const carta = new CartaConsultaPrisma(prisma);
  const configurar = new ConfigurarTienda(tiendas, dependencias.almacen, dependencias.detectarImagen);

  return {
    crearRouter(seguridad: Seguridad, opciones: OpcionesRutasTienda) {
      return crearRutasTienda(
        {
          configurar,
          mesas: new GestionarMesas(mesas, dependencias.sucursales, configurar),
          pedidos: new PedidosMesa(
            mesas,
            new PaseRepositoryPrisma(prisma),
            new PedidoRepositoryPrisma(prisma),
            tiendas,
            carta,
            dependencias.atencion,
            undefined,
            dependencias.cobro,
          ),
          carta: new CartaPublica(tiendas, carta, dependencias.almacen),
        },
        seguridad,
        opciones,
      );
    },
  };
}
