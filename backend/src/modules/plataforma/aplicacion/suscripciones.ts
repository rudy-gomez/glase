import type { Actor } from "../../../shared/dominio/actor";
import { fechaEnLima, sumarMeses } from "../../../shared/dominio/fechas";
import { normalizarBusqueda, recortar } from "../../../shared/dominio/texto";
import { type Paginacion, paginar } from "../../../shared/http/paginacion";
import { negocioNoEncontrado, negocioSinPlan, nombrePlanEnUso, planNoEncontrado } from "../dominio/errores";
import { LIMITES } from "../dominio/negocio";
import {
  estadoSuscripcion,
  type EstadoSuscripcion,
  type MetodoPago,
  periodoDelPago,
  validarMonto,
} from "../dominio/suscripcion";
import { reglaIncumplida } from "../../../shared/dominio/errores";
import type {
  DatosPlan,
  FiltroPagos,
  NegocioSuscripcion,
  PlanRepository,
  SuscripcionRepository,
} from "./puertos";

/** Negocio con su estado de suscripción calculado para hoy. */
export type NegocioConEstado = NegocioSuscripcion & {
  estadoSuscripcion: EstadoSuscripcion;
  diasRestantes: number | null;
};

export interface FiltroNegocios {
  buscar?: string;
  estado?: EstadoSuscripcion;
  planId?: string;
  orden?: "vencimiento" | "nombre" | "reciente";
}

// Orden de urgencia para la lista "requieren atención".
const URGENCIA: Record<EstadoSuscripcion, number> = {
  VENCIDA: 0,
  POR_VENCER: 1,
  SIN_PLAN: 2,
  SUSPENDIDA: 3,
  ACTIVA: 4,
};

/** Consultas del panel del superadministrador (HU01 · RF01). */
export class ConsultarPlataforma {
  constructor(private readonly suscripciones: SuscripcionRepository) {}

  private conEstado(negocio: NegocioSuscripcion, hoy: string): NegocioConEstado {
    const { estado, diasRestantes } = estadoSuscripcion(negocio.estado, negocio.suscripcionVence, hoy);
    return { ...negocio, estadoSuscripcion: estado, diasRestantes };
  }

  async negocios(filtro: FiltroNegocios, ahora = new Date()): Promise<NegocioConEstado[]> {
    const hoy = fechaEnLima(ahora);
    const texto = filtro.buscar ? normalizarBusqueda(filtro.buscar) : undefined;

    const lista = (await this.suscripciones.negocios())
      .map((negocio) => this.conEstado(negocio, hoy))
      .filter((n) => !filtro.estado || n.estadoSuscripcion === filtro.estado)
      .filter((n) => !filtro.planId || n.plan?.id === filtro.planId)
      .filter(
        (n) =>
          !texto ||
          normalizarBusqueda(n.nombre).includes(texto) ||
          normalizarBusqueda(n.administrador?.email ?? "").includes(texto),
      );

    const orden = filtro.orden ?? "vencimiento";

    return lista.sort((a, b) => {
      if (orden === "nombre") return a.nombre.localeCompare(b.nombre, "es");
      if (orden === "reciente") return b.creadoEn.getTime() - a.creadoEn.getTime();
      // Por vencimiento: primero lo que vence antes; sin fecha al final.
      return (a.suscripcionVence ?? "9999") < (b.suscripcionVence ?? "9999") ? -1 : 1;
    });
  }

  async detalle(id: string, ahora = new Date()) {
    const negocio = await this.suscripciones.negocio(id);
    if (!negocio) throw negocioNoEncontrado();

    const { datos: pagos } = await this.suscripciones.pagos({ negocioId: id }, { pagina: 1, porPagina: 50 });
    return { ...this.conEstado(negocio, fechaEnLima(ahora)), pagos };
  }

