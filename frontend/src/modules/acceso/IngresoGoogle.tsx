"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { api } from "@/shared/api/cliente";

/** Lo mínimo de Google Identity Services que usamos. */
interface GoogleId {
  initialize(opciones: {
    client_id: string;
    callback: (respuesta: { credential?: string }) => void;
    ux_mode?: "popup";
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }): void;
  renderButton(
    elemento: HTMLElement,
    opciones: { type: "standard"; theme: "outline"; size: "large"; text: "continue_with"; width: number; locale: string },
  ): void;
  prompt(): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

const SCRIPT = "https://accounts.google.com/gsi/client";
let cargaScript: Promise<void> | null = null;

function cargarGoogle(): Promise<void> {
  cargaScript ??= new Promise((resolver, rechazar) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => resolver();
    script.onerror = () => {
      cargaScript = null;
      rechazar(new Error("No se pudo cargar Google."));
    };
    document.head.appendChild(script);
  });
  return cargaScript;
}

/**
 * CA-11.7 · Envuelve el botón propio «Continuar con Google» y pone encima,
 * invisible, el botón oficial de Google: el diseño se conserva y el clic lo
 * atiende Google. Si el ingreso con Google no está habilitado, el clic cae
 * en el botón propio y se avisa.
 */
export function IngresoGoogle({
  children,
  alCredencial,
}: {
  /**
   * Recibe si Google está listo y cómo abrir su selector de cuentas, por si el
   * clic llega al botón propio en lugar del botón oficial.
   */
  children: (listo: boolean, abrirGoogle: () => void) => ReactNode;
  alCredencial: (credencial: string) => void;
}) {
  const capa = useRef<HTMLDivElement>(null);
  const contenedor = useRef<HTMLDivElement>(null);
  const callback = useRef(alCredencial);
  callback.current = alCredencial;
  const [listo, setListo] = useState(false);

  useEffect(() => {
    let vigente = true;

    api
      .get<{ clientId: string | null }>("/auth/google")
      .then(async ({ clientId }) => {
        if (!clientId) return;
        await cargarGoogle();
        const google = window.google?.accounts.id;
        if (!vigente || !google || !capa.current || !contenedor.current) return;

        google.initialize({
          client_id: clientId,
          ux_mode: "popup",
          callback: (respuesta) => respuesta.credential && callback.current(respuesta.credential),
        });
        google.renderButton(capa.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          locale: "es",
          // Google acepta como máximo 400 px de ancho.
          width: Math.min(400, Math.round(contenedor.current.offsetWidth)),
        });
        setListo(true);
      })
      .catch(() => {
        // Sin Google, el formulario sigue funcionando.
      });

    return () => {
      vigente = false;
    };
  }, []);

  return (
    <div ref={contenedor} className="relative">
      {children(listo, () => window.google?.accounts.id.prompt())}
      <div
        ref={capa}
        aria-hidden={!listo}
        className={`absolute inset-0 flex items-center justify-center overflow-hidden opacity-[0.01] ${listo ? "" : "pointer-events-none"}`}
        style={{ colorScheme: "light" }}
      />
    </div>
  );
}
