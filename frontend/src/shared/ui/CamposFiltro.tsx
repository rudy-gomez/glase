"use client";

import { CalendarDays, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

/** Campos compactos para las barras de filtros (Ventas, Equipo…). */

export function CampoFecha({
  etiqueta,
  valor,
  minimo,
  maximo,
  alCambiar,
}: {
  etiqueta: string;
  valor: string;
  minimo?: string;
  maximo?: string;
  alCambiar: (v: string) => void;
}) {
  return (
    <label className="flex h-10 items-center gap-2 rounded-[10px] bg-superficie px-3 ring-1 ring-chocolate-200 ring-inset focus-within:ring-2 focus-within:ring-cereza-500">
      <CalendarDays className="size-4 shrink-0 text-chocolate-500" />
      <span className="text-xs font-semibold text-chocolate-500">{etiqueta}</span>
      <input
        type="date"
        value={valor}
        min={minimo}
        max={maximo}
        onChange={(e) => alCambiar(e.target.value)}
        className="cifra min-w-0 flex-1 bg-transparent text-sm font-medium text-chocolate-800 focus:outline-none"
      />
    </label>
  );
}

export function SelectorConIcono({
  etiqueta,
  icono,
  valor,
  opciones,
  alCambiar,
}: {
  etiqueta: string;
  icono: ReactNode;
  valor: string;
  opciones: { valor: string; texto: string }[];
  alCambiar: (v: string) => void;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3 grid -translate-y-1/2 place-items-center text-chocolate-500">
        {icono}
      </span>
      <select
        aria-label={etiqueta}
        value={valor}
        onChange={(e) => alCambiar(e.target.value)}
        className={`h-10 w-full appearance-none truncate rounded-[10px] bg-superficie pr-8 pl-10 text-sm font-medium ring-1 ring-inset focus:ring-2 focus:ring-cereza-500 focus:outline-none ${
          valor ? "text-cereza-700 ring-cereza-500/50" : "text-chocolate-800 ring-chocolate-200"
        }`}
      >
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </select>
      <ChevronRight className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 rotate-90 text-chocolate-500" />
    </div>
  );
}