  async resumen(ahora = new Date()) {
    const hoy = fechaEnLima(ahora);
    const negocios = (await this.suscripciones.negocios()).map((n) => this.conEstado(n, hoy));

    const contar = (estado: EstadoSuscripcion) =>
      negocios.filter((n) => n.estadoSuscripcion === estado).length;

    // Los últimos 6 meses, incluido el actual, aunque alguno no tenga pagos.
    const mesActual = hoy.slice(0, 7);
    const meses = Array.from({ length: 6 }, (_, i) => sumarMeses(`${mesActual}-01`, i - 5).slice(0, 7));
    const ingresos = await this.suscripciones.ingresosPorMes(`${meses[0]}-01`);
    const ingresosPorMes = meses.map((mes) => ({
      mes,
      total: ingresos.find((i) => i.mes === mes)?.total ?? 0,
    }));

    // Ingreso mensual recurrente: precio mensual de los planes de los negocios al día.
    const alDia = negocios.filter(
      (n) => n.estadoSuscripcion === "ACTIVA" || n.estadoSuscripcion === "POR_VENCER",
    );
    const recurrente = alDia.reduce((suma, n) => suma + (n.plan?.precioMensual ?? 0), 0);

    const planes = new Map<string, { nombre: string; negocios: number }>();
    for (const n of negocios) {
      if (!n.plan) continue;
      const actual = planes.get(n.plan.id) ?? { nombre: n.plan.nombre, negocios: 0 };
      planes.set(n.plan.id, { ...actual, negocios: actual.negocios + 1 });
    }

    return {
      negocios: {
        total: negocios.length,
        activas: contar("ACTIVA"),
        porVencer: contar("POR_VENCER"),
        vencidas: contar("VENCIDA"),
        suspendidas: contar("SUSPENDIDA"),
        sinPlan: contar("SIN_PLAN"),
      },
      ingresos: {
        mesActual: ingresosPorMes[5]!.total,
        mesAnterior: ingresosPorMes[4]!.total,
        recurrenteMensual: Math.round(recurrente * 100) / 100,
        porMes: ingresosPorMes,
      },
      planes: [...planes.entries()].map(([id, plan]) => ({ id, ...plan })),
      // Lo que necesita una acción del superadministrador, de lo más urgente a lo menos.
      atencion: negocios
        .filter((n) => ["VENCIDA", "POR_VENCER", "SIN_PLAN"].includes(n.estadoSuscripcion))
        .sort(
          (a, b) =>
            URGENCIA[a.estadoSuscripcion] - URGENCIA[b.estadoSuscripcion] ||
            (a.diasRestantes ?? 0) - (b.diasRestantes ?? 0),
        )
        .slice(0, 8),
    };
  }

  async pagos(filtro: FiltroPagos, paginacion: Paginacion) {
    const { datos, total, monto } = await this.suscripciones.pagos(filtro, paginacion);
    return { ...paginar(datos, total, paginacion), montoTotal: monto };
  }
}

export interface DatosPago {
  meses: number;
  /** Si no se indica, precio mensual del plan × meses. */
  monto?: number;
  fechaPago?: string;
  metodo: MetodoPago;
  referencia?: string;
  nota?: string;
}

/**
 * R8: registra un pago recibido fuera del sistema (no hay cobro automático)
 * y extiende la vigencia del negocio.
 */
export class RegistrarPago {
  constructor(
    private readonly suscripciones: SuscripcionRepository,
    private readonly planes: PlanRepository,
  ) {}

  async ejecutar(actor: Actor, negocioId: string, datos: DatosPago, ahora = new Date()) {
    const negocio = await this.suscripciones.negocio(negocioId);
    if (!negocio) throw negocioNoEncontrado();
    if (!negocio.plan) throw negocioSinPlan();

    const plan = await this.planes.buscar(negocio.plan.id);
    if (!plan) throw planNoEncontrado();

    const hoy = fechaEnLima(ahora);
    const fechaPago = datos.fechaPago ?? hoy;

    if (fechaPago > hoy) {
      throw reglaIncumplida("FECHA_FUTURA", "La fecha de pago no puede ser posterior a hoy.");
    }

    const periodo = periodoDelPago(negocio.suscripcionVence, fechaPago, datos.meses);
    const monto = validarMonto(datos.monto ?? plan.precioMensual * datos.meses);

    return this.suscripciones.registrarPago({
      negocioId,
      planId: plan.id,
      monto,
      meses: datos.meses,
      fechaPago,
      periodoDesde: periodo.desde,
      periodoHasta: periodo.hasta,
      metodo: datos.metodo,
      referencia: datos.referencia ? recortar(datos.referencia) : null,
      nota: datos.nota ? recortar(datos.nota) : null,
      registradoPorId: actor.usuarioId,
    });
  }
}

/** Planes del servicio: precio y límites que se aplican a los negocios. */
export class GestionarPlanes {
  constructor(private readonly planes: PlanRepository) {}

  listar() {
    return this.planes.listar();
  }

  async crear(datos: DatosPlan) {
    const limpio = this.validar(datos);
    if (await this.planes.nombreEnUso(limpio.nombre)) throw nombrePlanEnUso();

    return this.planes.crear(limpio);
  }

  async editar(id: string, cambios: Partial<DatosPlan>) {
    const actual = await this.planes.buscar(id);
    if (!actual) throw planNoEncontrado();

    const limpio = this.validar({ ...actual, ...cambios });
    if (await this.planes.nombreEnUso(limpio.nombre, id)) throw nombrePlanEnUso();

    // Cambiar el plan no modifica a los negocios que ya lo tienen: sus límites se ajustan al cambiar de plan.
    return this.planes.actualizar(id, limpio);
  }

  private validar(datos: DatosPlan): DatosPlan {
    const { sucursales, usuarios } = LIMITES;
    const fuera = (valor: number, rango: { minimo: number; maximo: number }) =>
      !Number.isInteger(valor) || valor < rango.minimo || valor > rango.maximo;

    if (fuera(datos.limiteSucursales, sucursales) || fuera(datos.limiteUsuarios, usuarios)) {
      throw reglaIncumplida("LIMITE_INVALIDO", "Los límites del plan están fuera del rango permitido.");
    }

    return {
      ...datos,
      nombre: recortar(datos.nombre),
      descripcion: datos.descripcion ? recortar(datos.descripcion) : null,
      precioMensual: validarMonto(datos.precioMensual),
    };
  }
}
