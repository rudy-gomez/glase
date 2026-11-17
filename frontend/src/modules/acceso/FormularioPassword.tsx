"use client";

import { Check } from "lucide-react";
import { type FormEvent, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { Boton } from "@/shared/ui/Boton";
import { Campo } from "@/shared/ui/Campos";
import { accesoApi } from "./api";

const REGLAS = [
  { texto: "8 caracteres o más", cumple: (p: string) => p.length >= 8 },
  { texto: "Al menos una letra", cumple: (p: string) => /[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(p) },
  { texto: "Al menos un número", cumple: (p: string) => /\d/.test(p) },
];

/** Cambio de contraseña con las reglas visibles mientras se escribe (R1). */
export function FormularioPassword({
  alTerminar,
  textoBoton = "Guardar contraseña",
}: {
  alTerminar: () => void;
  textoBoton?: string;
}) {
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [repetida, setRepetida] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const cumpleTodo = REGLAS.every((regla) => regla.cumple(nueva));
  const coincide = nueva === repetida;

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setEnviando(true);

    try {
      await accesoApi.cambiarPassword(actual, nueva);
      alTerminar();
    } catch (err) {
      setError(err instanceof ErrorApi ? err.message : "No se pudo cambiar la contraseña.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={guardar} className="flex flex-col gap-4">
      <Campo
        etiqueta="Contraseña actual"
        type="password"
        autoComplete="current-password"
        value={actual}
        onChange={(e) => setActual(e.target.value)}
      />
      <Campo
        etiqueta="Nueva contraseña"
        type="password"
        autoComplete="new-password"
        value={nueva}
        onChange={(e) => setNueva(e.target.value)}
      />

      <ul className="grid gap-1.5 rounded-xl bg-harina-200 p-3">
        {REGLAS.map((regla) => {
          const ok = regla.cumple(nueva);
          return (
            <li
              key={regla.texto}
              className={`flex items-center gap-2 text-sm font-semibold ${ok ? "text-pistacho-700" : "text-chocolate-500"}`}
            >
              <span
                className={`grid size-5 place-items-center rounded-full transition ${ok ? "bg-pistacho-500 text-white" : "bg-chocolate-200"}`}
              >
                {ok && <Check className="size-3.5" strokeWidth={3} />}
              </span>
              {regla.texto}
            </li>
          );
        })}
      </ul>

      <Campo
        etiqueta="Repite la nueva contraseña"
        type="password"
        autoComplete="new-password"
        value={repetida}
        onChange={(e) => setRepetida(e.target.value)}
        error={repetida && !coincide ? "Las contraseñas no coinciden." : undefined}
      />

      {error && (
        <p className="rounded-xl bg-cereza-50 px-4 py-3 text-sm font-semibold text-cereza-700">{error}</p>
      )}

      <Boton
        type="submit"
        tamano="lg"
        ancho
        cargando={enviando}
        disabled={!actual || !cumpleTodo || !coincide}
      >
        {textoBoton}
      </Boton>
    </form>
  );
}
