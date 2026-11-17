import type { Metadata } from "next";
import { Suspense } from "react";
import { PantallaNegocios } from "@/modules/plataforma/PantallaNegocios";

export const metadata: Metadata = { title: "Negocios" };

export default function Pagina() {
  // useSearchParams necesita Suspense en una exportación estática.
  return (
    <Suspense>
      <PantallaNegocios />
    </Suspense>
  );
}
