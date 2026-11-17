"use client";

import { ChevronRight, Ellipsis, LogOut, Plus } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useState } from "react";
import { useSesion } from "../sesion/SesionProvider";
import { Avatar } from "../ui/Elementos";
import { Isotipo, Logo } from "../ui/Logo";
import { Panel } from "../ui/Panel";
import { useAccionRapida } from "./accionRapida";
import { ENLACE_CUENTA, type EnlaceNavegacion, enlacesPara } from "./navegacion";
import { SelectorUbicacion } from "./SelectorUbicacion";

const ROL_TEXTO = { SUPERADMIN: "Superadministrador", ADMIN: "Administrador", EMPLEADO: "Empleado" } as const;

/**
 * Armazón de la aplicación.
 * Escritorio (≥ 1024 px): barra lateral clara con todas las secciones.
 * Celular: cabecera con la tienda actual y una barra de navegación flotante,
 * con el registro de stock al centro, como una app nativa.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const { usuario, puede, salir } = useSesion();
  const accion = useAccionRapida();
  const [masAbierto, setMasAbierto] = useState(false);

  if (!usuario) return null;

  const enlaces = enlacesPara(usuario.rol, puede);
  const activo = (destino: string) => ruta.startsWith(destino);

  // Barra del celular: hasta cuatro destinos; lo demás va en "Más".
  const enBarra = enlaces.slice(0, accion ? 3 : 4);
  const restantes = [...enlaces.slice(enBarra.length), ENLACE_CUENTA];
  const izquierda = accion ? enBarra.slice(0, 2) : enBarra;
  const derecha = accion ? enBarra.slice(2) : [];

  return (
    <div className="app-marco min-h-dvh lg:pl-[264px]">
      {/* ─────────────── Barra lateral (escritorio) ─────────────── */}
      <aside className="app-lateral fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col px-4 pt-6 pb-4 lg:flex">
        <Link href="/" className="px-2" aria-label="Sweetly, ir al inicio">
          <Logo />
        </Link>

        {usuario.negocio && (
          <div className="mt-8">
            <p className="mb-2 truncate px-2 text-xs font-medium text-chocolate-500">
              {usuario.negocio.nombre}
            </p>
            <SelectorUbicacion variante="barra" />
          </div>
        )}

        <nav className="mt-6 flex flex-col gap-0.5" aria-label="Secciones">
          {enlaces.map((enlace) => (
            <EnlaceLateral key={enlace.ruta} enlace={enlace} activo={activo(enlace.ruta)} />
          ))}
        </nav>

        <svg
          className="pointer-events-none mt-auto hidden h-28 w-full text-cereza-200/70 xl:block"
          viewBox="0 0 230 110"
          fill="none"
          aria-hidden
        >
          <path
            d="M-8 104c33-31 50-27 75-8 28 19 39 3 62-9 31-16 49 11 109-7"
            stroke="currentColor"
            strokeWidth="24"
            strokeLinecap="round"
            opacity=".36"
          />
          <path
            d="m161 20-34 66m31-64c-30 1-39 19-31 64m35-66c12 18 6 45-35 66m39-64c25 27 8 54-39 64m-14 4 14-4"
            stroke="#df8b75"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M62 48c5-7 11-7 16 0-5 8-11 8-16 0Zm13-11c4-5 9-5 13 0-4 6-9 6-13 0Z"
            fill="#f7b8c5"
            opacity=".8"
          />
        </svg>

        <div className="mt-auto flex items-center gap-1 rounded-[14px] bg-white/80 p-1.5 ring-1 ring-chocolate-100 ring-inset xl:mt-3">
          <Link
            href={ENLACE_CUENTA.ruta}
            className={`flex min-w-0 flex-1 items-center gap-3 rounded-[10px] p-1.5 transition-colors hover:bg-cereza-50 ${activo(ENLACE_CUENTA.ruta) ? "bg-cereza-50" : ""}`}
          >
            <Avatar nombre={usuario.nombre} tamano="sm" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{usuario.nombre}</span>
              <span className="block truncate text-xs text-chocolate-500">{ROL_TEXTO[usuario.rol]}</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={salir}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            className="presionable grid size-9 shrink-0 place-items-center rounded-[10px] text-chocolate-500 hover:bg-cereza-50 hover:text-cereza-700"
          >
            <LogOut className="size-[18px]" />
          </button>
        </div>
      </aside>

      {/* ─────────────── Cabecera (celular) ─────────────── */}
      <header className="zona-segura-arriba sticky top-0 z-30 border-b border-chocolate-100 bg-white/90 backdrop-blur-lg lg:hidden">
        <div className="flex h-14 items-center gap-3 px-4">
          <Link href="/" aria-label="Ir al inicio">
            <Isotipo className="size-8" />
          </Link>
          <div className="min-w-0 flex-1">
            {usuario.negocio ? (
              <SelectorUbicacion variante="compacto" />
            ) : (
              <span className="font-display text-lg font-bold">Sweetly</span>
            )}
          </div>
          <Link href={ENLACE_CUENTA.ruta} aria-label="Mi cuenta">
            <Avatar nombre={usuario.nombre} tamano="sm" />
          </Link>
        </div>
      </header>

      {/* ─────────────── Contenido ─────────────── */}
      <motion.main
        key={ruta}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.16 }}
        className="mx-auto w-full max-w-[1320px] px-4 pt-5 pb-36 sm:px-6 lg:px-10 lg:pt-9 lg:pb-16"
      >
        {children}
      </motion.main>

      {/* ─────────────── Navegación flotante (celular) ─────────────── */}
      <nav
        className="zona-segura-abajo fixed inset-x-0 bottom-0 z-40 px-3 pb-3 lg:hidden"
        aria-label="Secciones"
      >
        <div className="mx-auto flex h-[68px] max-w-md items-center justify-around rounded-[24px] bg-chocolate-900 px-1.5 shadow-[var(--shadow-flotante)]">
          {izquierda.map((enlace) => (
            <EnlaceBarra key={enlace.ruta} enlace={enlace} activo={activo(enlace.ruta)} />
          ))}

          {accion && (
            <button
              type="button"
              onClick={() => accion.abrir()}
              aria-label="Registrar stock"
              className="presionable -mt-7 grid size-[58px] shrink-0 place-items-center rounded-full bg-cereza-600 text-white shadow-[var(--shadow-cereza)] ring-[5px] ring-harina"
            >
              <Plus className="size-7" strokeWidth={2.4} />
            </button>
          )}

          {derecha.map((enlace) => (
            <EnlaceBarra key={enlace.ruta} enlace={enlace} activo={activo(enlace.ruta)} />
          ))}

          <button
            type="button"
            onClick={() => setMasAbierto(true)}
            className={`flex h-full flex-1 flex-col items-center justify-center gap-1 ${restantes.some((e) => activo(e.ruta)) ? "text-crema" : "text-crema/55"}`}
          >
            <Ellipsis className="size-[22px]" />
            <span className="text-[11px] font-semibold">Más</span>
          </button>
        </div>
      </nav>

      <Panel abierto={masAbierto} alCerrar={() => setMasAbierto(false)} titulo="Más opciones">
        <ul className="flex flex-col gap-1">
          {restantes.map(({ ruta: destino, texto, icono: Icono }) => (
            <li key={destino}>
              <Link
                href={destino}
                onClick={() => setMasAbierto(false)}
                className="presionable flex items-center gap-3 rounded-2xl p-3 hover:bg-harina"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-chocolate-100 text-chocolate-800">
                  <Icono className="size-5" />
                </span>
                <span className="flex-1 font-semibold">{texto}</span>
                <ChevronRight className="size-5 text-chocolate-400" />
              </Link>
            </li>
          ))}
          <li className="mt-2 border-t border-chocolate-100 pt-2">
            <button
              type="button"
              onClick={salir}
              className="presionable flex w-full items-center gap-3 rounded-2xl p-3 text-left text-cereza-700 hover:bg-cereza-50"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-cereza-50">
                <LogOut className="size-5" />
              </span>
              <span className="font-semibold">Cerrar sesión</span>
            </button>
          </li>
        </ul>
      </Panel>
    </div>
  );
}

