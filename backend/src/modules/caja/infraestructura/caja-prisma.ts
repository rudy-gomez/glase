import { Prisma, type PrismaClient } from "@prisma/client";
import type { Centimos } from "../../../shared/dominio/importe";
import type { Paginacion } from "../../../shared/http/paginacion";
import { rango } from "../../../shared/http/paginacion";
import type { TransaccionPrisma } from "../../../shared/transacciones/unidad-de-trabajo-prisma";
import type {
  CajaRepository,
  CajaResumen,
  ContextoCaja,
  FiltroSesiones,
  MovimientoCajaGuardado,
  MovimientoCajaNuevo,
  SesionBloqueada,
  SesionGuardada,
} from "../aplicacion/puertos";
import { cajaOcupada, sesionYaAbierta } from "../dominio/errores";

/** DECIMAL(10,2) ↔ céntimos enteros. */
const aCentimos = (valor: Prisma.Decimal | number | string): Centimos => Math.round(Number(valor.toString()) * 100);
const aDecimal = (centimos: Centimos) => (centimos / 100).toFixed(2);
const opcional = (valor: Prisma.Decimal | null) => (valor === null ? null : aCentimos(valor));

// ───────────────────── Contexto transaccional (escrituras) ─────────────────────

interface FilaSesion {
  id: string;
  cajaId: string;
  sucursalId: string;
  usuarioId: string;
  fondoInicial: Prisma.Decimal;
  cerradaEn: Date | null;
}

const aSesionBloqueada = (fila: FilaSesion): SesionBloqueada => ({
  id: fila.id,
  cajaId: fila.cajaId,
  sucursalId: fila.sucursalId,
  usuarioId: fila.usuarioId,
  fondoInicial: aCentimos(fila.fondoInicial),
  abierta: fila.cerradaEn === null,
});

export class ContextoCajaPrisma implements ContextoCaja {
  constructor(private readonly tx: TransaccionPrisma) {}

  async bloquearSesion(negocioId: string, sesionId: string) {
    const [fila] = await this.tx.$queryRaw<FilaSesion[]>`
      SELECT s.id, s."cajaId", c."sucursalId", s."usuarioId", s."fondoInicial", s."cerradaEn"
      FROM "SesionCaja" s
      JOIN "Caja" c ON c.id = s."cajaId"
      WHERE s.id = ${sesionId}::uuid AND s."negocioId" = ${negocioId}::uuid
      FOR UPDATE OF s
    `;
    return fila ? aSesionBloqueada(fila) : null;
  }

  async bloquearSesionAbiertaDe(negocioId: string, usuarioId: string) {
    const [fila] = await this.tx.$queryRaw<FilaSesion[]>`
      SELECT s.id, s."cajaId", c."sucursalId", s."usuarioId", s."fondoInicial", s."cerradaEn"
      FROM "SesionCaja" s
      JOIN "Caja" c ON c.id = s."cajaId"
      WHERE s."usuarioId" = ${usuarioId}::uuid
        AND s."negocioId" = ${negocioId}::uuid
        AND s."cerradaEn" IS NULL
      FOR UPDATE OF s
    `;
    return fila ? aSesionBloqueada(fila) : null;
  }

  async movimientos(sesionId: string) {
    const filas = await this.tx.movimientoCaja.findMany({
      where: { sesionId },
      select: { tipo: true, metodo: true, importe: true },
    });
    return filas.map((fila) => ({ ...fila, importe: aCentimos(fila.importe) }));
  }

  async registrarMovimientos(
    negocioId: string,
    sesionId: string,
    usuarioId: string,
    movimientos: MovimientoCajaNuevo[],
  ) {
    if (movimientos.length === 0) return;

    await this.tx.movimientoCaja.createMany({
      data: movimientos.map((movimiento) => ({
        ...(movimiento.id && { id: movimiento.id }),
        negocioId,
        sesionId,
        usuarioId,
        tipo: movimiento.tipo,
        metodo: movimiento.metodo,
        importe: aDecimal(movimiento.importe),
        ventaId: movimiento.ventaId ?? null,
        receptor: movimiento.receptor ?? null,
        motivo: movimiento.motivo ?? null,
      })),
    });
  }

  async cerrar(
    sesionId: string,
    datos: { cerradaPorId: string; esperado: Centimos; contado: Centimos; diferencia: Centimos },
  ) {
    await this.tx.sesionCaja.update({
      where: { id: sesionId },
      data: {
        cerradaEn: new Date(),
        cerradaPorId: datos.cerradaPorId,
        efectivoEsperado: aDecimal(datos.esperado),
        efectivoContado: aDecimal(datos.contado),
        diferencia: aDecimal(datos.diferencia),
      },
    });
  }
}

// ─────────────────────────── Repositorio (lecturas) ───────────────────────────

const conDetalle = {
  caja: { select: { id: true, nombre: true, sucursal: { select: { id: true, nombre: true } } } },
  usuario: { select: { id: true, nombre: true } },
} satisfies Prisma.SesionCajaInclude;

type FilaSesionDetalle = Prisma.SesionCajaGetPayload<{ include: typeof conDetalle }>;

const aSesionGuardada = (fila: FilaSesionDetalle): SesionGuardada => ({
  id: fila.id,
  caja: { id: fila.caja.id, nombre: fila.caja.nombre },
  sucursal: fila.caja.sucursal,
  responsable: fila.usuario,
  fondoInicial: aCentimos(fila.fondoInicial),
  abiertaEn: fila.abiertaEn,
  cerradaEn: fila.cerradaEn,
  efectivoEsperado: opcional(fila.efectivoEsperado),
  efectivoContado: opcional(fila.efectivoContado),
  diferencia: opcional(fila.diferencia),
});

