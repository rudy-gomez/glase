"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { inicioPara } from "@/shared/layout/navegacion";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { PantallaCarga } from "@/shared/ui/PantallaCarga";

/** Punto de entrada: lleva a cada usuario a su pantalla principal. */
export default function Entrada() {
  const router = useRouter();
  const { usuario, cargando } = useSesion();

  useEffect(() => {
    if (cargando) return;
    router.replace(usuario ? inicioPara(usuario.rol) : "/ingresar/");
  }, [cargando, usuario, router]);

  return <PantallaCarga />;
}