function EnlaceLateral({ enlace, activo }: { enlace: EnlaceNavegacion; activo: boolean }) {
  const Icono = enlace.icono;

  return (
    <Link
      href={enlace.ruta}
      aria-current={activo ? "page" : undefined}
      className={`relative flex h-11 items-center gap-3 rounded-[var(--radius-control)] px-3 text-[15px] font-medium transition-colors ${activo ? "text-cereza-700" : "text-chocolate-700 hover:bg-cereza-50 hover:text-chocolate-900"}`}
    >
      {activo && (
        <motion.span
          layoutId="lateral-activo"
          className="absolute inset-0 rounded-[var(--radius-control)] bg-cereza-100/75 shadow-[0_5px_14px_-8px_rgb(193_17_65/0.42)]"
          transition={{ type: "spring", duration: 0.35, bounce: 0.12 }}
        />
      )}
      <Icono className={`relative size-5 ${activo ? "text-cereza-600" : ""}`} />
      <span className="relative">{enlace.texto}</span>
    </Link>
  );
}

function EnlaceBarra({ enlace, activo }: { enlace: EnlaceNavegacion; activo: boolean }) {
  const Icono = enlace.icono;

  return (
    <Link
      href={enlace.ruta}
      aria-current={activo ? "page" : undefined}
      className={`relative flex h-full flex-1 flex-col items-center justify-center gap-1 transition-colors ${activo ? "text-crema" : "text-crema/55"}`}
    >
      <Icono className="size-[22px]" strokeWidth={activo ? 2.3 : 1.9} />
      <span className="text-[11px] font-semibold">{enlace.texto}</span>
      {activo && (
        <motion.span
          layoutId="barra-activa"
          className="absolute bottom-2 size-1 rounded-full bg-cereza-500"
          transition={{ type: "spring", duration: 0.35, bounce: 0.2 }}
        />
      )}
    </Link>
  );
}
