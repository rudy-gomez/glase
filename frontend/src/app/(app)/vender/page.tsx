import type { Metadata } from "next";
import { PantallaVender } from "@/modules/ventas/PantallaVender";

export const metadata: Metadata = { title: "Vender" };

export default function Pagina() {
  return <PantallaVender />;
}
