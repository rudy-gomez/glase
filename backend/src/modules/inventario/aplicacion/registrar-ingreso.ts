import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { validarCantidad } from "../dominio/existencia";
import { verificarUbicacion } from "./acceso-ubicacion";
import { aplicarEntrada, productoOperable, vencimientoDeEntrada } from "./operaciones-stock";
import type { CatalogoConsulta, UbicacionesConsulta, UnidadDeTrabajoInventario } from "./puertos";

export interface DatosIngreso {
  ubicacionId: string;
  productoId: string;
  cantidad: number;
  vencimiento?: string;
  codigoLote?: string;
  motivo?: string;
}

/** CA-04.3 y CA-04.4: registra un ingreso como un lote nuevo. */
export class RegistrarIngreso {
  constructor(
    private readonly uow: UnidadDeTrabajoInventario,
    private readonly catalogo: CatalogoConsulta,
    private readonly ubicaciones: UbicacionesConsulta,
  ) {}

  async ejecutar(actor: ActorDeNegocio, datos: DatosIngreso, ahora = new Date()) {
    validarCantidad(datos.cantidad);
    await verificarUbicacion(this.ubicaciones, actor, datos.ubicacionId);

    const producto = await productoOperable(
      this.catalogo,
      actor.negocioId,
      datos.productoId,
      datos.ubicacionId,
    );
    const vencimiento = vencimientoDeEntrada(producto, datos.vencimiento, ahora);

    return this.uow.ejecutar((tx) =>
      aplicarEntrada(tx, actor, {
        tipo: "INGRESO",
        productoId: producto.id,
        ubicacionId: datos.ubicacionId,
        cantidad: datos.cantidad,
        vencimiento,
        codigoLote: datos.codigoLote?.trim() || null,
        motivo: datos.motivo?.trim() || null,
      }),
    );
  }
}