const conSesionAbierta = {
  sucursal: { select: { id: true, nombre: true } },
  sesiones: {
    where: { cerradaEn: null },
    select: { id: true, abiertaEn: true, usuario: { select: { nombre: true } } },
  },
} satisfies Prisma.CajaInclude;

type FilaCaja = Prisma.CajaGetPayload<{ include: typeof conSesionAbierta }>;

const aCajaResumen = (fila: FilaCaja): CajaResumen => {
  const abierta = fila.sesiones[0];
  return {
    id: fila.id,
    nombre: fila.nombre,
    sucursal: fila.sucursal,
    activa: fila.activa,
    sesionAbierta: abierta
      ? { id: abierta.id, responsable: abierta.usuario.nombre, abiertaEn: abierta.abiertaEn }
      : null,
  };
};

export class CajaRepositoryPrisma implements CajaRepository {
  constructor(private readonly db: PrismaClient) {}

  buscarCaja(negocioId: string, id: string) {
    return this.db.caja.findFirst({
      where: { id, negocioId },
      select: { id: true, nombre: true, sucursalId: true, activa: true },
    });
  }

  async existeNombre(negocioId: string, sucursalId: string, nombre: string) {
    const total = await this.db.caja.count({
      where: { negocioId, sucursalId, nombre: { equals: nombre, mode: "insensitive" } },
    });
    return total > 0;
  }

  async crearCaja(negocioId: string, sucursalId: string, nombre: string) {
    const fila = await this.db.caja.create({
      data: { negocioId, sucursalId, nombre },
      include: conSesionAbierta,
    });
    return aCajaResumen(fila);
  }

  async listarCajas(negocioId: string, sucursalIds: string[] | undefined) {
    const filas = await this.db.caja.findMany({
      where: { negocioId, ...(sucursalIds && { sucursalId: { in: sucursalIds } }) },
      include: conSesionAbierta,
      orderBy: [{ sucursal: { nombre: "asc" } }, { nombre: "asc" }],
    });
    return filas.map(aCajaResumen);
  }

  async sesionAbiertaDeUsuario(negocioId: string, usuarioId: string) {
    const fila = await this.db.sesionCaja.findFirst({
      where: { negocioId, usuarioId, cerradaEn: null },
      select: { id: true },
    });
    return fila?.id ?? null;
  }

  async sesionAbiertaDeCaja(negocioId: string, cajaId: string) {
    const fila = await this.db.sesionCaja.findFirst({
      where: { negocioId, cajaId, cerradaEn: null },
      select: { id: true },
    });
    return fila?.id ?? null;
  }

  async abrirSesion(negocioId: string, datos: { cajaId: string; usuarioId: string; fondoInicial: Centimos }) {
    try {
      const sesion = await this.db.sesionCaja.create({
        data: { negocioId, cajaId: datos.cajaId, usuarioId: datos.usuarioId, fondoInicial: aDecimal(datos.fondoInicial) },
        select: { id: true },
      });
      return sesion.id;
    } catch (error) {
      // R2: dos aperturas simultáneas; la base de datos dejó pasar solo una.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw (await this.sesionAbiertaDeUsuario(negocioId, datos.usuarioId)) ? sesionYaAbierta() : cajaOcupada();
      }
      throw error;
    }
  }

  async buscarSesion(negocioId: string, id: string) {
    const fila = await this.db.sesionCaja.findFirst({ where: { id, negocioId }, include: conDetalle });
    return fila ? aSesionGuardada(fila) : null;
  }

  async listarSesiones(negocioId: string, filtro: FiltroSesiones, paginacion: Paginacion) {
    const where: Prisma.SesionCajaWhereInput = {
      negocioId,
      usuarioId: filtro.usuarioId,
      ...(filtro.sucursalIds && { caja: { sucursalId: { in: filtro.sucursalIds } } }),
      ...(filtro.estado && { cerradaEn: filtro.estado === "ABIERTA" ? null : { not: null } }),
      ...((filtro.desde || filtro.hasta) && {
        abiertaEn: {
          ...(filtro.desde && { gte: filtro.desde }),
          ...(filtro.hasta && { lt: filtro.hasta }),
        },
      }),
    };

    const [filas, total] = await Promise.all([
      this.db.sesionCaja.findMany({
        where,
        include: conDetalle,
        orderBy: { abiertaEn: "desc" },
        ...rango(paginacion),
      }),
      this.db.sesionCaja.count({ where }),
    ]);

    return { datos: filas.map(aSesionGuardada), total };
  }

  async movimientosDe(sesionIds: string[]): Promise<MovimientoCajaGuardado[]> {
    if (sesionIds.length === 0) return [];

    const filas = await this.db.movimientoCaja.findMany({
      where: { sesionId: { in: sesionIds } },
      include: { usuario: { select: { nombre: true } } },
      orderBy: { creadoEn: "asc" },
    });

    return filas.map((fila) => ({
      id: fila.id,
      sesionId: fila.sesionId,
      tipo: fila.tipo,
      metodo: fila.metodo,
      importe: aCentimos(fila.importe),
      ventaId: fila.ventaId,
      receptor: fila.receptor,
      motivo: fila.motivo,
      responsable: fila.usuario.nombre,
      creadoEn: fila.creadoEn,
    }));
  }
}
