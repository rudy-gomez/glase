import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { normalizarBusqueda } from "../../../shared/dominio/texto";
import { type Paginacion, paginar } from "../../../shared/http/paginacion";
import { estadoExistencia } from "../dominio/existencia";
import { diasEntre, fechaEnLima, sumarDias } from "../../../shared/dominio/fechas";
import { DIAS_AVISO, estadoLote } from "../dominio/lote";
import { verificarUbicacion } from "./acceso-ubicacion";
import type {
  ConsultasInventario,
  FiltroExistencias,
  LoteDetalle,
  TipoMovimiento,
  UbicacionesConsulta,
} from "./puertos";

export interface FiltroHistorial {
  ubicacionId?: string;
  productoId?: string;
  tipo?: TipoMovimiento;
  usuarioId?: string;
  buscar?: string;
  desde?: string;
  hasta?: string;
}

/** CA-04.1, CA-13.1, CA-13.2 y CA-12.1: consultas de inventario (solo lectura). */
export class ConsultarInventario {
  constructor(
    private readonly consultas: ConsultasInventario,
    private readonly ubicaciones: UbicacionesConsulta,
  ) {}

  async resumen(actor: ActorDeNegocio, ubicacionId: string, ahora = new Date()) {
    await verificarUbicacion(this.ubicaciones, actor, ubicacionId);

    const hoy = fechaEnLima(ahora);
    return this.consultas.resumen(actor.negocioId, ubicacionId, hoy, sumarDias(hoy, DIAS_AVISO));
  }

  /** CA-06.10 (Ventas): productos activos con precio y unidades vendibles en la tienda. */
  async paraVenta(
    actor: ActorDeNegocio,
    ubicacionId: string,
    filtro: { buscar?: string; categoriaId?: string },
    paginacion: Paginacion,
    ahora = new Date(),
  ) {
    await verificarUbicacion(this.ubicaciones, actor, ubicacionId);

    const buscar = filtro.buscar ? normalizarBusqueda(filtro.buscar) : undefined;
    const { datos, total } = await this.consultas.paraVenta(
      actor.negocioId,
      ubicacionId,
      fechaEnLima(ahora),
      { ...filtro, buscar },
      paginacion,
    );

    return paginar(datos, total, paginacion);
  }

  async existencias(
    actor: ActorDeNegocio,
    ubicacionId: string,
    filtro: FiltroExistencias,
    paginacion: Paginacion,
    ahora = new Date(),
  ) {
    await verificarUbicacion(this.ubicaciones, actor, ubicacionId);

    const buscar = filtro.buscar ? normalizarBusqueda(filtro.buscar) : undefined;
    const { datos, total } = await this.consultas.existencias(
      actor.negocioId,
      ubicacionId,
      fechaEnLima(ahora),
      { ...filtro, buscar },
      paginacion,
    );

    const conEstado = datos.map((fila) => ({
      ...fila,
      estado: estadoExistencia(fila.disponible, fila.stockMinimo),
    }));

    return paginar(conEstado, total, paginacion);
  }

  async lotes(
    actor: ActorDeNegocio,
    ubicacionId: string,
    filtro: { productoId?: string; vencimiento?: "POR_VENCER" | "VENCIDOS"; dias?: number },
    ahora = new Date(),
  ): Promise<LoteDetalle[]> {
    await verificarUbicacion(this.ubicaciones, actor, ubicacionId);

    const hoy = fechaEnLima(ahora);
    const dias = filtro.dias ?? DIAS_AVISO;

    // POR_VENCER: de hoy a hoy + dias. VENCIDOS: antes de hoy.
    const rango =
      filtro.vencimiento === "POR_VENCER"
        ? { desde: hoy, hasta: sumarDias(hoy, dias) }
        : filtro.vencimiento === "VENCIDOS"
          ? { hasta: sumarDias(hoy, -1) }
          : {};

    const lotes = await this.consultas.lotes(actor.negocioId, ubicacionId, {
      productoId: filtro.productoId,
      ...rango,
    });

    return lotes.map((lote) => ({
      ...lote,
      estado: estadoLote(lote.vencimiento, hoy, dias),
      diasParaVencer: lote.vencimiento ? diasEntre(hoy, lote.vencimiento) : null,
    }));
  }

  async movimientos(actor: ActorDeNegocio, filtro: FiltroHistorial, paginacion: Paginacion) {
    const ubicacionIds = await this.ubicacionesVisibles(actor, filtro.ubicacionId);
    const { ubicacionId: _, ...resto } = filtro;

    const { datos, total } = await this.consultas.movimientos(
      actor.negocioId,
      { ...resto, ubicacionIds, buscar: filtro.buscar ? normalizarBusqueda(filtro.buscar) : undefined },
      paginacion,
    );

    return paginar(datos, total, paginacion);
  }

  /** Personas que aparecen en el historial, para el filtro por responsable. */
  async responsables(actor: ActorDeNegocio, ubicacionId?: string) {
    return this.consultas.responsables(actor.negocioId, await this.ubicacionesVisibles(actor, ubicacionId));
  }

  /**
   * Cantidades que entraron y salieron por día. Incluye los días sin movimientos,
   * para que el gráfico muestre la semana completa y no salte fechas.
   */
  async tendencia(actor: ActorDeNegocio, ubicacionId: string, dias: number, ahora = new Date()) {
    await verificarUbicacion(this.ubicaciones, actor, ubicacionId);

    const hoy = fechaEnLima(ahora);
    const desde = sumarDias(hoy, 1 - dias);
    const filas = await this.consultas.tendencia(actor.negocioId, ubicacionId, desde);

    return Array.from({ length: dias }, (_, i) => {
      const fecha = sumarDias(desde, i);
      return (
        filas.find((fila) => fila.fecha === fecha) ?? {
          fecha,
          ingresos: 0,
          mermas: 0,
          ajustesPositivos: 0,
          ajustesNegativos: 0,
          bajas: 0,
        }
      );
    });
  }

  /** Una ubicación verificada, o todas las que el actor puede ver (el administrador ve todo el negocio). */
  private async ubicacionesVisibles(actor: ActorDeNegocio, ubicacionId?: string) {
    if (ubicacionId) {
      await verificarUbicacion(this.ubicaciones, actor, ubicacionId);
      return [ubicacionId];
    }

    return actor.rol === "EMPLEADO"
      ? this.ubicaciones.tiendasDeSucursales(actor.negocioId, actor.sucursalIds)
      : undefined;
  }
}
