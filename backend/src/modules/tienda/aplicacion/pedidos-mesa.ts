import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { generarTokenPase, huella } from "../dominio/codigo";
import {
  atencionCerrada,
  mesaConPedidos,
  paseVencido,
  pedidoEnCurso,
  pedidoNoEncontrado,
  pedidoYaCerrado,
  productoNoDisponible,
} from "../dominio/errores";
import {
  agruparLineas,
  MAXIMO_PENDIENTES_POR_MESA,
  MINUTOS_PASE,
  MINUTOS_PEDIDO,
  sumarMinutos,
} from "../dominio/pedido";
import type {
  AtencionTienda,
  CartaConsulta,
  MesaRepository,
  Pase,
  PaseRepository,
  PedidoRepository,
  TiendaRepository,
} from "./puertos";

type Reloj = () => Date;

/**
 * Pedidos desde la mesa.
 * - Escanear el QR fijo da un pase de 15 minutos; volver desde el historial no lo renueva.
 * - Solo se pide con una caja abierta en la sucursal.
 * - Un pedido no es una venta: no toca stock ni caja hasta cobrarse en Vender.
 */
export class PedidosMesa {
  constructor(
    private readonly mesas: MesaRepository,
    private readonly pases: PaseRepository,
    private readonly pedidos: PedidoRepository,
    private readonly tiendas: TiendaRepository,
    private readonly carta: CartaConsulta,
    private readonly atencion: AtencionTienda,
    private readonly reloj: Reloj = () => new Date(),
  ) {}

  /** QR escaneado: entrega el token del pase y el enlace de la tienda; null si el QR ya no sirve. */
  async abrirPase(codigo: string) {
    const mesa = await this.mesas.buscarPorCodigo(codigo.toUpperCase());
    if (!mesa) return null;

    const tienda = await this.tiendas.publicaDeNegocio(mesa.negocioId);
    if (!tienda?.habilitada || !tienda.publicada || !tienda.negocioActivo) return null;
    if (!mesa.activa) return { slug: tienda.slug, token: null };

    const ahora = this.reloj();
    const token = generarTokenPase();
    await this.pases.crear(mesa.id, huella(token), sumarMinutos(ahora, MINUTOS_PASE));

    // Limpieza ocasional, sin procesos programados.
    if (Math.random() < 0.05) await this.pases.limpiar(sumarMinutos(ahora, -24 * 60));

    return { slug: tienda.slug, token };
  }

  /** Lo que ve el cliente en la carta: su mesa, el tiempo restante, el stock y su último pedido. */
  async estado(token: string | undefined) {
    const pase = await this.pase(token);
    if (!pase) return null;

    const tienda = await this.tiendas.publicaDeNegocio(pase.mesa.negocioId);
    const [abierta, disponibles, pedido] = await Promise.all([
      this.atencion.cajaAbiertaEn(pase.mesa.negocioId, pase.mesa.sucursalId),
      this.carta.disponibles(pase.mesa.negocioId, pase.mesa.sucursalId),
      this.pedidos.ultimoDePase(pase.id, this.reloj()),
    ]);

    return {
      slug: tienda?.slug ?? null,
      mesa: { nombre: pase.mesa.nombre, sucursal: pase.mesa.sucursal },
      expiraEn: pase.expiraEn.toISOString(),
      atencionAbierta: abierta,
      disponibles,
      pedido,
    };
  }

  async pedir(
    token: string | undefined,
    entrada: { lineas: { productoId: string; cantidad: number }[]; nota?: string },
  ) {
    const pase = await this.pase(token);
    if (!pase) throw paseVencido();

    const { negocioId, sucursalId, id: mesaId } = pase.mesa;
    const ahora = this.reloj();

    if (!(await this.atencion.cajaAbiertaEn(negocioId, sucursalId))) throw atencionCerrada();
    if ((await this.pedidos.pendientesDePase(pase.id, ahora)) > 0) throw pedidoEnCurso();
    if ((await this.pedidos.pendientesDeMesa(mesaId, ahora)) >= MAXIMO_PENDIENTES_POR_MESA)
      throw mesaConPedidos();

    const [productos, disponibles] = await Promise.all([
      this.carta.productos(negocioId),
      this.carta.disponibles(negocioId, sucursalId),
    ]);
    const porId = new Map(productos.map((p) => [p.id, p]));

    const lineas = agruparLineas(entrada.lineas).map(({ productoId, cantidad }) => {
      const producto = porId.get(productoId);
      if (!producto) throw productoNoDisponible();
      if ((disponibles[productoId] ?? 0) < cantidad) throw productoNoDisponible(producto.nombre);
      return { productoId, nombre: producto.nombre, precio: producto.precio, cantidad };
    });

    const total = Math.round(lineas.reduce((suma, l) => suma + l.precio * l.cantidad, 0) * 100) / 100;

    return this.pedidos.crear({
      negocioId,
      sucursalId,
      mesaId,
      paseId: pase.id,
      nota: entrada.nota?.trim() || null,
      total,
      venceEn: sumarMinutos(ahora, MINUTOS_PEDIDO),
      lineas,
    });
  }

  // ───────────────────────── En caja (Vender) ─────────────────────────

  pendientes(actor: ActorDeNegocio, sucursalId?: string) {
    return this.pedidos.pendientes(actor.negocioId, this.sucursalesVisibles(actor, sucursalId), this.reloj());
  }

  /** Lo toma un cajero: sale de la lista y sus productos pasan al carrito. */
  atender(actor: ActorDeNegocio, id: string) {
    return this.cerrar(actor, id, "ATENDIDO");
  }

  descartar(actor: ActorDeNegocio, id: string) {
    return this.cerrar(actor, id, "DESCARTADO");
  }

  private async cerrar(actor: ActorDeNegocio, id: string, estado: "ATENDIDO" | "DESCARTADO") {
    const ahora = this.reloj();
    const pedido = await this.pedidos.buscar(actor.negocioId, id, ahora);
    if (!pedido || !this.puedeVer(actor, pedido.sucursalId)) throw pedidoNoEncontrado();
    if (!(await this.pedidos.cerrar(actor.negocioId, id, estado, actor.usuarioId, ahora)))
      throw pedidoYaCerrado();
    return { ...pedido, estado };
  }

  private async pase(token: string | undefined): Promise<Pase | null> {
    if (!token) return null;
    const pase = await this.pases.buscarVigente(huella(token), this.reloj());
    return pase?.mesa.activa ? pase : null;
  }

  private puedeVer(actor: ActorDeNegocio, sucursalId: string) {
    return actor.rol === "ADMIN" || actor.sucursalIds.includes(sucursalId);
  }

  private sucursalesVisibles(actor: ActorDeNegocio, sucursalId?: string) {
    if (actor.rol === "ADMIN") return sucursalId ? [sucursalId] : undefined;
    return sucursalId ? actor.sucursalIds.filter((s) => s === sucursalId) : actor.sucursalIds;
  }
}
