"use client";

import { LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variante = "principal" | "oscuro" | "secundario" | "fantasma" | "peligro";
type Tamano = "sm" | "md" | "lg" | "icono";

const VARIANTES: Record<Variante, string> = {
  principal: "bg-cereza-600 text-white shadow-[var(--shadow-cereza)] hover:bg-cereza-700",
  oscuro: "bg-chocolate-900 text-crema hover:bg-chocolate-800",
  secundario: "bg-superficie text-chocolate-900 ring-1 ring-chocolate-200 ring-inset hover:bg-harina",
  fantasma: "text-chocolate-800 hover:bg-chocolate-100",
  peligro: "bg-cereza-50 text-cereza-700 ring-1 ring-cereza-200 ring-inset hover:bg-cereza-100",
};

const TAMANOS: Record<Tamano, string> = {
  sm: "h-9 px-3 text-sm gap-1.5 rounded-[10px]",
  md: "h-11 px-4 text-[15px] gap-2 rounded-[var(--radius-control)]",
  lg: "h-13 px-6 text-base gap-2.5 rounded-[14px]",
  icono: "size-11 rounded-[var(--radius-control)]",
};

interface PropsBoton extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  tamano?: Tamano;
  icono?: ReactNode;
  cargando?: boolean;
  ancho?: boolean;
}

export function Boton({
  variante = "principal",
  tamano = "md",
  icono,
  cargando = false,
  ancho = false,
  className = "",
  children,
  disabled,
  ...resto
}: PropsBoton) {
  return (
    <button
      type="button"
      disabled={disabled || cargando}
      aria-busy={cargando || undefined}
      className={`presionable inline-flex shrink-0 items-center justify-center font-semibold whitespace-nowrap transition-[background-color,box-shadow,color] duration-150 select-none disabled:pointer-events-none disabled:opacity-45 ${VARIANTES[variante]} ${TAMANOS[tamano]} ${ancho ? "w-full" : ""} ${className}`}
      {...resto}
    >
      {cargando ? <LoaderCircle className="size-[18px] animate-spin" aria-hidden /> : icono}
      {children}
    </button>
  );
}
