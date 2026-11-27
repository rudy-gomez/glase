import type { Metadata } from "next";
import { PantallaVentas } from "@/modules/ventas/PantallaVentas";

export const metadata: Metadata = { title: "Ventas" };

export default function Pagina() {
  return <PantallaVentas />;
}
