import { fechaLima } from "@/shared/formato";
import type { SesionCaja } from "../caja/api";

/**
 * Un turno de atención es una sesión de caja: quién abrió, en qué caja,
 * desde qué hora y hasta cuándo (o «ahora», si sigue abierta).
 */
export interface Atencion {
  id: string;
  usuarioId: string;
  usuario: string;
  caja: string;
  sucursal: string;
  inicio: string;
  fin: string | null;
  ventas: number;
}

export const deSesion = (sesion: SesionCaja): Atencion => ({
  id: sesion.id,
  usuarioId: sesion.responsable.id,
  usuario: sesion.responsable.nombre,
  caja: sesion.caja.nombre,
  sucursal: sesion.sucursal.nombre,
  inicio: sesion.abiertaEn,
  fin: sesion.cerradaEn,
  ventas: sesion.ventas,
});

// ───────────────────── Fechas "AAAA-MM-DD" en hora de Lima ─────────────────────

export const sumarDias = (fecha: string, dias: number) =>
  new Date(Date.parse(`${fecha}T12:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);

/** Lunes de la semana de la fecha dada (hoy por defecto). */
export function lunesDe(fecha = fechaLima()) {
  const dia = new Date(`${fecha}T12:00:00Z`).getUTCDay();
  return sumarDias(fecha, -((dia + 6) % 7));
}

const diaLima = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" });
const horaLima = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Lima",
});

export const diaDe = (atencion: Atencion) => diaLima.format(new Date(atencion.inicio));
/** "07:00" en hora de Lima. */
export const horaDe = (instante: string) => horaLima.format(new Date(instante));
/** Horas atendidas; si sigue abierta, hasta este momento. */
export const horasDe = (atencion: Atencion) =>
  Math.max(0, ((atencion.fin ? Date.parse(atencion.fin) : Date.now()) - Date.parse(atencion.inicio)) / 3_600_000);

/** "8 h", "7 h 30 min" o "25 min". */
export function textoDuracion(horas: number) {
  const total = Math.round(horas * 60);
  const enteras = Math.floor(total / 60);
  const minutos = total % 60;
  if (!enteras) return `${minutos} min`;
  return minutos ? `${enteras} h ${minutos} min` : `${enteras} h`;
}

/** Horas con un decimal: "7,5". */
export const horasCortas = (horas: number) =>
  (Math.round(horas * 10) / 10).toLocaleString("es-PE", { maximumFractionDigits: 1 });

const formatoCorto = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", timeZone: "UTC" });
export const fechaCorta = (fecha: string) =>
  formatoCorto.format(new Date(`${fecha}T12:00:00Z`)).replace(".", "");

const formatoLargo = new Intl.DateTimeFormat("es-PE", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
/** "Jueves, 4 de diciembre". */
export const fechaConDia = (fecha: string) => {
  const texto = formatoLargo.format(new Date(`${fecha}T12:00:00Z`));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};
