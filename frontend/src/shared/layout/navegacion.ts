import {
  BarChart3,
  Building2,
  CakeSlice,
  ConciergeBell,
  House,
  Layers,
  LayoutDashboard,
  Landmark,
  type LucideIcon,
  Package,
  QrCode,
  Receipt,
  ReceiptText,
  ShoppingBasket,
  Store,
  UserRound,
  UsersRound,
} from "lucide-react";
import type { Permiso, Rol } from "@/modules/acceso/api";

export interface EnlaceNavegacion {
  ruta: string;
  texto: string;
  icono: LucideIcon;
  roles: Rol[];
  permiso?: Permiso;
  /** Módulo contratado aparte: el enlace solo aparece si el negocio lo tiene. */
  modulo?: "tienda";
}

/**
 * Secciones por rol.
 * - Superadministrador: administra el servicio (negocios, pagos y planes), nunca la operación de un negocio.
 * - Administrador: todo su negocio, incluido el equipo y las sucursales.
 * - Empleado: la operación de su sucursal según sus permisos.
 */
export const ENLACES: EnlaceNavegacion[] = [
  { ruta: "/panel/", texto: "Panel", icono: LayoutDashboard, roles: ["SUPERADMIN"] },
  { ruta: "/negocios/", texto: "Negocios", icono: Building2, roles: ["SUPERADMIN"] },
  { ruta: "/pagos/", texto: "Pagos", icono: Receipt, roles: ["SUPERADMIN"] },
  { ruta: "/planes/", texto: "Planes", icono: Layers, roles: ["SUPERADMIN"] },

  { ruta: "/inicio/", texto: "Inicio", icono: House, roles: ["ADMIN", "EMPLEADO"] },
  {
    ruta: "/vender/",
    texto: "Vender",
    icono: ShoppingBasket,
    roles: ["ADMIN", "EMPLEADO"],
    permiso: "ventas.registrar",
  },
  {
    ruta: "/pedidos/",
    texto: "Pedidos",
    icono: ConciergeBell,
    roles: ["ADMIN", "EMPLEADO"],
    permiso: "ventas.registrar",
    modulo: "tienda",
  },
  {
    ruta: "/inventario/",
    texto: "Inventario",
    icono: Package,
    roles: ["ADMIN", "EMPLEADO"],
    permiso: "inventario.consultar",
  },
  { ruta: "/catalogo/", texto: "Catálogo", icono: CakeSlice, roles: ["ADMIN", "EMPLEADO"] },
  { ruta: "/caja/", texto: "Caja", icono: Landmark, roles: ["ADMIN", "EMPLEADO"], permiso: "caja.operar" },
  {
    ruta: "/ventas/",
    texto: "Ventas",
    icono: ReceiptText,
    roles: ["ADMIN", "EMPLEADO"],
    permiso: "ventas.registrar",
  },
  { ruta: "/reportes/", texto: "Reportes", icono: BarChart3, roles: ["ADMIN"] },
  { ruta: "/personal/", texto: "Equipo", icono: UsersRound, roles: ["ADMIN"] },
  { ruta: "/sucursales/", texto: "Sucursales", icono: Store, roles: ["ADMIN"] },
  { ruta: "/mi-tienda/", texto: "Mi tienda", icono: QrCode, roles: ["ADMIN"], modulo: "tienda" },
];

export const ENLACE_CUENTA: EnlaceNavegacion = {
  ruta: "/cuenta/",
  texto: "Mi cuenta",
  icono: UserRound,
  roles: ["SUPERADMIN", "ADMIN", "EMPLEADO"],
};

export function enlacesPara(
  rol: Rol,
  puede: (permiso: Permiso) => boolean,
  modulos: { tienda: boolean } = { tienda: false },
): EnlaceNavegacion[] {
  return ENLACES.filter(
    (enlace) =>
      enlace.roles.includes(rol) &&
      (!enlace.permiso || puede(enlace.permiso)) &&
      (!enlace.modulo || modulos[enlace.modulo]),
  );
}

/** Pantalla con la que empieza cada rol. */
export const inicioPara = (rol: Rol) => (rol === "SUPERADMIN" ? "/panel/" : "/inicio/");
