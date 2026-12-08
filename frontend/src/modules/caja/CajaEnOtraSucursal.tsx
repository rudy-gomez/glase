"use client";

import { ArrowRightLeft, MapPin } from "lucide-react";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { Boton } from "@/shared/ui/Boton";
import type { SesionCaja } from "./api";

/**
 * Cada persona tiene a lo más una caja abierta. Si está en otra sucursal que la elegida arriba,
 * no se muestran sus montos aquí (parecerían de esta sucursal): se ofrece ir a la sucursal de la caja.
 */
export function CajaEnOtraSucursal({ sesion, accion }: { sesion: SesionCaja; accion: string }) {
  const { ubicaciones, ubicacion, elegirUbicacion } = useSesion();
  const tienda = ubicaciones.find((u) => u.tipo === "TIENDA" && u.sucursalId === sesion.sucursal.id);

  return (
    <section className="mx-auto flex max-w-xl flex-col items-center rounded-[28px] bg-superficie px-6 py-10 text-center ring-1 ring-chocolate-100">
      <span className="mb-4 grid size-14 place-items-center rounded-2xl bg-caramelo-100 text-caramelo-700">
        <MapPin className="size-7" />
      </span>
      <h2 className="font-display text-2xl font-semibold tracking-[-0.02em]">
        Tu caja está abierta en otra sucursal
      </h2>
      <p className="mt-2 text-chocolate-600">
        Tienes <strong>{sesion.caja.nombre}</strong> abierta en <strong>{sesion.sucursal.nombre}</strong>, y
        arriba estás viendo <strong>{ubicacion?.nombre ?? "otra ubicación"}</strong>. {accion}
      </p>
      {tienda && (
        <Boton
          className="mt-6"
          icono={<ArrowRightLeft className="size-4" />}
          onClick={() => elegirUbicacion(tienda.id)}
        >
          Ir a {tienda.nombre}
        </Boton>
      )}
    </section>
  );
}
