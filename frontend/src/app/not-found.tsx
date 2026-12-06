"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PaginaTienda } from "@/modules/tienda/PaginaTienda";
import { rutaDeTienda } from "@/modules/tienda/rutas";
import { Isotipo } from "@/shared/ui/Logo";

/**
 * La interfaz es estática: glase.app/<enlace>/ no existe como archivo y llega aquí.
 * Si la ruta tiene forma de enlace de tienda, se muestra esa tienda; si no, «no encontrada».
 */
export default function NoEncontrada() {
  const ruta = usePathname();
  const tienda = rutaDeTienda(ruta);

  if (tienda) return <PaginaTienda slug={tienda.enlace} vista={tienda.vista} />;

  return (
    <div className="grid min-h-dvh place-items-center bg-harina px-6 text-center text-chocolate-900">
      <div>
        <Isotipo className="mx-auto size-14" />
        <h1 className="mt-5 font-display text-[32px] font-semibold">Página no encontrada</h1>
        <p className="mt-2 text-chocolate-500">La dirección no existe o cambió.</p>
        <Link
          href="/"
          className="mt-6 inline-flex rounded-full bg-hoja-800 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
