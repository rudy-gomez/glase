import type { Metadata } from "next";
import { PantallaInicio } from "@/modules/inventario/PantallaInicio";

export const metadata: Metadata = { title: "Inicio" };

export default function Pagina() {
  return <PantallaInicio />;
}
