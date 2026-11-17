import type { Metadata } from "next";
import { PantallaCatalogo } from "@/modules/catalogo/PantallaCatalogo";

export const metadata: Metadata = { title: "Catálogo" };

export default function Pagina() {
  return <PantallaCatalogo />;
}
