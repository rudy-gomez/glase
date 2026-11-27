import { randomUUID } from "node:crypto";
import type { ActorDeNegocio } from "../../../shared/dominio/actor";
import { aCentimos } from "../../../shared/dominio/importe";
import { efectivoInsuficiente } from "../dominio/errores";
import { efectivoEsperado, formatoSoles, puedeRetirar, validarTexto } from "../dominio/sesion-caja";
import { verificarResponsable } from "./cerrar-sesion";
import type { CajaRepository, UnidadDeTrabajoCaja } from "./puertos";
import { vistaMovimiento } from "./vista-sesion";

export interface DatosRetiro {
  tipo: "RETIRO" | "ENTREGA";
  importe: number;
  receptor: string;
  motivo: string;
}

/** CA-07.1 a CA-07.3: retiro o entrega de efectivo, sin superar lo que hay en caja. */
export class RegistrarRetiro {
  constructor(
    private readonly uow: UnidadDeTrabajoCaja,
    private readonly cajas: CajaRepository,
  ) {}

  async ejecutar(actor: ActorDeNegocio, sesionId: string, datos: DatosRetiro) {
    const importe = aCentimos(datos.importe);
    const receptor = validarTexto(datos.receptor, "receptor", 3, 80);
    const motivo = validarTexto(datos.motivo, "motivo", 3, 120);

    const id = randomUUID();

    await this.uow.ejecutar(async (tx) => {
      const sesion = verificarResponsable(actor, await tx.bloquearSesion(actor.negocioId, sesionId));

      const disponible = efectivoEsperado(sesion.fondoInicial, await tx.movimientos(sesion.id));
      if (!puedeRetirar(importe, disponible)) throw efectivoInsuficiente(formatoSoles(disponible));

      await tx.registrarMovimientos(actor.negocioId, sesion.id, actor.usuarioId, [
        { id, tipo: datos.tipo, metodo: "EFECTIVO", importe: -importe, receptor, motivo },
      ]);
    });

    const movimientos = await this.cajas.movimientosDe([sesionId]);
    return vistaMovimiento(movimientos.find((movimiento) => movimiento.id === id)!);
  }
}
