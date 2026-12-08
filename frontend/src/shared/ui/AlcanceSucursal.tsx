"use client";

import { Layers, MapPin } from "lucide-react";
import { useSesion } from "../sesion/SesionProvider";

/**
 * Por defecto cada pantalla muestra la sucursal elegida arriba. Este interruptor permite
 * al administrador ver todo el negocio sin un segundo selector de sucursal que choque con el de arriba.
 */
export function AlcanceSucursal({
  todas,
  alCambiar,
}: {
  todas: boolean;
  alCambiar: (todas: boolean) => void;
}) {
  const { ubicacion, sucursalId, ubicaciones } = useSesion();
  const variasSucursales = new Set(ubicaciones.map((u) => u.sucursalId).filter(Boolean)).size > 1;

  if (!variasSucursales) return null;

  const opcion = (activa: boolean) =>
    `presionable inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors ${
      activa ? "bg-hoja-800 text-crema" : "text-chocolate-700 hover:bg-harina"
    }`;

  return (
    <div
      role="group"
      aria-label="Qué sucursales ver"
      className="inline-flex items-center gap-1 rounded-full bg-superficie p-1 ring-1 ring-chocolate-200 ring-inset"
    >
      {sucursalId && (
        <button
          type="button"
          aria-pressed={!todas}
          onClick={() => alCambiar(false)}
          className={opcion(!todas)}
        >
          <MapPin className="size-4" />
          {ubicacion?.nombre}
        </button>
      )}
      <button
        type="button"
        aria-pressed={todas || !sucursalId}
        onClick={() => alCambiar(true)}
        className={opcion(todas || !sucursalId)}
      >
        <Layers className="size-4" />
        Todas las sucursales
      </button>
    </div>
  );
}

/** La sucursal a consultar: la de arriba, o ninguna (todo el negocio) si se pidió ver todas. */
export function useSucursalConsultada(todas: boolean): string | undefined {
  const { sucursalId } = useSesion();
  return todas || !sucursalId ? undefined : sucursalId;
}
