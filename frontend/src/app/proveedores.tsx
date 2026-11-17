"use client";

import { MotionConfig } from "motion/react";
import { type ReactNode, useEffect } from "react";
import { SesionProvider } from "@/shared/sesion/SesionProvider";
import { AvisosProvider } from "@/shared/ui/Avisos";

export function Proveedores({ children }: { children: ReactNode }) {
  // La PWA se activa solo en producción. Una instalación previa en localhost
  // no debe servir archivos obsoletos mientras se desarrolla.
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    if (process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
      return;
    }

    navigator.serviceWorker
      .getRegistrations()
      .then(async (registros) => {
        const propias = registros.filter((registro) => new URL(registro.scope).origin === location.origin);
        if (propias.length === 0) return;
        await Promise.all(propias.map((registro) => registro.unregister()));
        if (navigator.serviceWorker.controller) location.reload();
      })
      .catch(() => undefined);
  }, []);

  return (
    // Respeta la preferencia del sistema de reducir el movimiento.
    <MotionConfig reducedMotion="user">
      <AvisosProvider>
        <SesionProvider>{children}</SesionProvider>
      </AvisosProvider>
    </MotionConfig>
  );
}
