import type { Prisma, PrismaClient } from "@prisma/client";
import type { Paginacion } from "../../../shared/http/paginacion";
import { rango } from "../../../shared/http/paginacion";
import type {
  CambiosEmpleado,
  Empleado,
  FiltroPersonal,
  FiltroTurnos,
  IntentoRepository,
  NuevoUsuario,
  SesionActiva,
  SesionRepository,
  TurnoDetalle,
  TurnoRepository,
  UsuarioConAcceso,
  UsuarioRepository,
} from "../aplicacion/puertos";

// ───────────────────────────── Usuarios ─────────────────────────────

const conAcceso = {
  negocio: { select: { id: true, nombre: true, estado: true } },
  sucursales: { select: { sucursal: { select: { id: true, nombre: true } } } },
} satisfies Prisma.UsuarioInclude;

type FilaUsuario = Prisma.UsuarioGetPayload<{ include: typeof conAcceso }>;

function aUsuarioConAcceso(fila: FilaUsuario): UsuarioConAcceso {
  return {
    id: fila.id,
    nombre: fila.nombre,
    email: fila.email,
    passwordHash: fila.passwordHash,
    rol: fila.rol,
    permisos: fila.permisos,
    activo: fila.activo,
    debeCambiarPassword: fila.debeCambiarPassword,
    negocio: fila.negocio,
    sucursales: fila.sucursales.map(({ sucursal }) => sucursal),
  };
}

function aEmpleado(fila: FilaUsuario): Empleado {
  return {
    id: fila.id,
    nombre: fila.nombre,
    email: fila.email,
    rol: fila.rol,
    activo: fila.activo,
    permisos: fila.permisos,
    sucursales: fila.sucursales.map(({ sucursal }) => sucursal),
  };
}

export class UsuarioRepositoryPrisma implements UsuarioRepository {
  constructor(private readonly db: PrismaClient) {}

  async buscarPorEmail(email: string) {
    const fila = await this.db.usuario.findUnique({ where: { email }, include: conAcceso });
    return fila ? aUsuarioConAcceso(fila) : null;
  }

  async buscarPorId(id: string) {
    const fila = await this.db.usuario.findUnique({ where: { id }, include: conAcceso });
    return fila ? aUsuarioConAcceso(fila) : null;
  }

  async emailEnUso(email: string) {
    return (await this.db.usuario.count({ where: { email } })) > 0;
  }

  async actualizarPassword(id: string, passwordHash: string, debeCambiar: boolean) {
    await this.db.usuario.update({
      where: { id },
      data: { passwordHash, debeCambiarPassword: debeCambiar },
    });
  }

  contarDelNegocio(negocioId: string) {
    return this.db.usuario.count({ where: { negocioId } });
  }

  async limiteDelNegocio(negocioId: string) {
    const negocio = await this.db.negocio.findUnique({
      where: { id: negocioId },
      select: { limiteUsuarios: true },
    });
    return negocio?.limiteUsuarios ?? 0;
  }

  contarSucursalesActivas(negocioId: string, ids: string[]) {
    return this.db.sucursal.count({ where: { negocioId, activa: true, id: { in: ids } } });
  }

  async crear(datos: NuevoUsuario) {
    const fila = await this.db.usuario.create({
      data: {
        negocioId: datos.negocioId,
        nombre: datos.nombre,
        email: datos.email,
        passwordHash: datos.passwordHash,
        rol: datos.rol,
        permisos: datos.permisos,
        debeCambiarPassword: true,
        sucursales: { create: datos.sucursalIds.map((sucursalId) => ({ sucursalId })) },
      },
      include: conAcceso,
    });
    return aEmpleado(fila);
  }

  async listar(negocioId: string, filtro: FiltroPersonal, paginacion: Paginacion) {
    const texto = filtro.buscar?.trim();
    const where: Prisma.UsuarioWhereInput = {
      negocioId,
      ...(filtro.rol && { rol: filtro.rol }),
      AND: [
        // El administrador trabaja en todas las sucursales.
        filtro.sucursalId
          ? { OR: [{ rol: "ADMIN" }, { sucursales: { some: { sucursalId: filtro.sucursalId } } }] }
          : {},
        texto
          ? {
              OR: [
                { nombre: { contains: texto, mode: "insensitive" } },
                { email: { contains: texto, mode: "insensitive" } },
              ],
            }
          : {},
      ],
    };

    const [filas, total] = await Promise.all([
      this.db.usuario.findMany({
        where,
        include: conAcceso,
        orderBy: [{ rol: "asc" }, { nombre: "asc" }],
        ...rango(paginacion),
      }),
      this.db.usuario.count({ where }),
    ]);

    return { datos: filas.map(aEmpleado), total };
  }

  async buscarEmpleado(negocioId: string, id: string) {
    const fila = await this.db.usuario.findFirst({ where: { id, negocioId }, include: conAcceso });
    return fila ? aEmpleado(fila) : null;
  }

