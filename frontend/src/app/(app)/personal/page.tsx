import type { Metadata } from "next";
import { PantallaPersonal } from "@/modules/acceso/PantallaPersonal";

export const metadata: Metadata = { title: "Equipo" };

export default function Pagina() {
  return <PantallaPersonal />;
}
