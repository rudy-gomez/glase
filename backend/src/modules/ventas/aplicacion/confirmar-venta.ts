import { randomUUID } from "node:crypto";
import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { ErrorDominio } from "../../../shared/dominio/errores";
import { aCentimos } from "../../../shared/dominio/importe";
import {
  productoInactivo,
  productoNoEncontrado,
  sesionNoAbierta,
  sinTiendaEnSucursal,
  stockInsuficientePara,
} from "../dominio/errores";
import {
  type LineaPedida,
  type MetodoPago,
  agruparPagos,
  liquidarPagos,
  totalDe,
  validarLineas,
  valorizar,
} from "../dominio/venta";
import type { CatalogoVenta, UbicacionesVenta, UnidadDeTrabajoVenta, VentaRepository } from "./puertos";

export interface DatosVenta {
  claveIdempotencia: string;
  lineas: LineaPedida[];
  pagos: { metodo: MetodoPago; importe: number }[];
}

/**
 * CA-06.11 a CA-06.17: confirma la venta, descuenta el stock y registra el cobro
 * en una sola transacción. Repetir la misma clave devuelve la venta original.
 */
export class ConfirmarVenta {
  constructor(
    private readonly uow: UnidadDeTrabajoVenta,
    private readonly ventas: VentaRepository,
    private readonly catalogo: CatalogoVenta,
    private readonly ubicaciones: UbicacionesVenta,
  ) {}

  async ejecutar(actor: ActorDeNegocio, datos: DatosVenta, ahora = new Date()) {
    validarLineas(datos.lineas);
    const pagos = agruparPagos(datos.pagos.map((pago) => ({ metodo: pago.metodo, importe: aCentimos(pago.importe) })));

    // R7: un reintento con la misma clave no registra otra venta.
    const previa = await this.ventas.idPorClave(actor.negocioId, datos.claveIdempotencia);
    if (previa) return { venta: (await this.ventas.detalle(actor.negocioId, previa))!, repetida: true };

    // R2: el precio lo pone el catálogo, no la interfaz.
    const lineas = await Promise.all(
      datos.lineas.map(async (linea) => {
        const producto = await this.catalogo.buscarProducto(actor.negocioId, linea.productoId);
        if (!producto) throw productoNoEncontrado();
        if (!producto.activo) throw productoInactivo(producto.nombre);
        return valorizar(linea, { nombre: producto.nombre, precio: aCentimos(producto.precio) });
      }),
    );

    const total = totalDe(lineas);
    const { vuelto } = liquidarPagos(total, pagos);

    try {
      const ventaId = await this.uow.ejecutar(async (tx) => {
        // Bloquear la sesión impide que la caja se cierre a mitad de la venta.
        const sesion = await tx.caja.sesionAbiertaDe(actor);
        if (!sesion) throw sesionNoAbierta();

        const [ubicacionId] = await this.ubicaciones.tiendasDeSucursales(actor.negocioId, [sesion.sucursalId]);
        if (!ubicacionId) throw sinTiendaEnSucursal();

        const id = randomUUID();

        for (const linea of lineas) {
          try {
            await tx.stock.salidaPorVenta(
              actor,
              { ventaId: id, productoId: linea.productoId, ubicacionId, cantidad: linea.cantidad },
              ahora,
            );
          } catch (error) {
            if (error instanceof ErrorDominio && error.codigo === "STOCK_INSUFICIENTE") {
              throw stockInsuficientePara(linea.nombre, error.message);
            }
            throw error;
          }
        }

        // El correlativo se pide al final: su fila queda bloqueada el menor tiempo posible.
        const numero = await tx.ventas.siguienteNumero(actor.negocioId);

        await tx.ventas.crear(actor.negocioId, {
          id,
          numero,
          sucursalId: sesion.sucursalId,
          ubicacionId,
          sesionCajaId: sesion.id,
          usuarioId: actor.usuarioId,
          total,
          vuelto,
          claveIdempotencia: datos.claveIdempotencia,
          lineas,
          pagos,
        });

        await tx.caja.registrarCobro(actor, sesion.id, id, pagos, vuelto);
        return id;
      });

      return { venta: (await this.ventas.detalle(actor.negocioId, ventaId))!, repetida: false };
    } catch (error) {
      // Dos reintentos simultáneos: la base aceptó uno y deshizo el otro por completo.
      if (error instanceof ErrorDominio && error.codigo === "VENTA_DUPLICADA") {
        const id = await this.ventas.idPorClave(actor.negocioId, datos.claveIdempotencia);
        if (id) return { venta: (await this.ventas.detalle(actor.negocioId, id))!, repetida: true };
      }
      throw error;
    }
  }
}
