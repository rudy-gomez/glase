import type { Metadata } from "next";
import { PantallaPagos } from "@/modules/plataforma/PantallaPagos";

export const metadata: Metadata = { title: "Pagos" };

export default function Pagina() {
  return <PantallaPagos />;
}
