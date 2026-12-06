import { Prisma, type PrismaClient } from "@prisma/client";
import { aFechaDb, aTextoFecha } from "../../../shared/dominio/fechas";
import type { Paginacion } from "../../../shared/http/paginacion";
import { rango } from "../../../shared/http/paginacion";
import type {
  DatosPlan,
  FiltroPagos,
  NegocioSuscripcion,
  NuevoPago,
  Pago,
  Plan,
  PlanRepository,
  SuscripcionRepository,
} from "../aplicacion/puertos";

// ─────────────────────────────── Planes ───────────────────────────────

const conNegocios = { _count: { select: { negocios: true } } } satisfies Prisma.PlanInclude;
type FilaPlan = Prisma.PlanGetPayload<{ include: typeof conNegocios }>;

function aPlan({ _count, ...fila }: FilaPlan): Plan {
  return {
    id: fila.id,
    nombre: fila.nombre,
    descripcion: fila.descripcion,
    precioMensual: fila.precioMensual.toNumber(),
    limiteSucursales: fila.limiteSucursales,
    limiteUsuarios: fila.limiteUsuarios,
    incluyeTienda: fila.incluyeTienda,
    activo: fila.activo,
    negocios: _count.negocios,
  };
}

export class PlanRepositoryPrisma implements PlanRepository {
  constructor(private readonly db: PrismaClient) {}

  async listar() {
    const filas = await this.db.plan.findMany({ include: conNegocios, orderBy: { precioMensual: "asc" } });
    return filas.map(aPlan);
  }

  async buscar(id: string) {
    const fila = await this.db.plan.findUnique({ where: { id }, include: conNegocios });
    return fila ? aPlan(fila) : null;
  }

  async nombreEnUso(nombre: string, exceptoId?: string) {
    const total = await this.db.plan.count({
      where: {
        nombre: { equals: nombre, mode: "insensitive" },
        ...(exceptoId && { id: { not: exceptoId } }),
      },
    });
    return total > 0;
  }

  async crear(datos: DatosPlan) {
    return aPlan(await this.db.plan.create({ data: datos, include: conNegocios }));
  }

  async actualizar(id: string, datos: Partial<DatosPlan>) {
    return aPlan(await this.db.plan.update({ where: { id }, data: datos, include: conNegocios }));
  }
}

// ──────────────────────────── Suscripciones ────────────────────────────

// Solo datos del servicio: conteos y contacto del administrador, nunca datos operativos.
const resumenNegocio = {
  plan: { select: { id: true, nombre: true, precioMensual: true } },
  usuarios: {
    where: { rol: "ADMIN" },
    select: { nombre: true, email: true },
    take: 1,
    orderBy: { creadoEn: "asc" },
  },
  pagos: { select: { fechaPago: true, monto: true }, orderBy: { fechaPago: "desc" }, take: 1 },
  _count: { select: { sucursales: true, usuarios: true } },
} satisfies Prisma.NegocioInclude;

type FilaNegocio = Prisma.NegocioGetPayload<{ include: typeof resumenNegocio }>;

function aNegocioSuscripcion(fila: FilaNegocio): NegocioSuscripcion {
  const admin = fila.usuarios[0];
  const pago = fila.pagos[0];

  return {
    id: fila.id,
    nombre: fila.nombre,
    estado: fila.estado,
    plan: fila.plan ? { ...fila.plan, precioMensual: fila.plan.precioMensual.toNumber() } : null,
    suscripcionInicio: aTextoFecha(fila.suscripcionInicio),
    suscripcionVence: aTextoFecha(fila.suscripcionVence),
    limiteSucursales: fila.limiteSucursales,
    limiteUsuarios: fila.limiteUsuarios,
    tiendaHabilitada: fila.tiendaHabilitada,
    sucursales: fila._count.sucursales,
    usuarios: fila._count.usuarios,
    administrador: admin ?? null,
    ultimoPago: pago ? { fechaPago: aTextoFecha(pago.fechaPago)!, monto: pago.monto.toNumber() } : null,
    creadoEn: fila.creadoEn,
  };
}

const detallePago = {
  negocio: { select: { id: true, nombre: true } },
  plan: { select: { nombre: true } },
  registradoPor: { select: { nombre: true } },
} satisfies Prisma.PagoInclude;

type FilaPago = Prisma.PagoGetPayload<{ include: typeof detallePago }>;

function aPago(fila: FilaPago): Pago {
  return {
    id: fila.id,
    negocio: fila.negocio,
    plan: fila.plan.nombre,
    monto: fila.monto.toNumber(),
    meses: fila.meses,
    fechaPago: aTextoFecha(fila.fechaPago)!,
    periodoDesde: aTextoFecha(fila.periodoDesde)!,
    periodoHasta: aTextoFecha(fila.periodoHasta)!,
    metodo: fila.metodo,
    referencia: fila.referencia,
    nota: fila.nota,
    registradoPor: fila.registradoPor.nombre,
    creadoEn: fila.creadoEn,
  };
}

export class SuscripcionRepositoryPrisma implements SuscripcionRepository {
  constructor(private readonly db: PrismaClient) {}

  async negocios() {
    const filas = await this.db.negocio.findMany({ include: resumenNegocio });
    return filas.map(aNegocioSuscripcion);
  }

  async negocio(id: string) {
    const fila = await this.db.negocio.findUnique({ where: { id }, include: resumenNegocio });
    return fila ? aNegocioSuscripcion(fila) : null;
  }

  async registrarPago(pago: NuevoPago) {
    const fila = await this.db.$transaction(async (tx) => {
      const creado = await tx.pago.create({
        data: {
          ...pago,
          fechaPago: aFechaDb(pago.fechaPago),
          periodoDesde: aFechaDb(pago.periodoDesde),
          periodoHasta: aFechaDb(pago.periodoHasta),
        },
        include: detallePago,
      });

      // La vigencia del negocio se extiende con el mismo pago.
      await tx.negocio.update({
        where: { id: pago.negocioId },
        data: { suscripcionVence: aFechaDb(pago.periodoHasta) },
      });

      return creado;
    });

    return aPago(fila);
  }

  async pagos(filtro: FiltroPagos, paginacion: Paginacion) {
    const where: Prisma.PagoWhereInput = {
      negocioId: filtro.negocioId,
      ...((filtro.desde || filtro.hasta) && {
        fechaPago: {
          ...(filtro.desde && { gte: aFechaDb(filtro.desde) }),
          ...(filtro.hasta && { lte: aFechaDb(filtro.hasta) }),
        },
      }),
    };

    const [filas, total, suma] = await Promise.all([
      this.db.pago.findMany({
        where,
        include: detallePago,
        orderBy: [{ fechaPago: "desc" }, { creadoEn: "desc" }],
        ...rango(paginacion),
      }),
      this.db.pago.count({ where }),
      this.db.pago.aggregate({ where, _sum: { monto: true } }),
    ]);

    return { datos: filas.map(aPago), total, monto: suma._sum.monto?.toNumber() ?? 0 };
  }

  async ingresosPorMes(desde: string) {
    const filas = await this.db.$queryRaw<{ mes: string; total: Prisma.Decimal }[]>`
      SELECT to_char("fechaPago", 'YYYY-MM') AS mes, SUM(monto) AS total
      FROM "Pago"
      WHERE "fechaPago" >= ${desde}::date
      GROUP BY 1
      ORDER BY 1
    `;

    return filas.map((fila) => ({ mes: fila.mes, total: Number(fila.total) }));
  }
}
