import { Insignia, type Tono } from "@/shared/ui/Elementos";
import type { EstadoSuscripcion } from "./api";

export const ESTADO_SUSCRIPCION: Record<EstadoSuscripcion, { texto: string; tono: Tono }> = {
  ACTIVA: { texto: "Al día", tono: "exito" },
  POR_VENCER: { texto: "Por vencer", tono: "aviso" },
  VENCIDA: { texto: "Vencida", tono: "alerta" },
  SUSPENDIDA: { texto: "Suspendida", tono: "oscuro" },
  SIN_PLAN: { texto: "Sin plan", tono: "neutro" },
};

export function InsigniaSuscripcion({ estado }: { estado: EstadoSuscripcion }) {
  const { texto, tono } = ESTADO_SUSCRIPCION[estado];
  return (
    <Insignia tono={tono} punto>
      {texto}
    </Insignia>
  );
}

/** "Vence en 12 días", "Venció hace 3 días", "Vence hoy". */
export function textoRenovacion(dias: number | null): string {
  if (dias === null) return "Sin fecha de vencimiento";
  if (dias < -1) return `Venció hace ${-dias} días`;
  if (dias === -1) return "Venció ayer";
  if (dias === 0) return "Vence hoy";
  if (dias === 1) return "Vence mañana";
  return `Vence en ${dias} días`;
}
