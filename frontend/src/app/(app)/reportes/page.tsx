import type { Metadata } from "next";
import { PantallaReportes } from "@/modules/reportes/PantallaReportes";

export const metadata: Metadata = { title: "Reportes" };

export default function Pagina() {
  return <PantallaReportes />;
}
