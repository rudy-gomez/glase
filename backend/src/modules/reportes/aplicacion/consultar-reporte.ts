import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { diasEntre, inicioDelDia, inicioDelDiaSiguiente, sumarDias } from "../../../shared/dominio/fechas";
import { type Periodo, diasDelPeriodo, validarPeriodo } from "../dominio/periodo";
import type { ConsultasReportes, FiltroReporte, GeneradorExcel } from "./puertos";

const redondear = (soles: number) => Math.round(soles * 100) / 100;

export interface DatosReporte extends Periodo {
  sucursalId?: string;
}

/** CA-08.1 a CA-08.7: arma el reporte del periodo y lo exporta a Excel. */
export class ConsultarReporte {
  constructor(
    private readonly consultas: ConsultasReportes,
    private readonly generador: GeneradorExcel,
  ) {}

  private filtro(actor: ActorDeNegocio, datos: DatosReporte): FiltroReporte {
    const periodo = validarPeriodo(datos);
    return {
      negocioId: actor.negocioId,
      inicio: inicioDelDia(periodo.desde),
      fin: inicioDelDiaSiguiente(periodo.hasta),
      sucursalId: datos.sucursalId,
    };
  }

  async resumen(actor: ActorDeNegocio, datos: DatosReporte) {
    const filtro = this.filtro(actor, datos);

    // Periodo anterior de la misma duración, para comparar (p. ej. 7 días contra los 7 previos).
    const dias = diasEntre(datos.desde, datos.hasta) + 1;
    const anteriorDesde = sumarDias(datos.desde, -dias);
    const filtroAnterior = { ...filtro, inicio: inicioDelDia(anteriorDesde), fin: filtro.inicio };

    const [ventas, porDia, porMetodo, productos, mermas, categorias, anterior, sucursales, diaSucursal] =
      await Promise.all([
        this.consultas.resumenVentas(filtro),
        this.consultas.ventasPorDia(filtro),
        this.consultas.cobradoPorMetodo(filtro),
        this.consultas.productosMasVendidos(filtro, 10),
        this.consultas.mermasPorProducto(filtro),
        this.consultas.ventasPorCategoria(filtro),
        this.consultas.resumenVentas(filtroAnterior),
        this.consultas.resumenPorSucursal(filtro),
        this.consultas.ventasPorDiaYSucursal(filtro),
      ]);
    const fechas = diasDelPeriodo(datos);

    // Los días sin ventas se muestran en 0 para que el gráfico no tenga huecos.
    const delDia = new Map(porDia.map((dia) => [dia.fecha, dia]));

    return {
      periodo: { desde: datos.desde, hasta: datos.hasta },
      ventas: {
        ...ventas,
        ticketPromedio: ventas.cantidad > 0 ? redondear(ventas.total / ventas.cantidad) : 0,
      },
      anterior: {
        desde: anteriorDesde,
        hasta: sumarDias(datos.desde, -1),
        cantidad: anterior.cantidad,
        total: anterior.total,
        ticketPromedio: anterior.cantidad > 0 ? redondear(anterior.total / anterior.cantidad) : 0,
        anuladas: anterior.anuladas,
      },
      porDia: fechas.map((fecha) => delDia.get(fecha) ?? { fecha, cantidad: 0, total: 0 }),
      porCategoria: categorias,
      // Comparativa: todas las sucursales del negocio, con su venta diaria alineada a `porDia`.
      porSucursal: sucursales.map((sucursal) => {
        const suyas = new Map(
          diaSucursal.filter((d) => d.sucursalId === sucursal.sucursalId).map((d) => [d.fecha, d.total]),
        );
        return {
          ...sucursal,
          ticketPromedio: sucursal.cantidad > 0 ? redondear(sucursal.total / sucursal.cantidad) : 0,
          porDia: fechas.map((fecha) => suyas.get(fecha) ?? 0),
        };
      }),
      porMetodo: porMetodo.filter((metodo) => metodo.total !== 0),
      productos,
      mermas: {
        unidades: mermas.reduce((total, merma) => total + merma.unidades, 0),
        porProducto: mermas,
      },
    };
  }

  async excel(actor: ActorDeNegocio, datos: DatosReporte): Promise<Buffer> {
    const reporte = await this.resumen(actor, datos);
    const ventas = await this.consultas.ventas(this.filtro(actor, datos));
    return this.generador.generar(reporte, ventas);
  }
}

export type Reporte = Awaited<ReturnType<ConsultarReporte["resumen"]>>;
