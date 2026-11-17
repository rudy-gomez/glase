import type { Metadata } from "next";
import { PantallaPlanes } from "@/modules/plataforma/PantallaPlanes";

export const metadata: Metadata = { title: "Planes" };

export default function Pagina() {
  return <PantallaPlanes />;
}
