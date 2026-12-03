import {
  Ban,
  BookOpen,
  ClipboardCheck,
  Eye,
  HandCoins,
  PackagePlus,
  PackageX,
  ShoppingBag,
  Wallet,
} from "lucide-react";
import type { ReactNode } from "react";
import type { Permiso } from "./api";

/** Icono y color de cada permiso, para chips y tarjetas. */
export const VISUAL_PERMISO: Record<Permiso, { icono: ReactNode; tono: string }> = {
  "inventario.consultar": { icono: <Eye />, tono: "bg-arandano-100 text-arandano-600" },
  "ventas.registrar": { icono: <ShoppingBag />, tono: "bg-cereza-100 text-cereza-700" },
  "inventario.ingresar": { icono: <PackagePlus />, tono: "bg-pistacho-100 text-pistacho-700" },
  "caja.operar": { icono: <Wallet />, tono: "bg-caramelo-100 text-caramelo-700" },
  "inventario.merma": { icono: <PackageX />, tono: "bg-cereza-100 text-cereza-700" },
  "catalogo.gestionar": { icono: <BookOpen />, tono: "bg-hoja-100 text-hoja-800" },
  "inventario.ajustar": { icono: <ClipboardCheck />, tono: "bg-arandano-100 text-arandano-600" },
  "ventas.anular": { icono: <Ban />, tono: "bg-chocolate-100 text-chocolate-700" },
  "caja.retirar": { icono: <HandCoins />, tono: "bg-caramelo-100 text-caramelo-700" },
};

/** Pastilla del rol: administrador en azul, empleado en verde. */
export function PastillaRol({ rol }: { rol: "ADMIN" | "EMPLEADO" }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
        rol === "ADMIN" ? "bg-arandano-100 text-arandano-600" : "bg-pistacho-100 text-pistacho-700"
      }`}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {rol === "ADMIN" ? "Administrador" : "Empleado"}
    </span>
  );
}
