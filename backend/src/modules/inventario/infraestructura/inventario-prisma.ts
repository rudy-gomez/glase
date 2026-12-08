import { Prisma, type PrismaClient } from "@prisma/client";
import type { Paginacion } from "../../../shared/http/paginacion";
import { rango } from "../../../shared/http/paginacion";
import type { TransaccionPrisma } from "../../../shared/transacciones/unidad-de-trabajo-prisma";
import type {
  ConsultasInventario,
  ContextoInventario,
  FiltroExistencias,
  FiltroMovimientos,
  LoteBloqueado,
  ResumenInventario,
  TendenciaDia,
  MovimientoDetalle,
  MovimientoNuevo,
} from "../aplicacion/puertos";

/** Las columnas DATE llegan como medianoche UTC; se devuelven como "AAAA-MM-DD". */
const aFecha = (valor: Date | null): string | null => (valor ? valor.toISOString().slice(0, 10) : null);
const aDate = (fecha: string): Date => new Date(`${fecha}T00:00:00Z`);

const conNombres = {
  producto: { select: { nombre: true } },
  ubicacion: { select: { nombre: true } },
  usuario: { select: { nombre: true } },
} satisfies Prisma.MovimientoInclude;

type FilaMovimiento = Prisma.MovimientoGetPayload<{ include: typeof conNombres }>;

function aMovimiento(fila: FilaMovimiento): MovimientoDetalle {
  return {
    id: fila.id,
    operacionId: fila.operacionId,
    tipo: fila.tipo,
    productoId: fila.productoId,
    producto: fila.producto.nombre,
    ubicacion: fila.ubicacion.nombre,
    cantidad: fila.cantidad,
    motivo: fila.motivo,
    responsable: fila.usuario.nombre,
    creadoEn: fila.creadoEn,
  };
}

// ───────────────────── Contexto transaccional (escrituras) ─────────────────────

interface FilaLote {
  id: string;
  productoId: string;
  ubicacionId: string;
  vencimiento: Date | null;
  cantidad: number;
  creadoEn: Date;
}

const aLoteBloqueado = (fila: FilaLote): LoteBloqueado => ({
  ...fila,
  vencimiento: aFecha(fila.vencimiento),
});

export class ContextoInventarioPrisma implements ContextoInventario {
  constructor(private readonly tx: TransaccionPrisma) {}

  async bloquearLotes(negocioId: string, productoId: string, ubicacionId: string) {
    // FOR UPDATE: otra operación sobre estos lotes espera a que esta termine (AC06).
    const filas = await this.tx.$queryRaw<FilaLote[]>`
      SELECT id, "productoId", "ubicacionId", vencimiento, cantidad, "creadoEn"
      FROM "Lote"
      WHERE "negocioId" = ${negocioId}::uuid
        AND "productoId" = ${productoId}::uuid
        AND "ubicacionId" = ${ubicacionId}::uuid
        AND cantidad > 0
      ORDER BY vencimiento ASC NULLS LAST, "creadoEn" ASC
      FOR UPDATE
    `;
    return filas.map(aLoteBloqueado);
  }

  async bloquearLote(negocioId: string, loteId: string) {
    const [fila] = await this.tx.$queryRaw<FilaLote[]>`
      SELECT id, "productoId", "ubicacionId", vencimiento, cantidad, "creadoEn"
      FROM "Lote"
      WHERE id = ${loteId}::uuid AND "negocioId" = ${negocioId}::uuid
      FOR UPDATE
    `;
    return fila ? aLoteBloqueado(fila) : null;
  }

  async crearLote(
    negocioId: string,
    datos: {
      productoId: string;
      ubicacionId: string;
      cantidad: number;
      vencimiento: string | null;
      codigo: string | null;
    },
  ) {
    const lote = await this.tx.lote.create({
      data: {
        negocioId,
        productoId: datos.productoId,
        ubicacionId: datos.ubicacionId,
        codigo: datos.codigo,
        vencimiento: datos.vencimiento ? aDate(datos.vencimiento) : null,
        cantidadInicial: datos.cantidad,
        cantidad: datos.cantidad,
      },
      select: { id: true },
    });
    return lote.id;
  }

  async descontar(loteId: string, cantidad: number) {
    await this.tx.lote.update({ where: { id: loteId }, data: { cantidad: { decrement: cantidad } } });
  }

  async reponer(loteId: string, cantidad: number) {
    await this.tx.lote.update({ where: { id: loteId }, data: { cantidad: { increment: cantidad } } });
  }

