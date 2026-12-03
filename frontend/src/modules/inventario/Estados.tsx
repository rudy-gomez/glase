import { textoVencimiento } from "@/shared/formato";
import { Insignia, type Tono } from "@/shared/ui/Elementos";
import type { EstadoExistencia, EstadoLote, TipoMovimiento } from "./api";

const EXISTENCIA: Record<EstadoExistencia, { texto: string; tono: Tono }> = {
  NORMAL: { texto: "Normal", tono: "exito" },
  BAJO_MINIMO: { texto: "Bajo mínimo", tono: "aviso" },
  AGOTADO: { texto: "Agotado", tono: "alerta" },
};

export function InsigniaExistencia({ estado }: { estado: EstadoExistencia }) {
  const { texto, tono } = EXISTENCIA[estado];
  return (
    <Insignia tono={tono} punto>
      {texto}
    </Insignia>
  );
}

export function InsigniaLote({ estado, dias }: { estado: EstadoLote; dias: number | null }) {
  const tono: Tono = estado === "VENCIDO" ? "alerta" : estado === "POR_VENCER" ? "aviso" : "neutro";
  return <Insignia tono={tono}>{textoVencimiento(dias)}</Insignia>;
}

/** Color de cada tipo de movimiento, el mismo en gráficos, insignias e historial. */
export const COLOR_MOVIMIENTO: Record<TipoMovimiento, { tono: Tono; color: string }> = {
  INGRESO: { tono: "exito", color: "var(--color-pistacho-500)" },
  MERMA: { tono: "alerta", color: "var(--color-cereza-600)" },
  AJUSTE: { tono: "info", color: "var(--color-arandano-600)" },
  BAJA_VENCIMIENTO: { tono: "aviso", color: "var(--color-caramelo-500)" },
  VENTA: { tono: "neutro", color: "var(--color-hoja-600)" },
  ANULACION_VENTA: { tono: "neutro", color: "var(--color-chocolate-400)" },
};

/** Cantidad con signo y color: verde si entra, cereza si sale. */
export function CantidadMovimiento({ cantidad }: { cantidad: number }) {
  return (
    <span
      className={`cifra font-display text-lg font-semibold ${cantidad > 0 ? "text-pistacho-700" : "text-cereza-700"}`}
    >
      {cantidad > 0 ? `+${cantidad}` : cantidad}
    </span>
  );
}
