import { Prisma, type PrismaClient } from "@prisma/client";
import type { ConsultasReportes, FiltroReporte, VentaDelReporte } from "../aplicacion/puertos";

/** Las fechas se guardan en UTC; el día del reporte es el de Lima (R2). */
const DIA_LIMA = (columna: Prisma.Sql) =>
  Prisma.sql`to_char((${columna} AT TIME ZONE 'UTC' AT TIME ZONE 'America/Lima')::date, 'YYYY-MM-DD')`;

const numero = (valor: unknown) => Number(valor ?? 0);

/**
 * Consultas de solo lectura (R4) sobre las tablas de Ventas, Caja e Inventario.
 * Siempre filtran por negocio (R3) y por el periodo; la sucursal es opcional.
 */
export class ConsultasReportesPrisma implements ConsultasReportes {
  constructor(private readonly db: PrismaClient) {}

  private porSucursal(columna: Prisma.Sql, sucursalId?: string) {
    return sucursalId ? Prisma.sql`AND ${columna} = ${sucursalId}::uuid` : Prisma.empty;
  }

  async resumenVentas({ negocioId, inicio, fin, sucursalId }: FiltroReporte) {
    const [fila] = await this.db.$queryRaw<
      { cantidad: bigint; total: Prisma.Decimal | null; anuladas: bigint; anulado: Prisma.Decimal | null }[]
    >`
      SELECT COUNT(*) FILTER (WHERE estado = 'CONFIRMADA') AS cantidad,
             SUM(total) FILTER (WHERE estado = 'CONFIRMADA') AS total,
             COUNT(*) FILTER (WHERE estado = 'ANULADA') AS anuladas,
             SUM(total) FILTER (WHERE estado = 'ANULADA') AS anulado
      FROM "Venta"
      WHERE "negocioId" = ${negocioId}::uuid
        AND "creadaEn" >= ${inicio} AND "creadaEn" < ${fin}
        ${this.porSucursal(Prisma.sql`"sucursalId"`, sucursalId)}
    `;

    return {
      cantidad: numero(fila?.cantidad),
      total: numero(fila?.total),
      anuladas: numero(fila?.anuladas),
      totalAnulado: numero(fila?.anulado),
    };
  }

  async ventasPorDia({ negocioId, inicio, fin, sucursalId }: FiltroReporte) {
    const filas = await this.db.$queryRaw<{ fecha: string; cantidad: bigint; total: Prisma.Decimal }[]>`
      SELECT ${DIA_LIMA(Prisma.sql`"creadaEn"`)} AS fecha, COUNT(*) AS cantidad, SUM(total) AS total
      FROM "Venta"
      WHERE "negocioId" = ${negocioId}::uuid AND estado = 'CONFIRMADA'
        AND "creadaEn" >= ${inicio} AND "creadaEn" < ${fin}
        ${this.porSucursal(Prisma.sql`"sucursalId"`, sucursalId)}
      GROUP BY 1
      ORDER BY 1
    `;
    return filas.map((fila) => ({ fecha: fila.fecha, cantidad: numero(fila.cantidad), total: numero(fila.total) }));
  }

  async cobradoPorMetodo({ negocioId, inicio, fin, sucursalId }: FiltroReporte) {
    // Cobros, vuelto y devoluciones tienen signo: su suma es lo que realmente quedó (CA-08.3).
    const filas = await this.db.$queryRaw<{ metodo: string; total: Prisma.Decimal }[]>`
      SELECT m.metodo::text AS metodo, SUM(m.importe) AS total
      FROM "MovimientoCaja" m
      JOIN "SesionCaja" s ON s.id = m."sesionId"
      JOIN "Caja" c ON c.id = s."cajaId"
      WHERE m."negocioId" = ${negocioId}::uuid
        AND m.tipo IN ('COBRO', 'VUELTO', 'DEVOLUCION')
        AND m."creadoEn" >= ${inicio} AND m."creadoEn" < ${fin}
        ${this.porSucursal(Prisma.sql`c."sucursalId"`, sucursalId)}
      GROUP BY m.metodo
      ORDER BY SUM(m.importe) DESC
    `;
    return filas.map((fila) => ({ metodo: fila.metodo, total: numero(fila.total) }));
  }

  async productosMasVendidos({ negocioId, inicio, fin, sucursalId }: FiltroReporte, limite: number) {
    const filas = await this.db.$queryRaw<
      { productoId: string; nombre: string; unidades: bigint; total: Prisma.Decimal }[]
    >`
      SELECT l."productoId", MAX(l.nombre) AS nombre, SUM(l.cantidad) AS unidades, SUM(l.subtotal) AS total
      FROM "LineaVenta" l
      JOIN "Venta" v ON v.id = l."ventaId"
      WHERE v."negocioId" = ${negocioId}::uuid AND v.estado = 'CONFIRMADA'
        AND v."creadaEn" >= ${inicio} AND v."creadaEn" < ${fin}
        ${this.porSucursal(Prisma.sql`v."sucursalId"`, sucursalId)}
      GROUP BY l."productoId"
      ORDER BY SUM(l.cantidad) DESC, MAX(l.nombre) ASC
      LIMIT ${limite}
    `;
    return filas.map((fila) => ({
      productoId: fila.productoId,
      nombre: fila.nombre,
      unidades: numero(fila.unidades),
      total: numero(fila.total),
    }));
  }

