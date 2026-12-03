"use client";

import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Landmark,
  Moon,
  ReceiptText,
  Store,
  Sun,
  Sunset,
  UsersRound,
} from "lucide-react";
import { motion } from "motion/react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { fechaLima } from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { SelectorConIcono } from "@/shared/ui/CamposFiltro";
import { Avatar, Esqueleto } from "@/shared/ui/Elementos";
import { cajaApi } from "../caja/api";
import {
  type Atencion,
  deSesion,
  diaDe,
  fechaConDia,
  fechaCorta,
  horaDe,
  horasCortas,
  horasDe,
  lunesDe,
  sumarDias,
  textoDuracion,
} from "./semana";

type Vista = "dia" | "semana" | "lista";

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const numeroDia = (fecha: string) => Number(fecha.slice(8, 10));

/** Mañana, tarde o noche según la hora en que abrió la caja. */
function franja(atencion: Atencion) {
  const hora = Number(horaDe(atencion.inicio).slice(0, 2));
  if (hora < 12) return { icono: <Sun />, texto: "Mañana", tono: "bg-caramelo-100 text-caramelo-700" };
  if (hora < 18) return { icono: <Sunset />, texto: "Tarde", tono: "bg-cereza-100 text-cereza-700" };
  return { icono: <Moon />, texto: "Noche", tono: "bg-arandano-100 text-arandano-600" };
}

/** Sesiones de caja de la semana (hasta 100), ya convertidas en turnos de atención. */
export function useAtencionDeLaSemana(lunes: string, sucursalId?: string) {
  const [version, setVersion] = useState(0);
  // Se refresca cada minuto para ver quién abre o cierra su caja.
  useEffect(() => {
    const intervalo = setInterval(() => setVersion((v) => v + 1), 60_000);
    return () => clearInterval(intervalo);
  }, []);
  const sesiones = useConsulta(
    () => cajaApi.sesiones({ desde: lunes, hasta: sumarDias(lunes, 6), sucursalId, porPagina: 100 }),
    [lunes, sucursalId, version],
  );
  return sesiones.datos ? sesiones.datos.datos.map(deSesion) : undefined;
}

