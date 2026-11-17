"use client";

import { Check, ChevronsUpDown, MapPin, Warehouse } from "lucide-react";
import { useState } from "react";
import { useSesion } from "../sesion/SesionProvider";
import { Panel } from "../ui/Panel";

/** Elige en qué tienda o almacén se está trabajando. */
export function SelectorUbicacion({ variante }: { variante: "barra" | "compacto" }) {
  const { ubicaciones, ubicacion, elegirUbicacion } = useSesion();
  const [abierto, setAbierto] = useState(false);

  if (!ubicacion) return null;

  const unica = ubicaciones.length <= 1;
  const Icono = ubicacion.tipo === "ALMACEN" ? Warehouse : MapPin;

  return (
    <>
      <button
        type="button"
        disabled={unica}
        onClick={() => setAbierto(true)}
        aria-label={`Trabajando en ${ubicacion.nombre}. Cambiar ubicación`}
        className={
          variante === "compacto"
            ? "presionable flex h-9 max-w-[58vw] items-center gap-1.5 rounded-full bg-superficie pr-3 pl-2.5 text-sm font-semibold ring-1 ring-chocolate-200 ring-inset"
            : "flex w-full items-center gap-3 rounded-[14px] bg-white/85 px-3 py-2.5 text-left ring-1 ring-chocolate-200 transition-colors ring-inset hover:bg-cereza-50"
        }
      >
        <Icono
          className={`shrink-0 ${variante === "compacto" ? "size-4 text-cereza-600" : "size-[18px] text-cereza-600"}`}
        />
        <span className="min-w-0 flex-1">
          {variante === "barra" && <span className="block text-xs text-chocolate-500">Trabajando en</span>}
          <span className="block truncate font-semibold text-chocolate-900">{ubicacion.nombre}</span>
        </span>
        {!unica && <ChevronsUpDown className="size-4 shrink-0 text-chocolate-400" />}
      </button>

      <Panel
        abierto={abierto}
        alCerrar={() => setAbierto(false)}
        titulo="¿Dónde estás trabajando?"
        subtitulo="El inventario y los registros se hacen en esta ubicación."
      >
        <ul className="flex flex-col gap-2">
          {ubicaciones.map((opcion) => {
            const elegida = opcion.id === ubicacion.id;
            const IconoOpcion = opcion.tipo === "ALMACEN" ? Warehouse : MapPin;

            return (
              <li key={opcion.id}>
                <button
                  type="button"
                  onClick={() => {
                    elegirUbicacion(opcion.id);
                    setAbierto(false);
                  }}
                  className={`presionable flex w-full items-center gap-3 rounded-2xl p-4 text-left ring-1 transition-colors ring-inset ${elegida ? "bg-cereza-50 ring-cereza-200" : "ring-chocolate-100 hover:bg-harina"}`}
                >
                  <span className="grid size-10 place-items-center rounded-xl bg-chocolate-900 text-crema">
                    <IconoOpcion className="size-5" />
                  </span>
                  <span className="flex-1">
                    <span className="block font-semibold">{opcion.nombre}</span>
                    <span className="block text-sm text-chocolate-500">
                      {opcion.tipo === "ALMACEN" ? "Almacén o taller" : "Tienda de atención"}
                    </span>
                  </span>
                  {elegida && <Check className="size-5 text-cereza-600" />}
                </button>
              </li>
            );
          })}
        </ul>
      </Panel>
    </>
  );
}
