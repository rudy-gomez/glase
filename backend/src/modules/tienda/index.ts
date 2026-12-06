/**
 * Contrato público del módulo Tienda: la tienda virtual de cada negocio,
 * sus mesas con QR y los pedidos que llegan a Vender.
 * Usa Plataforma (sucursales) y Caja (atención abierta) solo por sus contratos.
 */
import type { PrismaClient } from "@prisma/client";
import type { Seguridad } from "../acceso";
import { CartaPublica } from "./aplicacion/carta-publica";
import { ConfigurarTienda } from "./aplicacion/configurar-tienda";
import { GestionarMesas } from "./aplicacion/gestionar-mesas";
import { PedidosMesa } from "./aplicacion/pedidos-mesa";
import type { AlmacenTienda, AtencionTienda, FormatoImagen, SucursalesTienda } from "./aplicacion/puertos";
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
          ),
          carta: new CartaPublica(tiendas, carta, dependencias.almacen),
        },
        seguridad,
        opciones,
      );
    },
  };
}
