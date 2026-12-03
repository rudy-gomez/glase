import { Prisma, type PrismaClient } from "@prisma/client";
import type { Centimos } from "../../../shared/dominio/importe";
import type { Paginacion } from "../../../shared/http/paginacion";
import { rango } from "../../../shared/http/paginacion";
import type { TransaccionPrisma } from "../../../shared/transacciones/unidad-de-trabajo-prisma";
import type {
  EscriturasVentas,
  FiltroVentas,
  VentaBloqueada,
  VentaDetalle,
  VentaNueva,
  VentaRepository,
  VentaResumen,
} from "../aplicacion/puertos";
import { ventaDuplicada } from "../dominio/errores";
import type { MetodoPago } from "../dominio/venta";

/** DECIMAL(10,2) ↔ céntimos enteros. */
const aCentimos = (valor: Prisma.Decimal): Centimos => Math.round(Number(valor.toString()) * 100);
const aDecimal = (centimos: Centimos) => (centimos / 100).toFixed(2);
const aSoles = (valor: Prisma.Decimal) => Number(valor.toString());

// ───────────────────── Escrituras dentro de la transacción ─────────────────────

export class EscriturasVentasPrisma implements EscriturasVentas {
  constructor(private readonly tx: TransaccionPrisma) {}

  async siguienteNumero(negocioId: string) {
    // La fila del contador queda bloqueada hasta que la transacción termine: sin números repetidos.
    const [fila] = await this.tx.$queryRaw<{ ultimo: number }[]>`
      INSERT INTO "ContadorVenta" ("negocioId", ultimo)
      VALUES (${negocioId}::uuid, 1)
      ON CONFLICT ("negocioId") DO UPDATE SET ultimo = "ContadorVenta".ultimo + 1
      RETURNING ultimo
    `;
    return fila!.ultimo;
  }

  async crear(negocioId: string, venta: VentaNueva) {
    try {
      await this.tx.venta.create({
        data: {
          id: venta.id,
          negocioId,
          numero: venta.numero,
          sucursalId: venta.sucursalId,
          ubicacionId: venta.ubicacionId,
          sesionCajaId: venta.sesionCajaId,
          usuarioId: venta.usuarioId,
          total: aDecimal(venta.total),
          vuelto: aDecimal(venta.vuelto),
          claveIdempotencia: venta.claveIdempotencia,
          lineas: {
            create: venta.lineas.map((linea) => ({
              productoId: linea.productoId,
              nombre: linea.nombre,
              cantidad: linea.cantidad,
              precioUnitario: aDecimal(linea.precioUnitario),
              subtotal: aDecimal(linea.subtotal),
            })),
          },
          pagos: {
            create: venta.pagos.map((pago) => ({ metodo: pago.metodo, importe: aDecimal(pago.importe) })),
          },
        },
      });
    } catch (error) {
      // R7: otra solicitud con la misma clave de idempotencia ya confirmó la venta.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw ventaDuplicada();
      }
      throw error;
    }
  }

  async bloquear(negocioId: string, id: string): Promise<VentaBloqueada | null> {
    const [fila] = await this.tx.$queryRaw<
      { id: string; sucursalId: string; estado: "CONFIRMADA" | "ANULADA"; vuelto: Prisma.Decimal }[]
    >`
      SELECT id, "sucursalId", estado, vuelto
      FROM "Venta"
      WHERE id = ${id}::uuid AND "negocioId" = ${negocioId}::uuid
      FOR UPDATE
    `;
    if (!fila) return null;

    const pagos = await this.tx.pagoVenta.findMany({ where: { ventaId: id }, select: { metodo: true, importe: true } });

    return {
      id: fila.id,
      sucursalId: fila.sucursalId,
      estado: fila.estado,
      vuelto: aCentimos(fila.vuelto),
      pagos: pagos.map((pago) => ({ metodo: pago.metodo, importe: aCentimos(pago.importe) })),
    };
  }

  async marcarAnulada(id: string, datos: { anuladaPorId: string; motivo: string; destino: "REINGRESO" | "MERMA" }) {
    await this.tx.venta.update({
      where: { id },
      data: {
        estado: "ANULADA",
        anuladaEn: new Date(),
        anuladaPorId: datos.anuladaPorId,
        motivoAnulacion: datos.motivo,
        destinoAnulacion: datos.destino,
      },
    });
  }
}

// ─────────────────────────────── Consultas ───────────────────────────────