  async mermasPorProducto({ negocioId, inicio, fin, sucursalId }: FiltroReporte) {
    const filas = await this.db.$queryRaw<{ nombre: string; unidades: bigint }[]>`
      SELECT p.nombre, -SUM(m.cantidad) AS unidades
      FROM "Movimiento" m
      JOIN "Producto" p ON p.id = m."productoId"
      JOIN "Ubicacion" u ON u.id = m."ubicacionId"
      WHERE m."negocioId" = ${negocioId}::uuid
        AND m.tipo IN ('MERMA', 'BAJA_VENCIMIENTO')
        AND m."creadoEn" >= ${inicio} AND m."creadoEn" < ${fin}
        ${this.porSucursal(Prisma.sql`u."sucursalId"`, sucursalId)}
      GROUP BY p.nombre
      ORDER BY -SUM(m.cantidad) DESC, p.nombre ASC
    `;
    return filas.map((fila) => ({ nombre: fila.nombre, unidades: numero(fila.unidades) }));
  }

  async ventasPorCategoria({ negocioId, inicio, fin, sucursalId }: FiltroReporte) {
    const filas = await this.db.$queryRaw<{ categoria: string; unidades: bigint; total: Prisma.Decimal }[]>`
      SELECT c.nombre AS categoria, SUM(l.cantidad) AS unidades, SUM(l.subtotal) AS total
      FROM "LineaVenta" l
      JOIN "Venta" v ON v.id = l."ventaId"
      JOIN "Producto" p ON p.id = l."productoId"
      JOIN "Categoria" c ON c.id = p."categoriaId"
      WHERE v."negocioId" = ${negocioId}::uuid AND v.estado = 'CONFIRMADA'
        AND v."creadaEn" >= ${inicio} AND v."creadaEn" < ${fin}
        ${this.porSucursal(Prisma.sql`v."sucursalId"`, sucursalId)}
      GROUP BY c.nombre
      ORDER BY SUM(l.subtotal) DESC, c.nombre ASC
    `;
    return filas.map((fila) => ({
      categoria: fila.categoria,
      unidades: numero(fila.unidades),
      total: numero(fila.total),
    }));
  }

  async resumenPorSucursal({ negocioId, inicio, fin }: FiltroReporte) {
    const filas = await this.db.$queryRaw<
      { sucursalId: string; nombre: string; cantidad: bigint; total: Prisma.Decimal | null; anuladas: bigint }[]
    >`
      SELECT s.id AS "sucursalId", s.nombre,
             COUNT(v.id) FILTER (WHERE v.estado = 'CONFIRMADA') AS cantidad,
             SUM(v.total) FILTER (WHERE v.estado = 'CONFIRMADA') AS total,
             COUNT(v.id) FILTER (WHERE v.estado = 'ANULADA') AS anuladas
      FROM "Sucursal" s
      LEFT JOIN "Venta" v ON v."sucursalId" = s.id
        AND v."creadaEn" >= ${inicio} AND v."creadaEn" < ${fin}
      WHERE s."negocioId" = ${negocioId}::uuid AND s.activa
      GROUP BY s.id, s.nombre
      ORDER BY SUM(v.total) FILTER (WHERE v.estado = 'CONFIRMADA') DESC NULLS LAST, s.nombre ASC
    `;
    return filas.map((fila) => ({
      sucursalId: fila.sucursalId,
      nombre: fila.nombre,
      cantidad: numero(fila.cantidad),
      total: numero(fila.total),
      anuladas: numero(fila.anuladas),
    }));
  }

  async ventasPorDiaYSucursal({ negocioId, inicio, fin }: FiltroReporte) {
    const filas = await this.db.$queryRaw<{ sucursalId: string; fecha: string; total: Prisma.Decimal }[]>`
      SELECT "sucursalId", ${DIA_LIMA(Prisma.sql`"creadaEn"`)} AS fecha, SUM(total) AS total
      FROM "Venta"
      WHERE "negocioId" = ${negocioId}::uuid AND estado = 'CONFIRMADA'
        AND "creadaEn" >= ${inicio} AND "creadaEn" < ${fin}
      GROUP BY 1, 2
    `;
    return filas.map((fila) => ({ sucursalId: fila.sucursalId, fecha: fila.fecha, total: numero(fila.total) }));
  }

  async ventas({ negocioId, inicio, fin, sucursalId }: FiltroReporte): Promise<VentaDelReporte[]> {
    const filas = await this.db.$queryRaw<
      {
        numero: number;
        creadaEn: Date;
        sucursal: string;
        cajero: string;
        metodos: string | null;
        total: Prisma.Decimal;
        estado: "CONFIRMADA" | "ANULADA";
      }[]
    >`
      SELECT v.numero, v."creadaEn", s.nombre AS sucursal, u.nombre AS cajero,
             (SELECT string_agg(DISTINCT p.metodo::text, ' + ') FROM "PagoVenta" p WHERE p."ventaId" = v.id) AS metodos,
             v.total, v.estado::text AS estado
      FROM "Venta" v
      JOIN "Sucursal" s ON s.id = v."sucursalId"
      JOIN "Usuario" u ON u.id = v."usuarioId"
      WHERE v."negocioId" = ${negocioId}::uuid
        AND v."creadaEn" >= ${inicio} AND v."creadaEn" < ${fin}
        ${this.porSucursal(Prisma.sql`v."sucursalId"`, sucursalId)}
      ORDER BY v.numero
      LIMIT 10000
    `;
    return filas.map((fila) => ({ ...fila, metodos: fila.metodos ?? "", total: numero(fila.total) }));
  }
}
