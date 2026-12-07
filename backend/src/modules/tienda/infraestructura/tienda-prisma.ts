import { Prisma, type PrismaClient } from "@prisma/client";
import { fechaEnLima } from "../../../shared/dominio/fechas";
import {
  type AccionPedido,
  type EstadoPedido,
  ESTADOS_EN_CUENTA,
  estadoVisible,
  TRANSICIONES,
} from "../dominio/pedido";
import type {
  CartaConsulta,
  DatosTienda,
  ImagenTienda,
  Mesa,
  MesaRepository,
  NuevoPedido,
  PaseRepository,
  Pedido,
  PedidoRepository,
  ProductoCarta,
  Tienda,
  TiendaPublica,
  TiendaRepository,
} from "../aplicacion/puertos";
import { claveDeReferencia, referenciaDe } from "../../catalogo";
import { normalizarSitio } from "../dominio/sitio";

// ───────────────────────────── Tienda ─────────────────────────────

const conNegocio = {
  negocio: { select: { nombre: true, estado: true, tiendaHabilitada: true } },
} satisfies Prisma.TiendaInclude;
type FilaTienda = Prisma.TiendaGetPayload<{ include: typeof conNegocio }>;

function aTienda(fila: FilaTienda): TiendaPublica {
  return {
    negocioId: fila.negocioId,
    nombre: fila.negocio.nombre,
    slug: fila.slug,
    descripcion: fila.descripcion,
    colorMarca: fila.colorMarca,
    whatsapp: fila.whatsapp,
    direccion: fila.direccion,
    horario: fila.horario,
    instagram: fila.instagram,
    publicada: fila.publicada,
    sitio: normalizarSitio(fila.sitio),
    tieneLogo: fila.logoKey !== null,
    tienePortada: fila.portadaKey !== null,
    actualizadaEn: fila.actualizadaEn.toISOString(),
    habilitada: fila.negocio.tiendaHabilitada,
    negocioActivo: fila.negocio.estado === "ACTIVO",
  };
}

const sinExtras = ({ habilitada: _h, negocioActivo: _a, ...tienda }: TiendaPublica): Tienda => tienda;

export class TiendaRepositoryPrisma implements TiendaRepository {
  constructor(private readonly db: PrismaClient) {}

  async habilitada(negocioId: string) {
    const negocio = await this.db.negocio.findUnique({
      where: { id: negocioId },
      select: { tiendaHabilitada: true },
    });
    return negocio?.tiendaHabilitada ?? false;
  }

  async nombreNegocio(negocioId: string) {
    const negocio = await this.db.negocio.findUnique({ where: { id: negocioId }, select: { nombre: true } });
    return negocio?.nombre ?? "";
  }

  async buscar(negocioId: string) {
    const fila = await this.db.tienda.findUnique({ where: { negocioId }, include: conNegocio });
    return fila ? sinExtras(aTienda(fila)) : null;
  }

  async buscarPorSlug(slug: string) {
    const fila = await this.db.tienda.findUnique({ where: { slug }, include: conNegocio });
    return fila ? aTienda(fila) : null;
  }

  async publicaDeNegocio(negocioId: string) {
    const fila = await this.db.tienda.findUnique({ where: { negocioId }, include: conNegocio });
    return fila ? aTienda(fila) : null;
  }

  async slugEnUso(slug: string, exceptoNegocioId: string) {
    const fila = await this.db.tienda.findUnique({ where: { slug }, select: { negocioId: true } });
    return fila !== null && fila.negocioId !== exceptoNegocioId;
  }

  async guardar(negocioId: string, datos: DatosTienda) {
    const campos = {
      slug: datos.slug,
      descripcion: datos.descripcion,
      colorMarca: datos.colorMarca,
      whatsapp: datos.whatsapp,
      direccion: datos.direccion,
      horario: datos.horario,
      instagram: datos.instagram,
      publicada: datos.publicada,
      ...(datos.sitio && { sitio: datos.sitio as unknown as Prisma.InputJsonValue }),
    };
    const fila = await this.db.tienda.upsert({
      where: { negocioId },
      create: { negocioId, ...campos },
      update: campos,
      include: conNegocio,
    });
    return sinExtras(aTienda(fila));
  }

