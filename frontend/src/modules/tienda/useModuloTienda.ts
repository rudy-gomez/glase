"use client";

import { useEffect, useState } from "react";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { tiendaApi } from "./api";

// Una sola consulta por negocio mientras la pestaña siga abierta.
const consultas = new Map<string, Promise<boolean>>();

/**
 * ¿El negocio tiene contratado el módulo de tienda y pedidos en mesa?
 * Devuelve `null` mientras se averigua; el superadministrador nunca lo usa.
 */
export function useModuloTienda(): boolean | null {
  const { usuario } = useSesion();
  const negocioId = usuario?.negocio?.id ?? null;
  const [habilitada, setHabilitada] = useState<boolean | null>(null);

  useEffect(() => {
    if (!negocioId) {
      setHabilitada(false);
      return;
    }
    let vigente = true;
    let consulta = consultas.get(negocioId);
    if (!consulta) {
      consulta = tiendaApi.estado().then(
        (r) => r.habilitada,
        () => {
          consultas.delete(negocioId);
          return false;
        },
      );
      consultas.set(negocioId, consulta);
    }
    void consulta.then((valor) => vigente && setHabilitada(valor));
    return () => {
      vigente = false;
    };
  }, [negocioId]);

  return habilitada;
}
