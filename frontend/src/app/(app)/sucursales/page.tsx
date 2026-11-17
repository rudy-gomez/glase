import type { Metadata } from "next";
import { PantallaSucursales } from "@/modules/plataforma/PantallaSucursales";

export const metadata: Metadata = { title: "Sucursales" };

export default function Pagina() {
  return <PantallaSucursales />;
}