  async actualizarEmpleado(negocioId: string, id: string, cambios: CambiosEmpleado) {
    // Las sucursales se reemplazan completas dentro de una transacción.
    const fila = await this.db.$transaction(async (tx) => {
      if (cambios.sucursalIds) {
        await tx.usuarioSucursal.deleteMany({ where: { usuarioId: id } });
        await tx.usuarioSucursal.createMany({
          data: cambios.sucursalIds.map((sucursalId) => ({ usuarioId: id, sucursalId })),
        });
      }

      await tx.usuario.updateMany({
        where: { id, negocioId },
        data: { nombre: cambios.nombre, permisos: cambios.permisos, activo: cambios.activo },
      });

      return tx.usuario.findFirstOrThrow({ where: { id, negocioId }, include: conAcceso });
    });

    return aEmpleado(fila);
  }
}

// ───────────────────────────── Sesiones ─────────────────────────────

export class SesionRepositoryPrisma implements SesionRepository {
  constructor(private readonly db: PrismaClient) {}

  async crear(usuarioId: string, tokenHash: string, expiraEn: Date, conGoogle = false) {
    const sesion = await this.db.sesion.create({ data: { usuarioId, tokenHash, expiraEn, conGoogle } });
    return sesion.id;
  }

  async buscarActiva(tokenHash: string, ahora: Date): Promise<SesionActiva | null> {
    const sesion = await this.db.sesion.findFirst({
      where: { tokenHash, revocadaEn: null, expiraEn: { gt: ahora } },
      include: { usuario: { include: conAcceso } },
    });

    return sesion
      ? { sesionId: sesion.id, usuario: aUsuarioConAcceso(sesion.usuario), conGoogle: sesion.conGoogle }
      : null;
  }

  async revocar(sesionId: string) {
    await this.db.sesion.updateMany({
      where: { id: sesionId, revocadaEn: null },
      data: { revocadaEn: new Date() },
    });
  }

  async revocarDelUsuario(usuarioId: string, exceptoSesionId?: string) {
    await this.db.sesion.updateMany({
      where: {
        usuarioId,
        revocadaEn: null,
        ...(exceptoSesionId && { id: { not: exceptoSesionId } }),
      },
      data: { revocadaEn: new Date() },
    });
  }

  async revocarDelNegocio(negocioId: string) {
    await this.db.sesion.updateMany({
      where: { revocadaEn: null, usuario: { negocioId } },
      data: { revocadaEn: new Date() },
    });
  }
}

// ───────────────────────────── Intentos ─────────────────────────────

export class IntentoRepositoryPrisma implements IntentoRepository {
  constructor(private readonly db: PrismaClient) {}

  fallidosDesde(email: string, desde: Date) {
    return this.db.intentoAcceso.count({
      where: { email, exitoso: false, creadoEn: { gte: desde } },
    });
  }

  async registrar(email: string, exitoso: boolean) {
    await this.db.intentoAcceso.create({ data: { email, exitoso } });
  }
}

// ────────────────────────────── Turnos ──────────────────────────────

const conNombres = {
  usuario: { select: { nombre: true } },
  sucursal: { select: { nombre: true } },
} satisfies Prisma.TurnoInclude;

type FilaTurno = Prisma.TurnoGetPayload<{ include: typeof conNombres }>;

function aTurno(fila: FilaTurno): TurnoDetalle {
  return {
    id: fila.id,
    usuarioId: fila.usuarioId,
    usuario: fila.usuario.nombre,
    sucursalId: fila.sucursalId,
    sucursal: fila.sucursal.nombre,
    inicio: fila.inicio,
    fin: fila.fin,
  };
}

export class TurnoRepositoryPrisma implements TurnoRepository {
  constructor(private readonly db: PrismaClient) {}

  delEmpleadoEntre(usuarioId: string, inicio: Date, fin: Date) {
    return this.db.turno.findMany({
      where: { usuarioId, inicio: { lt: fin }, fin: { gt: inicio } },
      select: { inicio: true, fin: true },
    });
  }

  async crear(datos: Parameters<TurnoRepository["crear"]>[0]) {
    return aTurno(await this.db.turno.create({ data: datos, include: conNombres }));
  }

  async listar(negocioId: string, filtro: FiltroTurnos) {
    const filas = await this.db.turno.findMany({
      where: {
        negocioId,
        inicio: { lt: filtro.hasta },
        fin: { gt: filtro.desde },
        sucursalId: filtro.sucursalId,
        usuarioId: filtro.usuarioId,
      },
      include: conNombres,
      orderBy: { inicio: "asc" },
    });
    return filas.map(aTurno);
  }

  async eliminar(negocioId: string, id: string) {
    const { count } = await this.db.turno.deleteMany({ where: { id, negocioId } });
    return count > 0;
  }
}
