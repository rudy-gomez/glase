import { aSoles } from "../../../shared/dominio/importe";
import { resumirSesion } from "../dominio/sesion-caja";
import type { MovimientoCajaGuardado, SesionGuardada } from "./puertos";

/**
 * Lo que la API devuelve de una sesión: importes en soles y el resumen calculado
 * por el dominio. Una sesión cerrada muestra el esperado que se guardó al cerrarla (R7).
 */
export function vistaSesion(sesion: SesionGuardada, movimientos: MovimientoCajaGuardado[]) {
  const resumen = resumirSesion(sesion.fondoInicial, movimientos);
  const cerrada = sesion.cerradaEn !== null;
  const opcional = (valor: number | null) => (valor === null ? null : aSoles(valor));

  return {
    id: sesion.id,
    caja: sesion.caja,
    sucursal: sesion.sucursal,
    responsable: sesion.responsable,
    estado: cerrada ? ("CERRADA" as const) : ("ABIERTA" as const),
    fondoInicial: aSoles(sesion.fondoInicial),
    abiertaEn: sesion.abiertaEn,
    cerradaEn: sesion.cerradaEn,
    ventas: new Set(movimientos.filter((m) => m.tipo === "COBRO").map((m) => m.ventaId)).size,
    porMetodo: resumen.porMetodo.map((total) => ({
      metodo: total.metodo,
      cobros: aSoles(total.cobros),
      devoluciones: aSoles(total.devoluciones),
    })),
    vuelto: aSoles(resumen.vuelto),
    retiros: aSoles(resumen.retiros),
    efectivoEsperado: aSoles(cerrada ? (sesion.efectivoEsperado ?? 0) : resumen.efectivoEsperado),
    efectivoContado: opcional(sesion.efectivoContado),
    diferencia: opcional(sesion.diferencia),
  };
}

export type SesionVista = ReturnType<typeof vistaSesion>;

export function vistaMovimiento(movimiento: MovimientoCajaGuardado) {
  return {
    id: movimiento.id,
    tipo: movimiento.tipo,
    metodo: movimiento.metodo,
    importe: aSoles(movimiento.importe),
    ventaId: movimiento.ventaId,
    receptor: movimiento.receptor,
    motivo: movimiento.motivo,
    responsable: movimiento.responsable,
    creadoEn: movimiento.creadoEn,
  };
}
