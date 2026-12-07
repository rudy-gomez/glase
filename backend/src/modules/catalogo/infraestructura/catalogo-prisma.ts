import type { Prisma, PrismaClient } from "@prisma/client";
import type { Paginacion } from "../../../shared/http/paginacion";
import { rango } from "../../../shared/http/paginacion";
import type {
  Categoria,
  CategoriaRepository,
  FiltroProductos,
  Producto,
  ProductoRepository,
} from "../aplicacion/puertos";
import { referenciaDe } from "../dominio/galeria";
import type { ProductoValido } from "../dominio/producto";

// ──────────────────────────── Categorías ────────────────────────────

export class CategoriaRepositoryPrisma implements CategoriaRepository {
  constructor(private readonly db: PrismaClient) {}

  async listar(negocioId: string): Promise<Categoria[]> {
    const filas = await this.db.categoria.findMany({
      where: { negocioId },
      include: { _count: { select: { productos: { where: { activo: true } } } } },
      orderBy: { nombre: "asc" },
    });

    return filas.map((fila) => ({ id: fila.id, nombre: fila.nombre, productos: fila._count.productos }));
  }

  async existe(negocioId: string, id: string) {
    return (await this.db.categoria.count({ where: { id, negocioId } })) > 0;
  }

  async nombreEnUso(negocioId: string, nombre: string) {
    const total = await this.db.categoria.count({
      where: { negocioId, nombre: { equals: nombre, mode: "insensitive" } },
    });
    return total > 0;
  }

  async crear(negocioId: string, nombre: string): Promise<Categoria> {
    const fila = await this.db.categoria.create({ data: { negocioId, nombre } });
    return { id: fila.id, nombre: fila.nombre, productos: 0 };
  }
}

// ──────────────────────────── Productos ────────────────────────────

const conCategoria = { categoria: { select: { id: true, nombre: true } } } satisfies Prisma.ProductoInclude;
type FilaProducto = Prisma.ProductoGetPayload<{ include: typeof conCategoria }>;

function aProducto(fila: FilaProducto): Producto {
  return {
    id: fila.id,
    nombre: fila.nombre,
    descripcion: fila.descripcion,
    categoria: fila.categoria,
    precio: fila.precio.toNumber(),
    unidad: fila.unidad,
    unidadNombre: fila.unidadNombre,
    codigoBarras: fila.codigoBarras,
    perecible: fila.perecible,
    stockMinimo: fila.stockMinimo,
    tieneFoto: fila.fotoKey !== null,
    galeria: fila.galeria.map(referenciaDe),
    tieneModelo: fila.modeloKey !== null,
    activo: fila.activo,
  };
}

function ordenProductos(filtro: FiltroProductos): Prisma.ProductoOrderByWithRelationInput[] {
  const direccion = filtro.direccion ?? "asc";

  if (filtro.orden === "precio") return [{ precio: direccion }, { nombre: "asc" }];
  if (filtro.orden === "categoria") return [{ categoria: { nombre: direccion } }, { nombre: "asc" }];
  if (filtro.orden === "reciente") return [{ creadoEn: "desc" }];
  return [{ activo: "desc" }, { nombre: direccion }];
}

export class ProductoRepositoryPrisma implements ProductoRepository {
  constructor(private readonly db: PrismaClient) {}

  async buscar(negocioId: string, id: string) {
    const fila = await this.db.producto.findFirst({ where: { id, negocioId }, include: conCategoria });
    return fila ? aProducto(fila) : null;
  }

  async buscarPorCodigo(negocioId: string, codigo: string) {
    const fila = await this.db.producto.findUnique({
      where: { negocioId_codigoBarras: { negocioId, codigoBarras: codigo } },
      include: conCategoria,
    });
    return fila ? aProducto(fila) : null;
  }

  async codigoEnUso(negocioId: string, codigo: string, exceptoId?: string) {
    const total = await this.db.producto.count({
      where: { negocioId, codigoBarras: codigo, ...(exceptoId && { id: { not: exceptoId } }) },
    });
    return total > 0;
  }

  async listar(negocioId: string, filtro: FiltroProductos, paginacion: Paginacion) {
    const where: Prisma.ProductoWhereInput = {
      negocioId,
      ...(filtro.activo !== undefined
        ? { activo: filtro.activo }
        : !filtro.incluirInactivos && { activo: true }),
      ...(filtro.categoriaId && { categoriaId: filtro.categoriaId }),
      // `buscar` ya llega en minúsculas y sin tildes; también sirve para parte de un código.
      ...(filtro.buscar && {
        OR: [
          { nombreBusqueda: { contains: filtro.buscar } },
          { codigoBarras: { startsWith: filtro.buscar } },
        ],
      }),
    };

    const [filas, total] = await Promise.all([
      this.db.producto.findMany({
        where,
        include: conCategoria,
        orderBy: ordenProductos(filtro),
        ...rango(paginacion),
      }),
      this.db.producto.count({ where }),
    ]);

    return { datos: filas.map(aProducto), total };
  }

  async crear(negocioId: string, datos: ProductoValido) {
    return aProducto(await this.db.producto.create({ data: { ...datos, negocioId }, include: conCategoria }));
  }

  async actualizar(negocioId: string, id: string, datos: Partial<ProductoValido> & { activo?: boolean }) {
    const fila = await this.db.producto.update({
      where: { id, negocioId },
      data: datos,
      include: conCategoria,
    });
    return aProducto(fila);
  }

  async claveDeFoto(negocioId: string, id: string) {
    const fila = await this.db.producto.findFirst({ where: { id, negocioId }, select: { fotoKey: true } });
    return fila?.fotoKey ?? null;
  }

  async guardarClaveFoto(negocioId: string, id: string, clave: string) {
    const fila = await this.db.producto.update({
      where: { id, negocioId },
      data: { fotoKey: clave },
      include: conCategoria,
    });
    return aProducto(fila);
  }

  async clavesDeGaleria(negocioId: string, id: string) {
    const fila = await this.db.producto.findFirst({ where: { id, negocioId }, select: { galeria: true } });
    return fila?.galeria ?? [];
  }

  async guardarGaleria(negocioId: string, id: string, claves: string[]) {
    const fila = await this.db.producto.update({
      where: { id, negocioId },
      data: { galeria: claves },
      include: conCategoria,
    });
    return aProducto(fila);
  }

  async claveDeModelo(negocioId: string, id: string) {
    const fila = await this.db.producto.findFirst({ where: { id, negocioId }, select: { modeloKey: true } });
    return fila?.modeloKey ?? null;
  }

  async guardarClaveModelo(negocioId: string, id: string, clave: string | null) {
    const fila = await this.db.producto.update({
      where: { id, negocioId },
      data: { modeloKey: clave },
      include: conCategoria,
    });
    return aProducto(fila);
  }
}
