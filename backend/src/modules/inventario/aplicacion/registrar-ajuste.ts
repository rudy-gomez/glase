import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { validarMotivo } from "../dominio/existencia";
import { ajusteInvalido } from "../dominio/errores";
import { verificarUbicacion } from "./acceso-ubicacion";
import { aplicarEntrada, aplicarSalida, productoOperable, vencimientoDeEntrada } from "./operaciones-stock";
import type { CatalogoConsulta, UbicacionesConsulta, UnidadDeTrabajoInventario } from "./puertos";

export interface DatosAjuste {
  ubicacionId: string;
  productoId: string;
  /** Positivo si se contó más de lo registrado; negativo si se contó menos. */
  cantidad: number;
  vencimiento?: string;
  motivo: string;
}

/** CA-04.7: corrige el stock después de un conteo físico. */
export class RegistrarAjuste {
  constructor(
    private readonly uow: UnidadDeTrabajoInventario,
    private readonly catalogo: CatalogoConsulta,
    private readonly ubicaciones: UbicacionesConsulta,
  ) {}

  async ejecutar(actor: ActorDeNegocio, datos: DatosAjuste, ahora = new Date()) {
    if (!Number.isInteger(datos.cantidad) || datos.cantidad === 0) {
      throw ajusteInvalido();
    }

    const motivo = validarMotivo(datos.motivo);
    await verificarUbicacion(this.ubicaciones, actor, datos.ubicacionId);
    const producto = await productoOperable(
      this.catalogo,
      actor.negocioId,
      datos.productoId,
      datos.ubicacionId,
    );

    // Ajuste negativo: sale por FEFO, igual que una merma.
    if (datos.cantidad < 0) {
      return this.uow.ejecutar((tx) =>
        aplicarSalida(
          tx,
          actor,
          {
            tipo: "AJUSTE",
            productoId: producto.id,
            ubicacionId: datos.ubicacionId,
            cantidad: -datos.cantidad,
            motivo,
          },
          ahora,
        ),
      );
    }

    // Ajuste positivo: entra como un lote nuevo.
    const vencimiento = vencimientoDeEntrada(producto, datos.vencimiento, ahora);

    return this.uow.ejecutar((tx) =>
      aplicarEntrada(tx, actor, {
        tipo: "AJUSTE",
        productoId: producto.id,
        ubicacionId: datos.ubicacionId,
        cantidad: datos.cantidad,
        vencimiento,
        codigoLote: null,
        motivo,
      }),
    );
  }
}
