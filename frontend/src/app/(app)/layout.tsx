"use client";

import type { ReactNode } from "react";
import { AccionRapidaProvider } from "@/modules/inventario/AccionRapida";
import { AppShell } from "@/shared/layout/AppShell";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { PantallaCarga } from "@/shared/ui/PantallaCarga";

/** Rutas privadas: solo se muestran con una sesión válida. */
export default function LayoutPrivado({ children }: { children: ReactNode }) {
  const { usuario, cargando } = useSesion();

  if (cargando || !usuario || usuario.debeCambiarPassword) return <PantallaCarga />;

  return (
    <AccionRapidaProvider>
      <AppShell>{children}</AppShell>
    </AccionRapidaProvider>
  );
}
