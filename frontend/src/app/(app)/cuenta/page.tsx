import type { Metadata } from "next";
import { PantallaCuenta } from "@/modules/acceso/PantallaCuenta";

export const metadata: Metadata = { title: "Mi cuenta" };

export default function Pagina() {
  return <PantallaCuenta />;
}
