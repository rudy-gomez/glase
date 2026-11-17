import type { Prisma, PrismaClient } from "@prisma/client";
import { aFechaDb, aTextoFecha } from "../../../shared/dominio/fechas";
import type {
  CambiosNegocio,
  Negocio,
  NegocioRepository,
  NuevoNegocio,
  Sucursal,
  SucursalRepository,
  Ubicacion,
  UbicacionRepository,
} from "../aplicacion/puertos";

// ───────────────────────────── Negocios ─────────────────────────────

const conConteo = { _count: { select: { sucursales: true } } } satisfies Prisma.NegocioInclude;
type FilaNegocio = Prisma.NegocioGetPayload<{ include: typeof conConteo }>;

function aNegocio({ _count, ...fila }: FilaNegocio): Negocio {
  return {
    ...fila,
    suscripcionInicio: aTextoFecha(fila.suscripcionInicio),
    suscripcionVence: aTextoFecha(fila.suscripcionVence),
    sucursales: _count.sucursales,
  };
}

export class NegocioRepositoryPrisma implements NegocioRepository {
  constructor(private readonly db: PrismaClient) {}

  async listar() {
    const filas = await this.db.negocio.findMany({ include: conConteo, orderBy: { creadoEn: "desc" } });
    return filas.map(aNegocio);
  }

  async buscar(id: string) {
    const fila = await this.db.negocio.findUnique({ where: { id }, include: conConteo });
    return fila ? aNegocio(fila) : null;
  }

  async crear(datos: NuevoNegocio) {
    const fila = await this.db.negocio.create({
      data: {
        ...datos,
        suscripcionInicio: aFechaDb(datos.suscripcionInicio),
        suscripcionVence: aFechaDb(datos.suscripcionVence),
      },
      include: conConteo,
    });
    return aNegocio(fila);
  }

  async actualizar(id: string, cambios: CambiosNegocio) {
    return aNegocio(await this.db.negocio.update({ where: { id }, data: cambios, include: conConteo }));
  }

  async eliminar(id: string) {
    await this.db.negocio.delete({ where: { id } });
  }

  contarUsuarios(id: string) {
    return this.db.usuario.count({ where: { negocioId: id } });
  }
}

// ──────────────────────────── Sucursales ────────────────────────────

const conTienda = { ubicacion: { select: { id: true } } } satisfies Prisma.SucursalInclude;
type FilaSucursal = Prisma.SucursalGetPayload<{ include: typeof conTienda }>;

function aSucursal(fila: FilaSucursal): Sucursal {
  return {
    id: fila.id,
    nombre: fila.nombre,
    direccion: fila.direccion,
    activa: fila.activa,
    ubicacionId: fila.ubicacion?.id ?? "",
  };
}

export class SucursalRepositoryPrisma implements SucursalRepository {
  constructor(private readonly db: PrismaClient) {}

  async listar(negocioId: string, ids?: string[]) {
    const filas = await this.db.sucursal.findMany({
      where: { negocioId, ...(ids && { id: { in: ids } }) },
      include: conTienda,
      orderBy: { nombre: "asc" },
    });
    return filas.map(aSucursal);
  }

  async buscar(negocioId: string, id: string) {
    const fila = await this.db.sucursal.findFirst({ where: { id, negocioId }, include: conTienda });
    return fila ? aSucursal(fila) : null;
  }

  contar(negocioId: string) {
    return this.db.sucursal.count({ where: { negocioId } });
  }

  async nombreEnUso(negocioId: string, nombre: string, exceptoId?: string) {
    const total = await this.db.sucursal.count({
      where: {
        negocioId,
        nombre: { equals: nombre, mode: "insensitive" },
        ...(exceptoId && { id: { not: exceptoId } }),
      },
    });
    return total > 0;
  }

  async crearConTienda(
    negocioId: string,
    datos: { nombre: string; direccion?: string; nombreTienda: string },
  ) {
    // La escritura anidada de Prisma crea ambas filas en una misma transacción.
    const fila = await this.db.sucursal.create({
      data: {
        negocioId,
        nombre: datos.nombre,
        direccion: datos.direccion,
        ubicacion: { create: { negocioId, nombre: datos.nombreTienda, tipo: "TIENDA" } },
      },
      include: conTienda,
    });
    return aSucursal(fila);
  }

  async actualizar(
    negocioId: string,
    id: string,
    cambios: { nombre?: string; nombreTienda?: string; direccion?: string; activa?: boolean },
  ) {
    const fila = await this.db.sucursal.update({
      where: { id, negocioId },
      data: {
        nombre: cambios.nombre,
        direccion: cambios.direccion,
        activa: cambios.activa,
        ...(cambios.nombreTienda && { ubicacion: { update: { nombre: cambios.nombreTienda } } }),
      },
      include: conTienda,
    });
    return aSucursal(fila);
  }
}

// ─────────────────────────── Ubicaciones ───────────────────────────

const camposUbicacion = { id: true, nombre: true, tipo: true, sucursalId: true } as const;

export class UbicacionRepositoryPrisma implements UbicacionRepository {
  constructor(private readonly db: PrismaClient) {}

  listar(negocioId: string, sucursalIds?: string[]): Promise<Ubicacion[]> {
    return this.db.ubicacion.findMany({
      where: { negocioId, ...(sucursalIds && { sucursalId: { in: sucursalIds } }) },
      select: camposUbicacion,
      orderBy: [{ tipo: "desc" }, { nombre: "asc" }],
    });
  }

  async nombreEnUso(negocioId: string, nombre: string) {
    const total = await this.db.ubicacion.count({
      where: { negocioId, nombre: { equals: nombre, mode: "insensitive" } },
    });
    return total > 0;
  }

  crearAlmacen(negocioId: string, nombre: string): Promise<Ubicacion> {
    return this.db.ubicacion.create({
      data: { negocioId, nombre, tipo: "ALMACEN" },
      select: camposUbicacion,
    });
  }
}