  movimientosDeOperacion(negocioId: string, operacionId: string, tipo: MovimientoNuevo["tipo"]) {
    return this.tx.movimiento.findMany({
      where: { negocioId, operacionId, tipo },
      select: { loteId: true, productoId: true, ubicacionId: true, cantidad: true },
    });
  }

  async registrarMovimientos(
    negocioId: string,
    operacionId: string,
    usuarioId: string,
    movimientos: MovimientoNuevo[],
  ) {
    const creados: MovimientoDetalle[] = [];

    for (const movimiento of movimientos) {
      const fila = await this.tx.movimiento.create({
        data: { ...movimiento, negocioId, operacionId, usuarioId },
        include: conNombres,
      });
      creados.push(aMovimiento(fila));
    }

    return creados;
  }
}

// ─────────────────────────── Consultas (lecturas) ───────────────────────────

interface FilaExistencia {
  id: string;
  nombre: string;
  categoria: string;
  unidad: string;
  codigoBarras: string | null;
  tieneFoto: boolean;
  stockMinimo: number;
  existencia: number;
  vencido: number;
  proximo: Date | null;
  total: bigint;
}

export class ConsultasInventarioPrisma implements ConsultasInventario {
  constructor(private readonly db: PrismaClient) {}

  /** Saldo por producto en una ubicación: existencia, vencido y próximo vencimiento. */
  private saldos(negocioId: string, ubicacionId: string, hoy: string) {
    return Prisma.sql`
      SELECT l."productoId",
             SUM(l.cantidad)::int AS existencia,
             COALESCE(SUM(l.cantidad) FILTER (WHERE l.vencimiento < ${hoy}::date), 0)::int AS vencido,
             MIN(l.vencimiento) FILTER (WHERE l.vencimiento >= ${hoy}::date) AS proximo
      FROM "Lote" l
      WHERE l."negocioId" = ${negocioId}::uuid
        AND l."ubicacionId" = ${ubicacionId}::uuid
        AND l.cantidad > 0
      GROUP BY l."productoId"
    `;
  }

  async existencias(
    negocioId: string,
    ubicacionId: string,
    hoy: string,
    filtro: FiltroExistencias,
    paginacion: Paginacion,
  ) {
    const disponible = Prisma.sql`(COALESCE(s.existencia, 0) - COALESCE(s.vencido, 0))`;

    const porTexto = filtro.buscar
      ? Prisma.sql`AND (p."nombreBusqueda" LIKE ${`%${filtro.buscar}%`} OR p."codigoBarras" LIKE ${`${filtro.buscar}%`})`
      : Prisma.empty;

    const porEstado =
      filtro.estado === "NORMAL"
        ? Prisma.sql`AND ${disponible} > 0 AND ${disponible} >= p."stockMinimo"`
        : filtro.estado === "BAJO_MINIMO"
          ? Prisma.sql`AND ${disponible} > 0 AND ${disponible} < p."stockMinimo"`
          : filtro.estado === "AGOTADO"
            ? Prisma.sql`AND ${disponible} <= 0`
            : Prisma.empty;

    const { skip, take } = rango(paginacion);

    const filas = await this.db.$queryRaw<FilaExistencia[]>`
      WITH saldo AS (${this.saldos(negocioId, ubicacionId, hoy)})
      SELECT p.id, p.nombre, c.nombre AS categoria, COALESCE(p."unidadNombre", p.unidad::text) AS unidad, p."codigoBarras",
             (p."fotoKey" IS NOT NULL) AS "tieneFoto", p."stockMinimo",
             COALESCE(s.existencia, 0) AS existencia,
             COALESCE(s.vencido, 0) AS vencido,
             s.proximo,
             COUNT(*) OVER () AS total
      FROM "Producto" p
      JOIN "Categoria" c ON c.id = p."categoriaId"
      LEFT JOIN saldo s ON s."productoId" = p.id
      WHERE p."negocioId" = ${negocioId}::uuid AND p."ubicacionId" = ${ubicacionId}::uuid AND p.activo
      ${porTexto}
      ${porEstado}
      ORDER BY ${this.ordenExistencias(filtro, disponible)}
      LIMIT ${take} OFFSET ${skip}
    `;

    return {
      total: Number(filas[0]?.total ?? 0),
      datos: filas.map((fila) => ({
        producto: {
          id: fila.id,
          nombre: fila.nombre,
          categoria: fila.categoria,
          unidad: fila.unidad,
          codigoBarras: fila.codigoBarras,
          tieneFoto: fila.tieneFoto,
        },
        stockMinimo: fila.stockMinimo,
        existencia: fila.existencia,
        disponible: fila.existencia - fila.vencido,
        vencido: fila.vencido,
        proximoVencimiento: aFecha(fila.proximo),
      })),
    };
  }

