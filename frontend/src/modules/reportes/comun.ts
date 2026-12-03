/** Colores de cada sucursal en la comparativa. */
export const COLORES_SUCURSAL = ["#d26a32", "#2e9a6b", "#4b58c4", "#e08a1e", "#8b3cba", "#00a3b8"];

const diaCorto = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", timeZone: "UTC" });

/** "2026-12-03" → "3 dic." */
export const etiquetaDia = (fecha: string) => diaCorto.format(new Date(`${fecha}T12:00:00Z`));
