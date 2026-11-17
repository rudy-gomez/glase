import { Isotipo } from "./Logo";

/** Mientras se verifica la sesión. */
export function PantallaCarga() {
  return (
    <div className="grid min-h-dvh place-items-center bg-harina" aria-busy="true" aria-label="Cargando">
      <Isotipo className="size-12 animate-pulse" />
    </div>
  );
}
