import type { Metadata } from "next";
import { Suspense } from "react";
import { PantallaInventario } from "@/modules/inventario/PantallaInventario";

export const metadata: Metadata = { title: "Inventario" };

export default function Pagina() {
  // useSearchParams necesita Suspense en una exportación estática.
  return (
    <Suspense>
      <PantallaInventario />
    </Suspense>
  );
}