/** Quién atendió cada día: sale de las cajas abiertas y cerradas, sin programar nada. */
export function AtencionSemana() {
  const { usuario } = useSesion();
  const hoy = fechaLima();
  const [lunes, setLunes] = useState(() => lunesDe());
  const [dia, setDia] = useState(hoy);
  const [vista, setVista] = useState<Vista>("dia");
  const [sucursalId, setSucursalId] = useState("");

  const dias = useMemo(() => Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i)), [lunes]);
  const lista = useAtencionDeLaSemana(lunes, sucursalId || undefined);
  const delDia = (fecha: string) =>
    (lista ?? []).filter((a) => diaDe(a) === fecha).sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));

  function moverSemana(semanas: number) {
    const nuevo = sumarDias(lunes, semanas * 7);
    setLunes(nuevo);
    setDia(sumarDias(nuevo, Math.max(0, dias.indexOf(dia))));
  }

  const esqueleto = (
    <div className="flex flex-col gap-3 p-5">
      <Esqueleto className="h-14 rounded-xl" />
      <Esqueleto className="h-14 rounded-xl" />
    </div>
  );

  return (
    <>
      <p className="mb-4 flex items-start gap-2.5 rounded-2xl bg-hoja-100/70 px-4 py-3 text-sm text-hoja-800">
        <Landmark className="mt-0.5 size-4 shrink-0" />
        <span>
          No hay que programar turnos: cuando alguien <strong>abre su caja</strong> empieza su turno y cuando la{" "}
          <strong>cierra</strong>, termina. Aquí ves quién atendió, dónde y de qué hora a qué hora.
        </span>
      </p>

      {/* Barra: semana, sucursal y vista */}
      <div className="mb-4 flex flex-wrap items-center gap-2.5 rounded-2xl bg-superficie p-3 shadow-[0_12px_30px_-24px_rgb(60_30_10/0.45)] ring-1 ring-chocolate-100">
        <div className="flex items-center gap-1 rounded-[12px] bg-harina p-1 ring-1 ring-chocolate-100">
          <button
            type="button"
            onClick={() => moverSemana(-1)}
            aria-label="Semana anterior"
            className="presionable grid size-8 place-items-center rounded-[9px] text-chocolate-600 hover:bg-superficie"
          >
            <ChevronLeft className="size-4" />
          </button>
          <span className="flex items-center gap-2 px-2 text-sm font-semibold whitespace-nowrap text-chocolate-800">
            <CalendarDays className="size-4 text-cereza-500" />
            Semana del {fechaCorta(dias[0]!)} – {fechaCorta(dias[6]!)}
          </span>
          <button
            type="button"
            onClick={() => moverSemana(1)}
            disabled={dias.includes(hoy)}
            aria-label="Semana siguiente"
            className="presionable grid size-8 place-items-center rounded-[9px] text-chocolate-600 hover:bg-superficie disabled:opacity-30"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
        {!dias.includes(hoy) && (
          <button
            type="button"
            onClick={() => {
              setLunes(lunesDe());
              setDia(hoy);
            }}
            className="h-10 rounded-[10px] px-3 text-sm font-semibold text-cereza-700 hover:bg-cereza-50"
          >
            Ir a hoy
          </button>
        )}

        <div className="w-full sm:w-56">
          <SelectorConIcono
            etiqueta="Sucursal"
            icono={<Store className="size-4" />}
            valor={sucursalId}
            alCambiar={setSucursalId}
            opciones={[
              { valor: "", texto: "Todas las sucursales" },
              ...(usuario?.sucursales ?? []).map((s) => ({ valor: s.id, texto: s.nombre })),
            ]}
          />
        </div>

        <div className="ml-auto flex rounded-[12px] bg-harina p-1 ring-1 ring-chocolate-100" role="tablist">
          {(
            [
              { valor: "dia", texto: "Día" },
              { valor: "semana", texto: "Semana" },
              { valor: "lista", texto: "Lista" },
            ] as const
          ).map((opcion) => (
            <button
              key={opcion.valor}
              type="button"
              role="tab"
              aria-selected={vista === opcion.valor}
              onClick={() => setVista(opcion.valor)}
              className={`relative h-8 rounded-[9px] px-4 text-sm font-semibold transition-colors ${
                vista === opcion.valor ? "text-crema" : "text-chocolate-600 hover:text-chocolate-900"
              }`}
            >
              {vista === opcion.valor && (
                <motion.span
                  layoutId="vista-atencion"
                  className="absolute inset-0 rounded-[9px] bg-hoja-800"
                  transition={{ type: "spring", duration: 0.35, bounce: 0.15 }}
                />
              )}
              <span className="relative">{opcion.texto}</span>
            </button>
          ))}
        </div>
      </div>

      <div
        className={`grid items-start gap-4 ${vista === "semana" ? "" : "xl:grid-cols-[minmax(0,1fr)_320px]"}`}
      >
        <div className="min-w-0">
          {vista === "dia" && (
            <>
              <div className="sin-barra -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-7 lg:px-0">
                {dias.map((fecha, i) => {
                  const elegido = fecha === dia;
                  const futuro = fecha > hoy;
                  const cuenta = delDia(fecha).length;
                  return (
                    <button
                      key={fecha}
                      type="button"
                      aria-pressed={elegido}
                      disabled={futuro}
                      onClick={() => setDia(fecha)}
                      className={`presionable relative flex w-16 shrink-0 flex-col items-center rounded-2xl py-2.5 ring-1 transition-colors ring-inset disabled:opacity-40 lg:w-auto ${
                        elegido
                          ? "bg-cereza-500 text-white shadow-[0_12px_24px_-14px_rgb(210_106_50/0.95)] ring-cereza-500"
                          : "bg-superficie ring-chocolate-100 hover:bg-harina"
                      }`}
                    >
                      <span className={`text-xs font-semibold ${elegido ? "text-white/80" : "text-chocolate-500"}`}>
                        {DIAS[i]}
                      </span>
                      <span className="cifra font-display text-2xl font-semibold">{numeroDia(fecha)}</span>
                      <span
                        className={`mt-0.5 text-[11px] font-medium ${elegido ? "text-white/85" : cuenta ? "text-cereza-700" : "text-transparent"}`}
                      >
                        {cuenta ? `${cuenta} ${cuenta === 1 ? "turno" : "turnos"}` : "·"}
                      </span>
                      {fecha === hoy && !elegido && (
                        <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-cereza-500" />
                      )}
                    </button>
                  );
                })}
              </div>

              <section className="overflow-hidden rounded-[var(--radius-panel)] bg-superficie ring-1 ring-chocolate-100">
                <header className="flex items-center gap-3 border-b border-chocolate-100 px-5 py-4">
                  <span className="grid size-10 place-items-center rounded-xl bg-cereza-100 text-cereza-700">
                    <CalendarDays className="size-5" />
                  </span>
                  <div>
                    <h3 className="font-sans text-base font-semibold">
                      {fechaConDia(dia)}
                      {dia === hoy && (
                        <span className="ml-2 rounded-full bg-cereza-100 px-2 py-0.5 align-middle text-[11px] font-semibold text-cereza-700">
                          Hoy
                        </span>
                      )}
                    </h3>
                    <p className="text-sm text-chocolate-500">
                      {lista
                        ? `${delDia(dia).length} ${delDia(dia).length === 1 ? "turno atendido" : "turnos atendidos"}`
                        : "Cargando…"}
                    </p>
                  </div>
                </header>
                {!lista ? (
                  esqueleto
                ) : delDia(dia).length === 0 ? (
                  <SinAtencion texto={dia === hoy ? "Todavía nadie abrió caja hoy." : "Nadie abrió caja este día."} />
                ) : (
                  <ul className="divide-y divide-chocolate-100">
                    {delDia(dia).map((a) => (
                      <FilaAtencion key={a.id} atencion={a} />
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}

          {vista === "semana" && (
            <div className="sin-barra -mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
              <div className="grid min-w-[840px] grid-cols-7 gap-2.5">
                {dias.map((fecha, i) => (
                  <section
                    key={fecha}
                    className={`flex min-h-56 flex-col rounded-2xl p-2 ring-1 ring-inset ${
                      fecha === hoy ? "bg-cereza-50 ring-cereza-200" : "bg-harina-200/60 ring-chocolate-100"
                    }`}
                  >
                    <h3 className="mb-2 flex items-baseline gap-1.5 px-1.5 pt-1 font-sans text-sm">
                      <span className="font-semibold">{DIAS[i]}</span>
                      <span className="cifra text-chocolate-500">{numeroDia(fecha)}</span>
                      {fecha === hoy && <span className="ml-auto text-[11px] font-semibold text-cereza-700">Hoy</span>}
                    </h3>
                    <ul className="flex flex-col gap-1.5">
                      {delDia(fecha).map((a) => {
                        const f = franja(a);
                        return (
                          <li
                            key={a.id}
                            className="rounded-xl bg-superficie p-2 shadow-[0_6px_14px_-12px_rgb(60_30_10/0.6)] ring-1 ring-chocolate-100"
                          >
                            <p className="truncate text-[13px] font-semibold">{a.usuario}</p>
                            <p className="cifra mt-0.5 flex items-center gap-1 text-xs text-chocolate-500">
                              <span className={`grid size-4 place-items-center rounded [&>svg]:size-3 ${f.tono}`}>
                                {f.icono}
                              </span>
                              {horaDe(a.inicio)}–{a.fin ? horaDe(a.fin) : "ahora"}
                            </p>
                            <p className="truncate text-[11px] text-chocolate-400">{a.caja}</p>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            </div>
          )}

          {vista === "lista" && (
            <section className="overflow-hidden rounded-[var(--radius-panel)] bg-superficie ring-1 ring-chocolate-100">
              {!lista ? (
                esqueleto
              ) : lista.length === 0 ? (
                <SinAtencion texto="Nadie abrió caja esta semana." />
              ) : (
                dias
                  .filter((fecha) => delDia(fecha).length > 0)
                  .map((fecha) => (
                    <div key={fecha}>
                      <h3 className="flex items-center gap-2 border-b border-chocolate-100 bg-harina px-5 py-2 font-sans text-xs font-semibold tracking-wide text-chocolate-600 uppercase">
                        {fechaConDia(fecha)}
                        <span className="cifra rounded-full bg-chocolate-100 px-1.5 text-chocolate-600">
                          {delDia(fecha).length}
                        </span>
                      </h3>
                      <ul className="divide-y divide-chocolate-100">
                        {delDia(fecha).map((a) => (
                          <FilaAtencion key={a.id} atencion={a} />
                        ))}
                      </ul>
                    </div>
                  ))
              )}
            </section>
          )}
        </div>

        <ResumenSemana atenciones={lista} />
      </div>
    </>
  );
}

function SinAtencion({ texto }: { texto: string }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="mb-3 grid size-14 place-items-center rounded-2xl bg-harina text-chocolate-500">
        <Landmark className="size-6" />
      </span>
      <p className="font-semibold">Sin atención</p>
      <p className="mt-1 text-sm text-chocolate-500">{texto}</p>
    </div>
  );
}

function FilaAtencion({ atencion }: { atencion: Atencion }) {
  const f = franja(atencion);
  const abierta = atencion.fin === null;

  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3.5 transition-colors hover:bg-harina/60">
      <div className="flex min-w-0 flex-1 basis-52 items-center gap-3">
        <Avatar nombre={atencion.usuario} />
        <div className="min-w-0">
          <p className="truncate font-semibold text-chocolate-900">{atencion.usuario}</p>
          <p className="flex items-center gap-1 truncate text-[13px] text-chocolate-500">
            <Landmark className="size-3.5 shrink-0" /> {atencion.caja} · {atencion.sucursal}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5">
        <span className={`grid size-8 place-items-center rounded-lg [&>svg]:size-4 ${f.tono}`} title={f.texto}>
          {f.icono}
        </span>
        <div>
          <p className="cifra text-[15px] font-semibold text-chocolate-900">
            {horaDe(atencion.inicio)} – {atencion.fin ? horaDe(atencion.fin) : "ahora"}
          </p>
          <p className="flex items-center gap-1 text-xs text-chocolate-500">
            <Clock className="size-3" /> {textoDuracion(horasDe(atencion))}
          </p>
        </div>
      </div>

      <span className="flex items-center gap-1.5 text-sm text-chocolate-600">
        <ReceiptText className="size-4 text-chocolate-400" />
        <span className="cifra font-semibold">{atencion.ventas}</span> {atencion.ventas === 1 ? "venta" : "ventas"}
      </span>

      <span
        className={`ml-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
          abierta ? "bg-pistacho-100 text-pistacho-700" : "bg-chocolate-100 text-chocolate-600"
        }`}
      >
        <span className={`size-1.5 rounded-full bg-current ${abierta ? "animate-pulse" : ""}`} />
        {abierta ? "Atendiendo" : "Caja cerrada"}
      </span>
    </li>
  );
}

/** Totales de la semana y horas por persona, con las sesiones reales. */
function ResumenSemana({ atenciones }: { atenciones: Atencion[] | undefined }) {
  const porPersona = useMemo(() => {
    const mapa = new Map<string, { nombre: string; horas: number; turnos: number }>();
    for (const a of atenciones ?? []) {
      const actual = mapa.get(a.usuarioId) ?? { nombre: a.usuario, horas: 0, turnos: 0 };
      actual.horas += horasDe(a);
      actual.turnos += 1;
      mapa.set(a.usuarioId, actual);
    }
    return [...mapa.entries()].sort((a, b) => b[1].horas - a[1].horas);
  }, [atenciones]);

  const horasTotales = porPersona.reduce((s, [, p]) => s + p.horas, 0);
  const maximo = Math.max(0.1, ...porPersona.map(([, p]) => p.horas));
  const ahora = (atenciones ?? []).filter((a) => a.fin === null);

  return (
    <aside className="flex flex-col gap-4">
      <section className="rounded-[var(--radius-panel)] bg-superficie p-5 ring-1 ring-chocolate-100">
        <h3 className="font-sans text-base font-semibold">Resumen de la semana</h3>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Dato
            icono={<UsersRound />}
            valor={atenciones ? porPersona.length : "…"}
            texto="Personas"
            tono="bg-arandano-100 text-arandano-600"
          />
          <Dato
            icono={<Landmark />}
            valor={atenciones ? atenciones.length : "…"}
            texto="Turnos"
            tono="bg-cereza-100 text-cereza-700"
          />
          <Dato
            icono={<Clock />}
            valor={atenciones ? horasCortas(horasTotales) : "…"}
            texto="Horas"
            tono="bg-pistacho-100 text-pistacho-700"
          />
        </div>

        {porPersona.length > 0 && (
          <>
            <h4 className="mt-5 mb-2.5 text-xs font-semibold tracking-wide text-chocolate-500 uppercase">
              Horas por persona
            </h4>
            <ul className="flex flex-col gap-3">
              {porPersona.map(([id, p]) => (
                <li key={id} className="flex items-center gap-2.5">
                  <Avatar nombre={p.nombre} tamano="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="truncate font-medium">{p.nombre}</span>
                      <span className="cifra shrink-0 text-xs text-chocolate-500">
                        {horasCortas(p.horas)} h · {p.turnos} {p.turnos === 1 ? "turno" : "turnos"}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-chocolate-100">
                      <motion.div
                        className="h-full rounded-full bg-pistacho-500"
                        initial={{ width: 0 }}
                        animate={{ width: `${(p.horas / maximo) * 100}%` }}
                        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                      />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {ahora.length > 0 && (
        <section className="rounded-[var(--radius-panel)] bg-superficie p-5 ring-1 ring-chocolate-100">
          <h3 className="flex items-center gap-2 font-sans text-base font-semibold">
            <span className="relative flex size-2.5">
              <span className="absolute inset-0 animate-ping rounded-full bg-pistacho-500 opacity-60" />
              <span className="relative size-2.5 rounded-full bg-pistacho-500" />
            </span>
            Atendiendo ahora
          </h3>
          <ul className="mt-3 flex flex-col gap-2.5">
            {ahora.map((a) => (
              <li key={a.id} className="flex items-center gap-2.5 text-sm">
                <Avatar nombre={a.usuario} tamano="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{a.usuario}</span>
                  <span className="block truncate text-xs text-chocolate-500">{a.caja}</span>
                </span>
                <span className="cifra text-xs text-chocolate-500">desde {horaDe(a.inicio)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}

function Dato({ icono, valor, texto, tono }: { icono: ReactNode; valor: ReactNode; texto: string; tono: string }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-2xl bg-harina p-3">
      <span className={`grid size-8 place-items-center rounded-lg [&>svg]:size-4 ${tono}`}>{icono}</span>
      <span className="cifra font-display text-2xl leading-none font-semibold">{valor}</span>
      <span className="text-xs text-chocolate-500">{texto}</span>
    </div>
  );
}
