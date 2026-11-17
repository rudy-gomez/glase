"use client";

import { type ReactNode, useEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Dibuja el contenido directamente en <body>.
 * Paneles, escáner y botón flotante usan posición fija; dentro de una pantalla
 * animada quedarían atrapados en ella.
 */
export function Portal({ children }: { children: ReactNode }) {
  const [montado, setMontado] = useState(false);

  useEffect(() => setMontado(true), []);

  return montado ? createPortal(children, document.body) : null;
}
