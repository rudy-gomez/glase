/**
 * Las fechas de vencimiento se manejan como texto "AAAA-MM-DD" en hora de Lima,
 * para que "hoy" sea el mismo día que ve el personal en la tienda (R7).
 */
const ZONA = "America/Lima";
const MS_POR_DIA = 86_400_000;

const formato = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZONA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function fechaEnLima(instante: Date): string {
  return formato.format(instante);
}

/** Días de `desde` a `hasta`. Negativo si `hasta` ya pasó. */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / MS_POR_DIA);
}

export function sumarDias(fecha: string, dias: number): string {
  return new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * MS_POR_DIA).toISOString().slice(0, 10);
}

export function esFechaValida(fecha: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(fecha) && !Number.isNaN(Date.parse(`${fecha}T00:00:00Z`));
}

/** Suma meses respetando fin de mes: 31 de enero + 1 mes = 28 o 29 de febrero. */
export function sumarMeses(fecha: string, meses: number): string {
  const [anio, mes, dia] = fecha.split("-").map(Number) as [number, number, number];
  const destino = new Date(Date.UTC(anio, mes - 1 + meses, 1));
  const ultimoDia = new Date(Date.UTC(destino.getUTCFullYear(), destino.getUTCMonth() + 1, 0)).getUTCDate();

  destino.setUTCDate(Math.min(dia, ultimoDia));
  return destino.toISOString().slice(0, 10);
}

/** Columnas DATE de PostgreSQL ↔ texto "AAAA-MM-DD". */
export const aTextoFecha = (valor: Date | null): string | null =>
  valor ? valor.toISOString().slice(0, 10) : null;
export const aFechaDb = (fecha: string): Date => new Date(`${fecha}T00:00:00Z`);

/** Primer instante de un día de Lima (UTC−5, sin horario de verano). */
export const inicioDelDia = (fecha: string): Date => new Date(`${fecha}T00:00:00-05:00`);

/** Primer instante del día siguiente: sirve como límite exclusivo de un rango "hasta". */
export const inicioDelDiaSiguiente = (fecha: string): Date => inicioDelDia(sumarDias(fecha, 1));
