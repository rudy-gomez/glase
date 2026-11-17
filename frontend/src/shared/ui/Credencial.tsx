"use client";

import { Copy, KeyRound } from "lucide-react";
import { useAvisos } from "./Avisos";
import { Boton } from "./Boton";
import { Panel } from "./Panel";

interface PropsCredencial {
  credencial: { email: string; clave: string } | null;
  alCerrar: () => void;
}

/** Muestra una credencial temporal una sola vez, lista para dictar o copiar. */
export function MostrarCredencial({ credencial, alCerrar }: PropsCredencial) {
  const avisar = useAvisos();

  return (
    <Panel
      abierto={credencial !== null}
      alCerrar={alCerrar}
      titulo="Credencial temporal"
      subtitulo="Compártela con la persona. Al ingresar deberá crear su propia contraseña."
      pie={
        <Boton tamano="lg" ancho onClick={alCerrar}>
          Listo
        </Boton>
      }
    >
      {credencial && (
        <div className="flex flex-col gap-4">
          <div className="rounded-[var(--radius-panel)] bg-chocolate-900 p-6 text-center text-crema">
            <KeyRound className="mx-auto size-6 text-cereza-500" />
            <p className="mt-3 text-sm text-crema/70">{credencial.email}</p>
            <p className="mt-2 font-mono text-[26px] font-semibold tracking-wider">{credencial.clave}</p>
          </div>
          <Boton
            variante="secundario"
            icono={<Copy className="size-[18px]" />}
            onClick={async () => {
              await navigator.clipboard?.writeText(`${credencial.email} · ${credencial.clave}`);
              avisar("Datos de acceso copiados");
            }}
          >
            Copiar datos de acceso
          </Boton>
          <p className="rounded-xl bg-caramelo-100 p-3 text-sm font-medium text-caramelo-700">
            Por seguridad no se volverá a mostrar. Si se pierde, restablece el acceso.
          </p>
        </div>
      )}
    </Panel>
  );
}
