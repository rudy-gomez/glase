"use client";

import { Check, ChevronDown, Minus, Plus } from "lucide-react";
import { type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, useId } from "react";

const BASE_CAMPO =
  "w-full rounded-[var(--radius-control)] bg-superficie px-3.5 text-chocolate-900 ring-1 ring-chocolate-200 ring-inset transition-shadow duration-150 focus:ring-2 focus:ring-cereza-500 focus:outline-none disabled:bg-chocolate-100 disabled:text-chocolate-500";

interface PropsEtiqueta {
  etiqueta: string;
  ayuda?: string;
  error?: string;
  children: (id: string, descripcion?: string) => ReactNode;
}

/** Etiqueta arriba, ayuda o error abajo: el mismo orden en todos los formularios. */
function ConEtiqueta({ etiqueta, ayuda, error, children }: PropsEtiqueta) {
  const id = useId();
  const descripcion = error || ayuda ? `${id}-desc` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-chocolate-800">
        {etiqueta}
      </label>
      {children(id, descripcion)}
      {error ? (
        <p id={descripcion} className="text-[13px] font-medium text-cereza-700" role="alert">
          {error}
        </p>
      ) : (
        ayuda && (
          <p id={descripcion} className="text-[13px] text-chocolate-500">
            {ayuda}
          </p>
        )
      )}
    </div>
  );
}

interface PropsCampo extends InputHTMLAttributes<HTMLInputElement> {
  etiqueta: string;
  ayuda?: string;
  error?: string;
  /** Elemento a la derecha dentro del campo (un botón de escanear, por ejemplo). */
  accesorio?: ReactNode;
  prefijo?: string;
}

export function Campo({ etiqueta, ayuda, error, accesorio, prefijo, className = "", ...resto }: PropsCampo) {
  return (
    <ConEtiqueta etiqueta={etiqueta} ayuda={ayuda} error={error}>
      {(id, descripcion) => (
        <div className="relative">
          {prefijo && (
            <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-semibold text-chocolate-500">
              {prefijo}
            </span>
          )}
          <input
            id={id}
            aria-invalid={Boolean(error)}
            aria-describedby={descripcion}
            className={`${BASE_CAMPO} h-12 ${prefijo ? "pl-10" : ""} ${accesorio ? "pr-12" : ""} ${error ? "ring-cereza-500" : ""} ${className}`}
            {...resto}
          />
          {accesorio && <div className="absolute top-1/2 right-1.5 -translate-y-1/2">{accesorio}</div>}
        </div>
      )}
    </ConEtiqueta>
  );
}

interface PropsSelector extends SelectHTMLAttributes<HTMLSelectElement> {
  etiqueta: string;
  ayuda?: string;
  error?: string;
  opciones: { valor: string; texto: string }[];
  vacio?: string;
}