  async paraVenta(
    negocioId: string,
    ubicacionId: string,
    hoy: string,
    filtro: { buscar?: string; categoriaId?: string },
    paginacion: Paginacion,
  ) {
    const porTexto = filtro.buscar
      ? Prisma.sql`AND (p."nombreBusqueda" LIKE ${`%${filtro.buscar}%`} OR p."codigoBarras" LIKE ${`${filtro.buscar}%`})`
      : Prisma.empty;
    const porCategoria = filtro.categoriaId
      ? Prisma.sql`AND p."categoriaId" = ${filtro.categoriaId}::uuid`
      : Prisma.empty;
    const { skip, take } = rango(paginacion);

    const filas = await this.db.$queryRaw<
      {
        id: string;
        nombre: string;
        categoria: string;
        precio: Prisma.Decimal;
        codigoBarras: string | null;
        tieneFoto: boolean;
        disponible: number;
        vencido: number;
        total: bigint;
      }[]
    >`
      WITH saldo AS (${this.saldos(negocioId, ubicacionId, hoy)})
      SELECT p.id, p.nombre, c.nombre AS categoria, p.precio, p."codigoBarras",
             (p."fotoKey" IS NOT NULL) AS "tieneFoto",
             (COALESCE(s.existencia, 0) - COALESCE(s.vencido, 0))::int AS disponible,
             COALESCE(s.vencido, 0)::int AS vencido,
             COUNT(*) OVER () AS total
      FROM "Producto" p
      JOIN "Categoria" c ON c.id = p."categoriaId"
      LEFT JOIN saldo s ON s."productoId" = p.id
      WHERE p."negocioId" = ${negocioId}::uuid AND p."ubicacionId" = ${ubicacionId}::uuid AND p.activo
      ${porTexto}
      ${porCategoria}
      ORDER BY (COALESCE(s.existencia, 0) - COALESCE(s.vencido, 0)) > 0 DESC, p.nombre ASC
      LIMIT ${take} OFFSET ${skip}
    `;

    return {
      total: Number(filas[0]?.total ?? 0),
      datos: filas.map(({ total: _total, precio, ...fila }) => ({ ...fila, precio: Number(precio) })),
    };
  }

  /** Columna y dirección validadas por Zod; nunca texto libre del usuario en el SQL. */
  private ordenExistencias(filtro: FiltroExistencias, disponible: Prisma.Sql) {
    const direccion = filtro.direccion === "desc" ? Prisma.sql`DESC` : Prisma.sql`ASC`;

    if (filtro.orden === "disponible") return Prisma.sql`${disponible} ${direccion}, p.nombre ASC`;
    if (filtro.orden === "vencimiento") return Prisma.sql`s.proximo ${direccion} NULLS LAST, p.nombre ASC`;
    return Prisma.sql`p.nombre ${direccion}`;
  }

  async lotes(
    negocioId: string,
    ubicacionId: string,
    filtro: { productoId?: string; desde?: string; hasta?: string },
  ) {
    const porFecha = filtro.desde || filtro.hasta;

    const filas = await this.db.lote.findMany({
      where: {
        negocioId,
        ubicacionId,
        cantidad: { gt: 0 },
        productoId: filtro.productoId,
        ...(porFecha && {
          vencimiento: {
            ...(filtro.desde && { gte: aDate(filtro.desde) }),
            ...(filtro.hasta && { lte: aDate(filtro.hasta) }),
          },
        }),
      },
      include: { producto: { select: { nombre: true } } },
      orderBy: [{ vencimiento: { sort: "asc", nulls: "last" } }, { creadoEn: "asc" }],
      take: 200,
    });

    return filas.map((fila) => ({
      id: fila.id,
      producto: fila.producto.nombre,
      productoId: fila.productoId,
      codigo: fila.codigo,
      vencimiento: aFecha(fila.vencimiento),
      cantidad: fila.cantidad,
    }));
  }

