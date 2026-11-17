"use client";

import { KeyRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { FormularioPassword } from "@/modules/acceso/FormularioPassword";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { PantallaCarga } from "@/shared/ui/PantallaCarga";

/** CA-11.4: con una credencial temporal, lo primero es elegir una contraseña propia. */
export default function Pagina() {
  const router = useRouter();
  const { usuario, recargar, salir } = useSesion();

  if (!usuario) return <PantallaCarga />;

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6 py-10">
      <div className="mb-6 grid size-14 place-items-center rounded-2xl bg-cereza-100 text-cereza-700">
        <KeyRound className="size-7" />
      </div>
      <h1 className="text-[28px] font-semibold">Crea tu contraseña</h1>
      <p className="mt-1 mb-8 text-chocolate-500">
        Hola, {usuario.nombre.split(" ")[0]}. Ingresaste con una credencial temporal; elige una contraseña que
        solo tú conozcas.
      </p>

      <FormularioPassword
        textoBoton="Guardar y continuar"
        alTerminar={async () => {
          await recargar();
          router.replace("/");
        }}
      />

      <button
        type="button"
        onClick={salir}
        className="mt-6 text-sm font-semibold text-chocolate-500 underline-offset-4 hover:underline"
      >
        Salir
      </button>
    </div>
  );
}