export function Selector({
  etiqueta,
  ayuda,
  error,
  opciones,
  vacio,
  className = "",
  ...resto
}: PropsSelector) {
  return (
    <ConEtiqueta etiqueta={etiqueta} ayuda={ayuda} error={error}>
      {(id, descripcion) => (
        <div className="relative">
          <select
            id={id}
            aria-describedby={descripcion}
            className={`${BASE_CAMPO} h-12 appearance-none pr-10 ${className}`}
            {...resto}
          >
            {vacio !== undefined && <option value="">{vacio}</option>}
            {opciones.map((opcion) => (
              <option key={opcion.valor} value={opcion.valor}>
                {opcion.texto}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-chocolate-500" />
        </div>
      )}
    </ConEtiqueta>
  );
}

/** Selector compacto para barras de filtros, sin etiqueta visible. */
export function SelectorCompacto({
  etiqueta,
  opciones,
  className = "",
  ...resto
}: SelectHTMLAttributes<HTMLSelectElement> & {
  etiqueta: string;
  opciones: { valor: string; texto: string }[];
}) {
  return (
    <div className={`relative ${className}`}>
      <select
        aria-label={etiqueta}
        className="h-10 w-full appearance-none rounded-[10px] bg-superficie pr-9 pl-3 text-sm font-semibold text-chocolate-800 ring-1 ring-chocolate-200 ring-inset focus:ring-2 focus:ring-cereza-500 focus:outline-none"
        {...resto}
      >
        {opciones.map((opcion) => (
          <option key={opcion.valor} value={opcion.valor}>
            {opcion.texto}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-chocolate-500" />
    </div>
  );
}

interface PropsInterruptor {
  etiqueta: string;
  detalle?: string;
  activo: boolean;
  alCambiar: (activo: boolean) => void;
}

/** Interruptor grande y cómodo para el pulgar. */
export function Interruptor({ etiqueta, detalle, activo, alCambiar }: PropsInterruptor) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      onClick={() => alCambiar(!activo)}
      className="flex w-full items-center gap-4 py-3 text-left"
    >
      <span className="flex-1">
        <span className="block text-[15px] font-semibold text-chocolate-900">{etiqueta}</span>
        {detalle && <span className="block text-[13px] text-chocolate-500">{detalle}</span>}
      </span>
      <span
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 ${activo ? "bg-pistacho-500" : "bg-chocolate-200"}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow-sm transition-transform duration-200 ease-[var(--ease-salida)] ${activo ? "translate-x-5" : ""}`}
        />
      </span>
    </button>
  );
}

/** Casilla de selección (selección múltiple en tablas). */
export function Casilla({
  marcada,
  indeterminada = false,
  alCambiar,
  etiqueta,
}: {
  marcada: boolean;
  indeterminada?: boolean;
  alCambiar: (marcada: boolean) => void;
  etiqueta: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminada ? "mixed" : marcada}
      aria-label={etiqueta}
      onClick={(e) => {
        e.stopPropagation();
        alCambiar(!marcada);
      }}
      className={`grid size-5 shrink-0 place-items-center rounded-md ring-1 transition-colors duration-150 ring-inset ${marcada || indeterminada ? "bg-chocolate-900 ring-chocolate-900" : "bg-superficie ring-chocolate-300 hover:ring-chocolate-500"}`}
    >
      {indeterminada ? (
        <Minus className="size-3.5 text-crema" strokeWidth={3} />
      ) : (
        marcada && <Check className="size-3.5 text-crema" strokeWidth={3} />
      )}
    </button>
  );
}

interface PropsContador {
  etiqueta: string;
  valor: number;
  alCambiar: (valor: number) => void;
  minimo?: number;
  ayuda?: string;
}

/** Cantidad con botones − / + grandes, cómodos para usar en la tienda. */
export function Contador({ etiqueta, valor, alCambiar, minimo = 1, ayuda }: PropsContador) {
  const id = useId();
  const boton =
    "presionable grid size-12 shrink-0 place-items-center rounded-[var(--radius-control)] bg-chocolate-100 text-chocolate-800 hover:bg-chocolate-200";

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-chocolate-800">
        {etiqueta}
      </label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Restar uno"
          onClick={() => alCambiar(Math.max(minimo, valor - 1))}
          className={boton}
        >
          <Minus className="size-5" />
        </button>
        <input
          id={id}
          inputMode="numeric"
          value={Number.isNaN(valor) ? "" : valor}
          onChange={(e) => alCambiar(Number.parseInt(e.target.value.replace(/[^\d-]/g, ""), 10))}
          className={`${BASE_CAMPO} cifra h-12 text-center text-xl font-bold`}
        />
        <button
          type="button"
          aria-label="Sumar uno"
          onClick={() => alCambiar((Number.isNaN(valor) ? 0 : valor) + 1)}
          className={boton}
        >
          <Plus className="size-5" />
        </button>
      </div>
      {ayuda && <p className="text-[13px] text-chocolate-500">{ayuda}</p>}
    </div>
  );
}
