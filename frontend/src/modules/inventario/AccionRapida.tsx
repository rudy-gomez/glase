"use client";

import { type ReactNode, useCallback, useMemo, useState } from "react";
import { type AccionRapida, ContextoAccionRapida, type TipoOperacion } from "@/shared/layout/accionRapida";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { FormularioMovimiento } from "./FormularioMovimiento";

/**
 * Registro de stock disponible desde cualquier pantalla (botón central del celular
 * y botón de la barra lateral). Solo existe si el usuario puede registrar algo.
 */
export function AccionRapidaProvider({ children }: { children: ReactNode }) {
  const { usuario, ubicacion, puede } = useSesion();
  const [abierto, setAbierto] = useState<{ tipo?: TipoOperacion; productoId?: string } | null>(null);
  const [version, setVersion] = useState(0);

  const permitido =
    usuario?.rol !== "SUPERADMIN" &&
    ubicacion !== null &&
    (puede("inventario.ingresar") || puede("inventario.merma") || puede("inventario.ajustar"));

  const abrir = useCallback(
    (opciones: { tipo?: TipoOperacion; productoId?: string } = {}) => setAbierto(opciones),
    [],
  );

  const valor = useMemo<AccionRapida | null>(
    () => (permitido ? { abrir, version } : null),
    [permitido, abrir, version],
  );

  return (
    <ContextoAccionRapida.Provider value={valor}>
      {children}
      {permitido && (
        <FormularioMovimiento
          abierto={abierto !== null}
          alCerrar={() => setAbierto(null)}
          tipoInicial={abierto?.tipo ?? "ingreso"}
          productoInicial={abierto?.productoId ?? null}
          alRegistrar={() => setVersion((v) => v + 1)}
        />
      )}
    </ContextoAccionRapida.Provider>
  );
}
