import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { validarCantidad, validarMotivo } from "../dominio/existencia";
import { productoNoEncontrado } from "../dominio/errores";
import { verificarUbicacion } from "./acceso-ubicacion";
import { aplicarSalida } from "./operaciones-stock";
import type { CatalogoConsulta, UbicacionesConsulta, UnidadDeTrabajoInventario } from "./puertos";

export interface DatosMerma {
  ubicacionId: string;
  productoId: string;
  cantidad: number;
  motivo: string;
}

/** CA-04.5 y CA-04.6: registra una merma descontando por FEFO dentro de una transacción. */
export class RegistrarMerma {
  constructor(
    private readonly uow: UnidadDeTrabajoInventario,
    private readonly catalogo: CatalogoConsulta,
    private readonly ubicaciones: UbicacionesConsulta,
  ) {}

  async ejecutar(actor: ActorDeNegocio, datos: DatosMerma, ahora = new Date()) {
    validarCantidad(datos.cantidad);
    const motivo = validarMotivo(datos.motivo);

    await verificarUbicacion(this.ubicaciones, actor, datos.ubicacionId);

    // Se permite mermar un producto ya desactivado: puede quedar stock por retirar.
    const producto = await this.catalogo.buscarProducto(actor.negocioId, datos.productoId);
    if (!producto || producto.ubicacionId !== datos.ubicacionId) throw productoNoEncontrado();

    return this.uow.ejecutar((tx) => aplicarSalida(tx, actor, { tipo: "MERMA", ...datos, motivo }, ahora));
  }
}