  async guardarImagen(negocioId: string, imagen: ImagenTienda, clave: string) {
    const fila = await this.db.tienda.update({
      where: { negocioId },
      data: imagen === "logo" ? { logoKey: clave } : { portadaKey: clave },
      include: conNegocio,
    });
    return sinExtras(aTienda(fila));
  }

  async claveImagen(negocioId: string, imagen: ImagenTienda) {
    const fila = await this.db.tienda.findUnique({
      where: { negocioId },
      select: { logoKey: true, portadaKey: true },
    });
    return (imagen === "logo" ? fila?.logoKey : fila?.portadaKey) ?? null;
  }
}

// ───────────────────────────── Mesas ─────────────────────────────

const conSucursal = { sucursal: { select: { nombre: true } } } satisfies Prisma.MesaInclude;
type FilaMesa = Prisma.MesaGetPayload<{ include: typeof conSucursal }>;

const aMesa = (fila: FilaMesa): Mesa & { negocioId: string } => ({
  id: fila.id,
  negocioId: fila.negocioId,
  sucursalId: fila.sucursalId,
  sucursal: fila.sucursal.nombre,
  nombre: fila.nombre,
  codigo: fila.codigo,
  activa: fila.activa,
});

const sinNegocio = ({ negocioId: _n, ...mesa }: Mesa & { negocioId: string }): Mesa => mesa;

export class MesaRepositoryPrisma implements MesaRepository {
  constructor(private readonly db: PrismaClient) {}

  async listar(negocioId: string, sucursalIds?: string[]) {
    const filas = await this.db.mesa.findMany({
      where: { negocioId, ...(sucursalIds ? { sucursalId: { in: sucursalIds } } : {}) },
      include: conSucursal,
      orderBy: [{ sucursal: { nombre: "asc" } }, { creadoEn: "asc" }],
    });
    return filas.map((fila) => sinNegocio(aMesa(fila)));
  }

  async buscar(negocioId: string, id: string) {
    const fila = await this.db.mesa.findFirst({ where: { id, negocioId }, include: conSucursal });
    return fila ? sinNegocio(aMesa(fila)) : null;
  }

  async buscarPorCodigo(codigo: string) {
    const fila = await this.db.mesa.findUnique({ where: { codigo }, include: conSucursal });
    return fila ? aMesa(fila) : null;
  }

  async nombreEnUso(sucursalId: string, nombre: string, exceptoId?: string) {
    const fila = await this.db.mesa.findFirst({
      where: {
        sucursalId,
        nombre: { equals: nombre, mode: "insensitive" },
        ...(exceptoId ? { id: { not: exceptoId } } : {}),
      },
      select: { id: true },
    });
    return fila !== null;
  }

  async crear(negocioId: string, datos: { sucursalId: string; nombre: string; codigo: string }) {
    const fila = await this.db.mesa.create({ data: { negocioId, ...datos }, include: conSucursal });
    return sinNegocio(aMesa(fila));
  }

  async actualizar(
    negocioId: string,
    id: string,
    cambios: { nombre?: string; activa?: boolean; codigo?: string },
  ) {
    const fila = await this.db.mesa.update({ where: { id, negocioId }, data: cambios, include: conSucursal });
    return sinNegocio(aMesa(fila));
  }
}

// ───────────────────────────── Pases ─────────────────────────────

export class PaseRepositoryPrisma implements PaseRepository {
  constructor(private readonly db: PrismaClient) {}

  async crear(mesaId: string, tokenHash: string, expiraEn: Date) {
    await this.db.paseMesa.create({ data: { mesaId, tokenHash, expiraEn } });
  }

  async buscarVigente(tokenHash: string, ahora: Date) {
    const fila = await this.db.paseMesa.findUnique({
      where: { tokenHash },
      include: { mesa: { include: conSucursal } },
    });
    if (!fila || fila.expiraEn <= ahora) return null;
    return { id: fila.id, expiraEn: fila.expiraEn, mesa: aMesa(fila.mesa) };
  }

