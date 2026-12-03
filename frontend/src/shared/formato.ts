/** Formatos de presentación en español del Perú. */

const soles = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });
const fechaCorta = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "short",
  timeZone: "America/Lima",
});
const fechaHora = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Lima",
});
const hora = new Intl.DateTimeFormat("es-PE", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Lima",
});
const diaSemana = new Intl.DateTimeFormat("es-PE", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "America/Lima",
});

export const formatoSoles = (monto: number) => soles.format(monto);

/** "AAAA-MM-DD" → "2 nov." (sin desfase de zona horaria). */
export const formatoFecha = (fecha: string) => fechaCorta.format(new Date(`${fecha}T12:00:00-05:00`));

export const formatoFechaHora = (instante: string | Date) => fechaHora.format(new Date(instante));

export const formatoHora = (instante: string | Date) => hora.format(new Date(instante));

export const formatoDiaSemana = (instante: Date) => diaSemana.format(instante);

/** Texto amable para un vencimiento: "Vence hoy", "Vence mañana", "Venció hace 2 días". */
export function textoVencimiento(dias: number | null): string {
  if (dias === null) return "Sin vencimiento";
  if (dias < -1) return `Venció hace ${-dias} días`;
  if (dias === -1) return "Venció ayer";
  if (dias === 0) return "Vence hoy";
  if (dias === 1) return "Vence mañana";
  return `Vence en ${dias} días`;
}

export const UNIDAD_CORTA: Record<string, string> = { UNIDAD: "und.", PORCION: "porc.", KG: "kg" };

/** Unidad abreviada; si es una unidad propia del negocio (ej. "docena"), su nombre. */
export const unidadCorta = (unidad: string, nombre?: string | null) =>
  nombre || UNIDAD_CORTA[unidad] || unidad.toLowerCase();

export function iniciales(nombre: string): string {
  return nombre
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]!.toUpperCase())
    .join("");
}

export function saludo(ahora = new Date()): string {
  const horaLima = Number(
    new Intl.DateTimeFormat("es-PE", { hour: "numeric", hour12: false, timeZone: "America/Lima" }).format(
      ahora,
    ),
  );
  if (horaLima < 12) return "Buenos días";
  if (horaLima < 19) return "Buenas tardes";
  return "Buenas noches";
}

/** Fecha de Lima "AAAA-MM-DD", desplazada los días indicados (negativo hacia atrás). */
export function fechaLima(dias = 0): string {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date());
  return new Date(Date.parse(`${hoy}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
}

/** Fecha "AAAA-MM-DD" en texto largo: "lunes 2 de noviembre". */
export const formatoFechaLarga = (fecha: string) =>
  new Intl.DateTimeFormat("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${fecha}T12:00:00Z`));

/** "2026-10" → "oct." */
export const formatoMes = (mes: string) =>
  new Intl.DateTimeFormat("es-PE", { month: "short", timeZone: "UTC" }).format(
    new Date(`${mes}-15T12:00:00Z`),
  );

/** Variación porcentual redondeada; null si no hay base para comparar. */
export function variacion(actual: number, anterior: number): number | null {
  if (anterior === 0) return actual === 0 ? 0 : null;
  return Math.round(((actual - anterior) / anterior) * 100);
}
