"use client";

import { Cake, CakeSlice, Candy, Croissant, CupSoda, PartyPopper } from "lucide-react";
import { useState } from "react";
import { urlFoto } from "./api";

// Sin foto, cada categoría tiene su propio ícono y color pastel.
const ESTILOS = [
  { claves: ["torta", "pastel"], icono: Cake, fondo: "bg-cereza-100", color: "text-cereza-600" },
  { claves: ["porci"], icono: CakeSlice, fondo: "bg-caramelo-100", color: "text-caramelo-700" },
  { claves: ["bocad", "dulce", "galle"], icono: Candy, fondo: "bg-arandano-100", color: "text-arandano-600" },
  { claves: ["pan"], icono: Croissant, fondo: "bg-harina-200", color: "text-chocolate-700" },
  { claves: ["bebid"], icono: CupSoda, fondo: "bg-pistacho-100", color: "text-pistacho-700" },
  { claves: ["decor", "vela"], icono: PartyPopper, fondo: "bg-cereza-50", color: "text-cereza-500" },
];

export function estiloPara(categoria: string) {
  const nombre = categoria.toLowerCase();
  return ESTILOS.find((estilo) => estilo.claves.some((clave) => nombre.includes(clave))) ?? ESTILOS[0]!;
}

interface PropsFoto {
  productoId: string;
  tieneFoto: boolean;
  categoria: string;
  className?: string;
  version?: number;
}

export function FotoProducto({
  productoId,
  tieneFoto,
  categoria,
  className = "size-14",
  version,
}: PropsFoto) {
  const [fallo, setFallo] = useState(false);
  const estilo = estiloPara(categoria);
  const Icono = estilo.icono;

  // Si la foto no carga, se muestra el reemplazo: nunca bloquea la operación.
  if (tieneFoto && !fallo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={urlFoto(productoId, version)}
        alt=""
        loading="lazy"
        onError={() => setFallo(true)}
        className={`shrink-0 rounded-xl bg-chocolate-100 object-cover ${className}`}
      />
    );
  }

  return (
    <div className={`grid shrink-0 place-items-center rounded-xl ${estilo.fondo} ${className}`} aria-hidden>
      <Icono className={`size-[42%] ${estilo.color}`} strokeWidth={1.6} />
    </div>
  );
}
