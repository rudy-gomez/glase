import type { Metadata } from "next";
import { PantallaPanel } from "@/modules/plataforma/PantallaPanel";

export const metadata: Metadata = { title: "Panel" };

export default function Pagina() {
  return <PantallaPanel />;
}