const conResumen = {
  sucursal: { select: { nombre: true } },
  sesionCaja: { select: { caja: { select: { nombre: true } } } },
  usuario: { select: { nombre: true } },
  pagos: { select: { metodo: true, importe: true } },
} satisfies Prisma.VentaInclude;

const conDetalle = {
  ...conResumen,
  anuladaPor: { select: { nombre: true } },
  lineas: { orderBy: { nombre: "asc" } },
} satisfies Prisma.VentaInclude;

type FilaResumen = Prisma.VentaGetPayload<{ include: typeof conResumen }>;
type FilaDetalle = Prisma.VentaGetPayload<{ include: typeof conDetalle }>;

const aResumen = (fila: FilaResumen): VentaResumen => ({
  id: fila.id,
  numero: fila.numero,
  creadaEn: fila.creadaEn,
  sucursal: fila.sucursal.nombre,
  sucursalId: fila.sucursalId,
  cajero: fila.usuario.nombre,
  caja: fila.sesionCaja.caja.nombre,
  total: aSoles(fila.total),
  metodos: [...new Set(fila.pagos.map((pago) => pago.metodo as MetodoPago))],
  estado: fila.estado,
});

const aDetalle = (fila: FilaDetalle): VentaDetalle => ({
  ...aResumen(fila),
  vuelto: aSoles(fila.vuelto),
  lineas: fila.lineas.map((linea) => ({
    productoId: linea.productoId,
    nombre: linea.nombre,
    cantidad: linea.cantidad,
    precioUnitario: aSoles(linea.precioUnitario),
    subtotal: aSoles(linea.subtotal),
  })),
  pagos: fila.pagos.map((pago) => ({ metodo: pago.metodo, importe: aSoles(pago.importe) })),
  anulacion:
    fila.estado === "ANULADA" && fila.anuladaEn && fila.destinoAnulacion
      ? {
          por: fila.anuladaPor?.nombre ?? "",
          en: fila.anuladaEn,
          motivo: fila.motivoAnulacion ?? "",
          destino: fila.destinoAnulacion,
        }
      : null,
});

export class VentaRepositoryPrisma implements VentaRepository {
  constructor(private readonly db: PrismaClient) {}

  async idPorClave(negocioId: string, claveIdempotencia: string) {
    const fila = await this.db.venta.findUnique({
      where: { negocioId_claveIdempotencia: { negocioId, claveIdempotencia } },
      select: { id: true },
    });
    return fila?.id ?? null;
  }

  async detalle(negocioId: string, id: string) {
    const fila = await this.db.venta.findFirst({ where: { id, negocioId }, include: conDetalle });
    return fila ? aDetalle(fila) : null;
  }

  async cajeros(negocioId: string, sucursalIds: string[] | undefined) {
    const filas = await this.db.venta.findMany({
      where: { negocioId, ...(sucursalIds && { sucursalId: { in: sucursalIds } }) },
      distinct: ["usuarioId"],
      select: { usuario: { select: { id: true, nombre: true } } },
    });
    return filas.map((fila) => fila.usuario).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }

  async paraExportar(negocioId: string, filtro: FiltroVentas, limite: number) {
    const filas = await this.db.venta.findMany({
      where: this.donde(negocioId, filtro),
      include: conDetalle,
      orderBy: { creadaEn: "asc" },
      take: limite,
    });
    return filas.map(aDetalle);
  }

  private donde(negocioId: string, filtro: FiltroVentas): Prisma.VentaWhereInput {
    return {
      negocioId,
      usuarioId: filtro.usuarioId,
      estado: filtro.estado,
      ...(filtro.metodo && { pagos: { some: { metodo: filtro.metodo as MetodoPago } } }),
      ...(filtro.buscar &&
        (/^\d+$/.test(filtro.buscar)
          ? { numero: Number(filtro.buscar) }
          : { usuario: { nombre: { contains: filtro.buscar, mode: "insensitive" as const } } })),
      ...(filtro.sucursalIds && { sucursalId: { in: filtro.sucursalIds } }),
      ...((filtro.desde || filtro.hasta) && {
        creadaEn: {
          ...(filtro.desde && { gte: filtro.desde }),
          ...(filtro.hasta && { lt: filtro.hasta }),
        },
      }),
    };
  }

  async listar(negocioId: string, filtro: FiltroVentas, paginacion: Paginacion) {
    const where = this.donde(negocioId, filtro);

    const [filas, total] = await Promise.all([
      this.db.venta.findMany({ where, include: conResumen, orderBy: { creadaEn: "desc" }, ...rango(paginacion) }),
      this.db.venta.count({ where }),
    ]);

    return { datos: filas.map(aResumen), total };
  }
}
