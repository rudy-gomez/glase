"use client";

import { useEffect, useState } from "react";

/** Verdadero por debajo de 1024 px: ahí se usa la vista de aplicación móvil. */
export function useEsMovil(): boolean {
  const [esMovil, setEsMovil] = useState(false);

  useEffect(() => {
    const consulta = window.matchMedia("(max-width: 1023px)");
    const actualizar = () => setEsMovil(consulta.matches);

    actualizar();
    consulta.addEventListener("change", actualizar);
    return () => consulta.removeEventListener("change", actualizar);
  }, []);

  return esMovil;
}
