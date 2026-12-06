import type { Metadata } from "next";
import { PantallaPedidos } from "@/modules/tienda/PantallaPedidos";

export const metadata: Metadata = { title: "Pedidos" };

export default function Pagina() {
  return <PantallaPedidos />;
}
