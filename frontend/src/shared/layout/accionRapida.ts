"use client";

import { createContext, useContext } from "react";

export type TipoOperacion = "ingreso" | "merma" | "ajuste";

export interface AccionRapida {
  /** Abre el registro de ingreso, merma o ajuste desde cualquier pantalla. */
  abrir: (opciones?: { tipo?: TipoOperacion; productoId?: string }) => void;
  /** Cambia cada vez que se registra una operación; las pantallas lo usan para refrescar. */
  version: number;
}

/**
 * La acción principal del día a día (registrar stock) está a un toque desde
 * cualquier pantalla. Nulo si el usuario no tiene permisos para registrar.
 */
export const ContextoAccionRapida = createContext<AccionRapida | null>(null);

export const useAccionRapida = () => useContext(ContextoAccionRapida);
