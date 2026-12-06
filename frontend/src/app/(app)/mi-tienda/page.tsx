import type { Metadata } from "next";
import { PantallaMiTienda } from "@/modules/tienda/PantallaMiTienda";

export const metadata: Metadata = { title: "Mi tienda" };

export default function Pagina() {
  return <PantallaMiTienda />;
}