  async resumen(negocioId: string, ubicacionId: string, hoy: string, limiteAviso: string) {
    const [conteo] = await this.db.$queryRaw<ResumenInventario[]>`
      WITH saldo AS (${this.saldos(negocioId, ubicacionId, hoy)}),
      productos AS (
        SELECT p."stockMinimo", COALESCE(s.existencia, 0) - COALESCE(s.vencido, 0) AS disponible
        FROM "Producto" p
        LEFT JOIN saldo s ON s."productoId" = p.id
        WHERE p."negocioId" = ${negocioId}::uuid AND p."ubicacionId" = ${ubicacionId}::uuid AND p.activo
      ),
      lotes AS (
        SELECT vencimiento FROM "Lote"
        WHERE "negocioId" = ${negocioId}::uuid AND "ubicacionId" = ${ubicacionId}::uuid AND cantidad > 0
      )
      SELECT
        (SELECT COUNT(*) FROM productos)::int AS productos,
        (SELECT COUNT(*) FROM productos WHERE disponible > 0 AND disponible >= "stockMinimo")::int AS normales,
        (SELECT COUNT(*) FROM productos WHERE disponible > 0 AND disponible < "stockMinimo")::int AS "bajoMinimo",
        (SELECT COUNT(*) FROM productos WHERE disponible <= 0 AND "stockMinimo" > 0)::int AS agotados,
        (SELECT COUNT(*) FROM lotes WHERE vencimiento BETWEEN ${hoy}::date AND ${limiteAviso}::date)::int AS "porVencer",
        (SELECT COUNT(*) FROM lotes WHERE vencimiento < ${hoy}::date)::int AS vencidos
    `;

    return conteo ?? { productos: 0, normales: 0, bajoMinimo: 0, agotados: 0, porVencer: 0, vencidos: 0 };
  }

  async movimientos(negocioId: string, filtro: FiltroMovimientos, paginacion: Paginacion) {
    const where: Prisma.MovimientoWhereInput = {
      negocioId,
      ...(filtro.ubicacionIds && { ubicacionId: { in: filtro.ubicacionIds } }),
      productoId: filtro.productoId,
      tipo: filtro.tipo,
      usuarioId: filtro.usuarioId,
      ...(filtro.buscar && { producto: { nombreBusqueda: { contains: filtro.buscar } } }),
      // Días completos en hora de Lima (UTC-5).
      ...((filtro.desde || filtro.hasta) && {
        creadoEn: {
          ...(filtro.desde && { gte: new Date(`${filtro.desde}T00:00:00-05:00`) }),
          ...(filtro.hasta && { lte: new Date(`${filtro.hasta}T23:59:59.999-05:00`) }),
        },
      }),
    };

    const [filas, total] = await Promise.all([
      this.db.movimiento.findMany({
        where,
        include: conNombres,
        orderBy: { creadoEn: "desc" },
        ...rango(paginacion),
      }),
      this.db.movimiento.count({ where }),
    ]);

    return { datos: filas.map(aMovimiento), total };
  }

  async tendencia(negocioId: string, ubicacionId: string, desde: string): Promise<TendenciaDia[]> {
    const filas = await this.db.$queryRaw<
      {
        fecha: string;
        ingresos: number;
        mermas: number;
        ajustesPositivos: number;
        ajustesNegativos: number;
        bajas: number;
      }[]
    >`
      SELECT to_char(("creadoEn" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Lima', 'YYYY-MM-DD') AS fecha,
             COALESCE(SUM(cantidad) FILTER (WHERE tipo = 'INGRESO'), 0)::int AS ingresos,
             COALESCE(-SUM(cantidad) FILTER (WHERE tipo = 'MERMA'), 0)::int AS mermas,
             COALESCE(SUM(cantidad) FILTER (WHERE tipo = 'AJUSTE' AND cantidad > 0), 0)::int AS "ajustesPositivos",
             COALESCE(-SUM(cantidad) FILTER (WHERE tipo = 'AJUSTE' AND cantidad < 0), 0)::int AS "ajustesNegativos",
             COALESCE(-SUM(cantidad) FILTER (WHERE tipo = 'BAJA_VENCIMIENTO'), 0)::int AS bajas
      FROM "Movimiento"
      WHERE "negocioId" = ${negocioId}::uuid
        AND "ubicacionId" = ${ubicacionId}::uuid
        AND "creadoEn" >= (${desde}::date::timestamp AT TIME ZONE 'America/Lima')
      GROUP BY 1
      ORDER BY 1
    `;

    return filas;
  }

  async responsables(negocioId: string, ubicacionIds: string[] | undefined) {
    const filas = await this.db.movimiento.findMany({
      where: { negocioId, ...(ubicacionIds && { ubicacionId: { in: ubicacionIds } }) },
      distinct: ["usuarioId"],
      select: { usuario: { select: { id: true, nombre: true } } },
    });

    return filas.map((fila) => fila.usuario).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }
}