  async limpiar(antesDe: Date) {
    await this.db.paseMesa.deleteMany({ where: { expiraEn: { lt: antesDe } } });
  }
}

// ──────────────────────────── Pedidos ────────────────────────────

const detallePedido = {
  mesa: { select: { id: true, nombre: true } },
  lineas: true,
} satisfies Prisma.PedidoInclude;
type FilaPedido = Prisma.PedidoGetPayload<{ include: typeof detallePedido }>;

const aPedido = (fila: FilaPedido, ahora: Date): Pedido => ({
  id: fila.id,
  mesa: fila.mesa,
  sucursalId: fila.sucursalId,
  estado: estadoVisible(fila.estado, fila.venceEn, ahora),
  nota: fila.nota,
  total: fila.total.toNumber(),
  creadoEn: fila.creadoEn.toISOString(),
  venceEn: fila.venceEn.toISOString(),
  lineas: fila.lineas.map((l) => ({
    productoId: l.productoId,
    nombre: l.nombre,
    precio: l.precio.toNumber(),
    cantidad: l.cantidad,
  })),
});

const vigentes = (ahora: Date) => ({ estado: "PENDIENTE" as const, venceEn: { gt: ahora } });

export class PedidoRepositoryPrisma implements PedidoRepository {
  constructor(private readonly db: PrismaClient) {}

  pendientesDePase(paseId: string, ahora: Date) {
    return this.db.pedido.count({ where: { paseId, ...vigentes(ahora) } });
  }

  pendientesDeMesa(mesaId: string, ahora: Date) {
    return this.db.pedido.count({ where: { mesaId, ...vigentes(ahora) } });
  }

  async crear(datos: NuevoPedido) {
    const fila = await this.db.pedido.create({
      data: {
        negocioId: datos.negocioId,
        sucursalId: datos.sucursalId,
        mesaId: datos.mesaId,
        paseId: datos.paseId,
        nota: datos.nota,
        total: datos.total,
        venceEn: datos.venceEn,
        lineas: { create: datos.lineas },
      },
      include: detallePedido,
    });
    return aPedido(fila, new Date());
  }

  async ultimoDePase(paseId: string, ahora: Date) {
    const fila = await this.db.pedido.findFirst({
      where: { paseId },
      include: detallePedido,
      orderBy: { creadoEn: "desc" },
    });
    return fila ? aPedido(fila, ahora) : null;
  }

  async pendientes(negocioId: string, sucursalIds: string[] | undefined, ahora: Date) {
    const filas = await this.db.pedido.findMany({
      where: { negocioId, ...vigentes(ahora), ...(sucursalIds ? { sucursalId: { in: sucursalIds } } : {}) },
      include: detallePedido,
      orderBy: { creadoEn: "asc" },
      take: 50,
    });
    return filas.map((fila) => aPedido(fila, ahora));
  }

  async buscar(negocioId: string, id: string, ahora: Date) {
    const fila = await this.db.pedido.findFirst({ where: { id, negocioId }, include: detallePedido });
    return fila ? aPedido(fila, ahora) : null;
  }

  async activos(negocioId: string, sucursalIds: string[] | undefined, ahora: Date) {
    const filas = await this.db.pedido.findMany({
      where: {
        negocioId,
        ...(sucursalIds ? { sucursalId: { in: sucursalIds } } : {}),
        OR: [vigentes(ahora), { estado: { in: [...ESTADOS_EN_CUENTA] } }],
      },
      include: detallePedido,
      orderBy: { creadoEn: "asc" },
      take: 200,
    });
    return filas.map((fila) => aPedido(fila, ahora));
  }

