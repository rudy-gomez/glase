"use client";

import type { ReactNode } from "react";

/**
 * Colores de datos en hexadecimal: los atributos SVG de los gráficos no leen variables CSS.
 * Son los mismos tonos del tema (globals.css).
 */
export const COLOR = {
  chocolate: "#2a140d",
  chocolateSuave: "#8a6556",
  rejilla: "#efe8e5",
  cereza: "#cf2148",
  pistacho: "#2e9a6b",
  caramelo: "#e08a1e",
  arandano: "#4b58c4",
  crema: "#f7e6cf",
};

export const ejeTexto = { fill: COLOR.chocolateSuave, fontSize: 12 };

interface FilaTooltip {
  color: string;
  nombre: string;
  valor: ReactNode;
}

/** Tooltip de los gráficos: compacto, con el color de cada serie. */
export function CajaTooltip({
  titulo,
  filas,
  pie,
}: {
  titulo: ReactNode;
  filas: FilaTooltip[];
  pie?: ReactNode;
}) {
  return (
    <div className="min-w-44 rounded-xl bg-chocolate-900 px-3.5 py-3 text-sm text-crema shadow-[var(--shadow-flotante)]">
      <p className="mb-2 font-semibold first-letter:uppercase">{titulo}</p>
      <ul className="flex flex-col gap-1">
        {filas.map((fila) => (
          <li key={fila.nombre} className="flex items-center gap-2">
            <span className="size-2 rounded-full" style={{ background: fila.color }} />
            <span className="flex-1 text-crema/75">{fila.nombre}</span>
            <span className="cifra font-semibold">{fila.valor}</span>
          </li>
        ))}
      </ul>
      {pie && <p className="mt-2 border-t border-white/10 pt-2 text-xs text-crema/60">{pie}</p>}
    </div>
  );
}

/** Leyenda simple para acompañar un gráfico. */
export function Leyenda({ series }: { series: { color: string; nombre: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-chocolate-500">
      {series.map((serie) => (
        <li key={serie.nombre} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: serie.color }} />
          {serie.nombre}
        </li>
      ))}
    </ul>
  );
}
