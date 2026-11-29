import type { Metadata } from "next";
import { PantallaCaja } from "@/modules/caja/PantallaCaja";

export const metadata: Metadata = { title: "Caja" };

export default function Pagina() {
  return <PantallaCaja />;
}
