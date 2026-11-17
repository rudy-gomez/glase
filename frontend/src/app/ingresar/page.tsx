import type { Metadata } from "next";
import { PantallaIngreso } from "@/modules/acceso/PantallaIngreso";

export const metadata: Metadata = { title: "Ingresar" };

export default function Pagina() {
  return <PantallaIngreso />;
}