  async cambiar(negocioId: string, id: string, accion: AccionPedido, usuarioId: string, ahora: Date) {
    const { desde, hacia } = TRANSICIONES[accion];
    // Un pendiente vencido ya no se puede aceptar, pero sí descartar.
    const origen = accion === "aceptar" ? vigentes(ahora) : { estado: { in: desde } };
    const { count } = await this.db.pedido.updateMany({
      where: { id, negocioId, ...origen },
      data: {
        estado: hacia,
        ...(accion === "aceptar" ? { atendidoEn: ahora, atendidoPorId: usuarioId } : {}),
      },
    });
    return count === 1;
  }

  async cuentaDeMesa(negocioId: string, mesaId: string) {
    const filas = await this.db.pedido.findMany({
      where: { negocioId, mesaId, estado: { in: [...ESTADOS_EN_CUENTA] } },
      include: detallePedido,
      orderBy: { creadoEn: "asc" },
    });
    return filas.map((fila) => ({ ...aPedido(fila, new Date()), estado: fila.estado }));
  }

  async marcarCobrados(negocioId: string, ids: string[], ahora: Date) {
    const { count } = await this.db.pedido.updateMany({
      where: { negocioId, id: { in: ids }, estado: { in: [...ESTADOS_EN_CUENTA] } },
      data: { estado: "COBRADO", cobradoEn: ahora },
    });
    return count;
  }

  async devolverACuenta(negocioId: string, estados: { id: string; estado: EstadoPedido }[]) {
    await this.db.$transaction(
      estados.map(({ id, estado }) =>
        this.db.pedido.updateMany({
          where: { id, negocioId, estado: "COBRADO", ventaId: null },
          data: { estado, cobradoEn: null },
        }),
      ),
    );
  }

  async asociarVenta(negocioId: string, ids: string[], ventaId: string) {
    await this.db.pedido.updateMany({ where: { negocioId, id: { in: ids } }, data: { ventaId } });
  }
}

// ───────────────────────────── Carta ─────────────────────────────

export class CartaConsultaPrisma implements CartaConsulta {
  constructor(private readonly db: PrismaClient) {}

  async productos(negocioId: string): Promise<ProductoCarta[]> {
    const filas = await this.db.producto.findMany({
      where: { negocioId, activo: true },
      include: { categoria: { select: { id: true, nombre: true } } },
      orderBy: [{ categoria: { nombre: "asc" } }, { nombre: "asc" }],
    });
    return filas.map((fila) => ({
      id: fila.id,
      nombre: fila.nombre,
      descripcion: fila.descripcion,
      categoria: fila.categoria,
      precio: fila.precio.toNumber(),
      unidad: fila.unidad,
      unidadNombre: fila.unidadNombre,
      tieneFoto: fila.fotoKey !== null,
      galeria: fila.galeria.map(referenciaDe),
      tieneModelo: fila.modeloKey !== null,
    }));
  }

  async disponibles(negocioId: string, sucursalId: string) {
    const hoy = fechaEnLima(new Date());
    const filas = await this.db.$queryRaw<{ productoId: string; disponible: number }[]>`
      SELECT l."productoId", SUM(l.cantidad)::int AS disponible
      FROM "Lote" l
      JOIN "Ubicacion" u ON u.id = l."ubicacionId"
      WHERE l."negocioId" = ${negocioId}::uuid
        AND u."sucursalId" = ${sucursalId}::uuid
        AND l.cantidad > 0
        AND (l.vencimiento IS NULL OR l.vencimiento >= ${hoy}::date)
      GROUP BY l."productoId"
    `;
    return Object.fromEntries(filas.map((f) => [f.productoId, f.disponible]));
  }

  async claveArchivo(negocioId: string, productoId: string, tipo: "foto" | "modelo") {
    const fila = await this.db.producto.findFirst({
      where: { id: productoId, negocioId, activo: true },
      select: { fotoKey: true, modeloKey: true },
    });
    return (tipo === "foto" ? fila?.fotoKey : fila?.modeloKey) ?? null;
  }

  async claveDeGaleria(negocioId: string, productoId: string, referencia: string) {
    const fila = await this.db.producto.findFirst({
      where: { id: productoId, negocioId, activo: true },
      select: { galeria: true },
    });
    return claveDeReferencia(fila?.galeria ?? [], referencia);
  }
}
