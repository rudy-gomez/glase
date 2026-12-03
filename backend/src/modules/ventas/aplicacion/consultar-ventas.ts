import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { paginar, type Paginacion } from "../../../shared/http/paginacion";
import { sesionNoAbierta, sinTiendaEnSucursal, ventaNoEncontrada } from "../dominio/errores";
import type {
  ExportadorVentas,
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
    private readonly exportador?: ExportadorVentas,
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
    const { datos, total } = await this.ventas.listar(
      actor.negocioId,
      { ...resto, sucursalIds: this.sucursalesVisibles(actor, sucursalId) },
      paginacion,
    );
    return paginar(datos, total, paginacion);
  }

  /** Excel con las ventas que cumplen los filtros (máximo 5 000). */
  async exportar(
    actor: ActorDeNegocio,
    filtro: Omit<FiltroVentas, "sucursalIds"> & { sucursalId?: string },
    periodo: { desde?: string; hasta?: string },
  ) {
    if (!this.exportador) throw new Error("Exportador de ventas no configurado.");
    const { sucursalId, ...resto } = filtro;
    const sucursalIds = this.sucursalesVisibles(actor, sucursalId);
    const [ventas, cajeros] = await Promise.all([
      this.ventas.paraExportar(actor.negocioId, { ...resto, sucursalIds }, 5000),
      filtro.usuarioId ? this.ventas.cajeros(actor.negocioId, sucursalIds) : Promise.resolve([]),
    ]);

    const fecha = (texto: string) => texto.split("-").reverse().join("/");
    const periodoTexto =
      periodo.desde && periodo.hasta
        ? `Del ${fecha(periodo.desde)} al ${fecha(periodo.hasta)}`
        : periodo.desde
          ? `Desde el ${fecha(periodo.desde)}`
          : periodo.hasta
            ? `Hasta el ${fecha(periodo.hasta)}`
            : "Todas las fechas";
    const METODO: Record<string, string> = {
      EFECTIVO: "Efectivo",
      YAPE: "Yape",
      PLIN: "Plin",
      TARJETA: "Tarjeta",
      TRANSFERENCIA: "Transferencia",
      OTRO: "Otro",
    };
    const filtros = [
      { nombre: "Periodo", valor: periodoTexto },
      {
        nombre: "Personal",
        valor: filtro.usuarioId ? (cajeros.find((c) => c.id === filtro.usuarioId)?.nombre ?? "—") : "Todo el personal",
      },
      { nombre: "Método de pago", valor: filtro.metodo ? (METODO[filtro.metodo] ?? filtro.metodo) : "Todos" },
      {
        nombre: "Estado",
        valor: filtro.estado === "CONFIRMADA" ? "Solo cobradas" : filtro.estado === "ANULADA" ? "Solo anuladas" : "Todas",
      },
      ...(filtro.buscar ? [{ nombre: "Búsqueda", valor: `"${filtro.buscar}"` }] : []),
    ];

    return this.exportador.generar({ ventas, filtros, generadoEn: new Date() });
  }

  /** Para el filtro por personal: solo quienes vendieron en las sucursales que el actor ve. */
  cajeros(actor: ActorDeNegocio, sucursalId?: string) {
    return this.ventas.cajeros(actor.negocioId, this.sucursalesVisibles(actor, sucursalId));
  }

  async detalle(actor: ActorDeNegocio, id: string) {
    const venta = await this.ventas.detalle(actor.negocioId, id);
    if (!venta || (actor.rol === "EMPLEADO" && !actor.sucursalIds.includes(venta.sucursalId))) {
      throw ventaNoEncontrada();
    }
    return venta;
  }

  /** El empleado solo ve las ventas de sus sucursales; el administrador, todas. */
  private sucursalesVisibles(actor: ActorDeNegocio, sucursalId?: string): string[] | undefined {
    if (actor.rol === "ADMIN") return sucursalId ? [sucursalId] : undefined;
    return sucursalId ? actor.sucursalIds.filter((id) => id === sucursalId) : actor.sucursalIds;
  }
}
