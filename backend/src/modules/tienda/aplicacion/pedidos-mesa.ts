import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { generarTokenPase, huella } from "../dominio/codigo";
import {
  atencionCerrada,
  cajaDeOtraSucursal,
  cajaSinAbrir,
  cuentaCambio,
  mesaNoEncontrada,
  mesaSinCuenta,
  mesaConPedidos,
  paseVencido,
  pedidoEnCurso,
  pedidoNoEncontrado,
  pedidoYaCerrado,
  productoNoDisponible,
} from "../dominio/errores";
import {
  type AccionPedido,
  agruparLineas,
  MAXIMO_PENDIENTES_POR_MESA,
  MINUTOS_PASE,
  MINUTOS_PEDIDO,
  sumarMinutos,
  TRANSICIONES,
} from "../dominio/pedido";
import type {
  AtencionTienda,
  CartaConsulta,
  CobroTienda,
  MesaRepository,
  MetodoPagoTienda,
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
 * - Un pedido no es una venta: no toca stock ni caja hasta que se cobra la cuenta de la mesa.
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
    private readonly cobro?: CobroTienda,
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

  // ───────────────────────── En el local (pantalla Pedidos) ─────────────────────────

  pendientes(actor: ActorDeNegocio, sucursalId?: string) {
    return this.pedidos.pendientes(actor.negocioId, this.sucursalesVisibles(actor, sucursalId), this.reloj());
  }

  activos(actor: ActorDeNegocio, sucursalId?: string) {
    return this.pedidos.activos(actor.negocioId, this.sucursalesVisibles(actor, sucursalId), this.reloj());
  }

  /** Aceptar, marcar listo o descartar. Si dos personas lo tocan a la vez, solo una lo logra. */
  async cambiar(actor: ActorDeNegocio, id: string, accion: AccionPedido) {
    const ahora = this.reloj();
    const pedido = await this.pedidos.buscar(actor.negocioId, id, ahora);
    if (!pedido || !this.puedeVer(actor, pedido.sucursalId)) throw pedidoNoEncontrado();
    if (!(await this.pedidos.cambiar(actor.negocioId, id, accion, actor.usuarioId, ahora)))
      throw pedidoYaCerrado();
    return { ...pedido, estado: TRANSICIONES[accion].hacia };
  }

  /**
   * Cobra la cuenta de la mesa con una sola venta en la caja de quien cobra.
   * Primero aparta los pedidos (nadie más puede cobrarlos) y, si la venta falla, los devuelve a la cuenta.
   */
  async cobrarMesa(
    actor: ActorDeNegocio,
    mesaId: string,
    datos: { claveIdempotencia: string; pagos: { metodo: MetodoPagoTienda; importe: number }[] },
  ) {
    if (!this.cobro) throw new Error("Cobro no configurado");
    const mesa = await this.mesas.buscar(actor.negocioId, mesaId);
    if (!mesa || !this.puedeVer(actor, mesa.sucursalId)) throw mesaNoEncontrada();

    const sucursalCaja = await this.cobro.sucursalDeCajaAbierta(actor);
    if (!sucursalCaja) throw cajaSinAbrir();
    if (sucursalCaja !== mesa.sucursalId) throw cajaDeOtraSucursal(mesa.sucursal);

    const cuenta = await this.pedidos.cuentaDeMesa(actor.negocioId, mesaId);
    if (cuenta.length === 0) throw mesaSinCuenta();

    const ids = cuenta.map((p) => p.id);
    const estados = cuenta.map((p) => ({ id: p.id, estado: p.estado }));
    const marcados = await this.pedidos.marcarCobrados(actor.negocioId, ids, this.reloj());
    if (marcados !== ids.length) {
      await this.pedidos.devolverACuenta(actor.negocioId, estados);
      throw cuentaCambio();
    }

    try {
      const venta = await this.cobro.registrarVenta(actor, {
        claveIdempotencia: datos.claveIdempotencia,
        lineas: agruparLineas(cuenta.flatMap((p) => p.lineas)),
        pagos: datos.pagos,
      });
      await this.pedidos.asociarVenta(actor.negocioId, ids, venta.id);
      return { mesa: { id: mesa.id, nombre: mesa.nombre }, pedidos: ids, venta };
    } catch (error) {
      await this.pedidos.devolverACuenta(actor.negocioId, estados);
      throw error;
    }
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
