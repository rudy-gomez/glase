import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { paginar, type Paginacion } from "../../../shared/http/paginacion";
import { sesionNoAbierta, sinTiendaEnSucursal, ventaNoEncontrada } from "../dominio/errores";
import type {
  FiltroVentas,
  ProductosParaVentaConsulta,
  SesionesCajaConsulta,
  UbicacionesVenta,
  VentaRepository,
} from "./puertos";

/** CA-06.10, CA-06.18 y CA-06.19: productos para vender, listado y detalle. */
export class ConsultarVentas {
  constructor(
    private readonly ventas: VentaRepository,
    private readonly sesiones: SesionesCajaConsulta,
    private readonly ubicaciones: UbicacionesVenta,
    private readonly inventario: ProductosParaVentaConsulta,
  ) {}

  /** Productos de la tienda donde está la caja abierta del usuario. */
  async productos(
    actor: ActorDeNegocio,
    filtro: { buscar?: string; categoriaId?: string },
    paginacion: Paginacion,
  ) {
    const sesion = await this.sesiones.sesionAbiertaDe(actor.negocioId, actor.usuarioId);
    if (!sesion) throw sesionNoAbierta();

    const [tienda] = await this.ubicaciones.tiendasDeSucursales(actor.negocioId, [sesion.sucursal.id]);
    if (!tienda) throw sinTiendaEnSucursal();

    return this.inventario.productosParaVenta(actor, tienda, filtro, paginacion);
  }

  async listar(
    actor: ActorDeNegocio,
    filtro: Omit<FiltroVentas, "sucursalIds"> & { sucursalId?: string },
    paginacion: Paginacion,
  ) {
    const { sucursalId, ...resto } = filtro;

    // El empleado solo ve las ventas de sus sucursales.
    const sucursalIds =
      actor.rol === "ADMIN"
        ? sucursalId && [sucursalId]
        : sucursalId
          ? actor.sucursalIds.filter((id) => id === sucursalId)
          : actor.sucursalIds;

    const { datos, total } = await this.ventas.listar(
      actor.negocioId,
      { ...resto, sucursalIds: sucursalIds || undefined },
      paginacion,
    );
    return paginar(datos, total, paginacion);
  }

  async detalle(actor: ActorDeNegocio, id: string) {
    const venta = await this.ventas.detalle(actor.negocioId, id);
    if (!venta || (actor.rol === "EMPLEADO" && !actor.sucursalIds.includes(venta.sucursalId))) {
      throw ventaNoEncontrada();
    }
    return venta;
  }
}
