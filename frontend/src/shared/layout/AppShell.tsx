"use client";

import { ChevronRight, Ellipsis, LogOut, Plus } from "lucide-react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type MouseEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useModuloTienda } from "@/modules/tienda/useModuloTienda";
import { useSesion } from "../sesion/SesionProvider";
import { Avatar, Esqueleto } from "../ui/Elementos";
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
  const tienda = useModuloTienda();
  const [masAbierto, setMasAbierto] = useState(false);
  // Al hacer clic, el menú marca el destino de inmediato, aunque la página aún esté cargando.
  const [pendiente, setPendiente] = useState<string | null>(null);

  useEffect(() => setPendiente(null), [ruta]);

  // Cualquier enlace a otro módulo (menú, logo, accesos rápidos, cuenta…) entra de inmediato.
  const rutasModulos = useRef<string[]>([]);
  useEffect(() => {
    const alHacerClic = (e: globalThis.MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const enlace = (e.target as Element | null)?.closest?.("a");
      if (!enlace || enlace.target === "_blank" || enlace.hasAttribute("download")) return;
      const url = new URL(enlace.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const destino = rutasModulos.current.find((r) => url.pathname.startsWith(r));
      if (destino && !window.location.pathname.startsWith(destino)) setPendiente(destino);
    };
    document.addEventListener("click", alHacerClic, true);
    return () => document.removeEventListener("click", alHacerClic, true);
  }, []);

  if (!usuario) return null;

  const enlaces = enlacesPara(usuario.rol, puede, { tienda: tienda === true });
  rutasModulos.current = [...enlaces, ENLACE_CUENTA].map((e) => e.ruta);
  const actual = pendiente ?? ruta;
  const activo = (destino: string) => actual.startsWith(destino);
  const cargando = pendiente !== null && !ruta.startsWith(pendiente);
  const ir = (destino: string) => (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    if (!ruta.startsWith(destino)) setPendiente(destino);
  };

  // Barra del celular: hasta cuatro destinos; lo demás va en "Más".
  const enBarra = enlaces.slice(0, accion ? 3 : 4);
  const restantes = [...enlaces.slice(enBarra.length), ENLACE_CUENTA];
  const izquierda = accion ? enBarra.slice(0, 2) : enBarra;
  const derecha = accion ? enBarra.slice(2) : [];

  return (
    <div className="app-marco min-h-dvh lg:pl-[264px]">
      {/* ─────────────── Barra lateral (escritorio) ─────────────── */}
      <aside className="app-lateral fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col px-4 pt-6 pb-4 lg:flex">
        <Link href="/" className="px-2" aria-label="Glasé, ir al inicio">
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

        <NavegacionLateral enlaces={enlaces} activo={activo} ir={ir} cargando={cargando} />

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
            fill="#f3cfb5"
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
              <span className="font-display text-lg font-bold">Glasé</span>
            )}
          </div>
          <Link href={ENLACE_CUENTA.ruta} aria-label="Mi cuenta">
            <Avatar nombre={usuario.nombre} tamano="sm" />
          </Link>
        </div>
      </header>

      {/* Barra de carga mientras llega el módulo elegido. */}
      <AnimatePresence>
        {cargando && (
          <motion.div
            key="cargando"
            className="fixed top-0 right-0 left-0 z-50 h-[3px] overflow-hidden lg:left-[264px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.3 } }}
          >
            <motion.div
              className="h-full w-2/5 rounded-full bg-gradient-to-r from-cereza-200 via-cereza-500 to-caramelo-500"
              initial={{ x: "-100%" }}
              animate={{ x: "250%" }}
              transition={{ duration: 1.1, repeat: Infinity, ease: [0.45, 0, 0.55, 1] }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ─────────────── Contenido ─────────────── */}
      {/* Al elegir otro módulo se entra a él de inmediato: su cabecera y un esqueleto
          se muestran mientras su contenido termina de cargar. */}
      <motion.main
        key={cargando ? `cargando:${pendiente}` : ruta}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.16 }}
        className="mx-auto w-full max-w-[1320px] px-4 pt-5 pb-36 sm:px-6 lg:px-10 lg:pt-9 lg:pb-16"
      >
        {cargando ? (
          <ModuloCargando enlace={[...enlaces, ENLACE_CUENTA].find((e) => pendiente!.startsWith(e.ruta))} />
        ) : (
          children
        )}
      </motion.main>

      {/* ─────────────── Navegación flotante (celular) ─────────────── */}
      <nav
        className="zona-segura-abajo fixed inset-x-0 bottom-0 z-40 px-3 pb-3 lg:hidden"
        aria-label="Secciones"
      >
        <div className="mx-auto flex h-[68px] max-w-md items-center justify-around rounded-[24px] bg-white/95 px-1.5 shadow-[0_18px_40px_-16px_rgb(120_70_40/0.35)] ring-1 ring-chocolate-100 backdrop-blur-lg">
          {izquierda.map((enlace) => (
            <EnlaceBarra
              key={enlace.ruta}
              enlace={enlace}
              activo={activo(enlace.ruta)}
              alIr={ir(enlace.ruta)}
            />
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
            <EnlaceBarra
              key={enlace.ruta}
              enlace={enlace}
              activo={activo(enlace.ruta)}
              alIr={ir(enlace.ruta)}
            />
          ))}

          <button
            type="button"
            onClick={() => setMasAbierto(true)}
            className={`flex h-full flex-1 flex-col items-center justify-center gap-1 ${restantes.some((e) => activo(e.ruta)) ? "text-cereza-700" : "text-chocolate-500"}`}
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
                onClick={(e) => {
                  ir(destino)(e);
                  setMasAbierto(false);
                }}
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

/**
 * Menú lateral con un resaltado que "se come" el camino: al cambiar de módulo,
 * el borde que va adelante se estira rápido hacia el destino y el de atrás lo
 * alcanza con un resorte más lento, como una gotita que avanza.
 */
function NavegacionLateral({
  enlaces,
  activo,
  ir,
  cargando,
}: {
  enlaces: EnlaceNavegacion[];
  activo: (ruta: string) => boolean;
  ir: (ruta: string) => (e: MouseEvent) => void;
  cargando: boolean;
}) {
  const reducir = useReducedMotion();
  const refs = useRef(new Map<string, HTMLAnchorElement>());
  const arriba = useMotionValue(0);
  const abajo = useMotionValue(0);
  const alto = useTransform(() => Math.max(0, abajo.get() - arriba.get()));
  const [visible, setVisible] = useState(false);
  const previo = useRef<number | null>(null);
  const elegido = enlaces.find((e) => activo(e.ruta))?.ruta;

  useLayoutEffect(() => {
    const nodo = elegido ? refs.current.get(elegido) : undefined;
    if (!nodo) {
      setVisible(false);
      previo.current = null;
      return;
    }
    const destinoArriba = nodo.offsetTop;
    const destinoAbajo = nodo.offsetTop + nodo.offsetHeight;
    setVisible(true);

    if (previo.current === null || reducir) {
      arriba.set(destinoArriba);
      abajo.set(destinoAbajo);
      previo.current = destinoArriba;
      return;
    }

    const bajando = destinoArriba > previo.current;
    previo.current = destinoArriba;
    const rapido = { type: "spring" as const, stiffness: 520, damping: 34, mass: 0.7 };
    const lento = { type: "spring" as const, stiffness: 170, damping: 22, mass: 0.9, delay: 0.06 };
    const a = animate(arriba, destinoArriba, bajando ? lento : rapido);
    const b = animate(abajo, destinoAbajo, bajando ? rapido : lento);
    return () => {
      a.stop();
      b.stop();
    };
  }, [elegido, arriba, abajo, reducir]);

  return (
    <nav className="relative mt-6 flex flex-col gap-0.5" aria-label="Secciones">
      {visible && (
        <motion.span
          aria-hidden
          className="absolute inset-x-0 rounded-[var(--radius-control)] bg-cereza-100/80 shadow-[0_6px_16px_-8px_rgb(193_17_65/0.45)]"
          style={{ top: arriba, height: alto }}
        >
          {cargando && (
            <span className="absolute inset-0 overflow-hidden rounded-[inherit]">
              <span className="brillo-carga absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/70 to-transparent" />
            </span>
          )}
        </motion.span>
      )}
      {enlaces.map((enlace) => {
        const Icono = enlace.icono;
        const esActivo = activo(enlace.ruta);
        return (
          <Link
            key={enlace.ruta}
            ref={(nodo) => {
              if (nodo) refs.current.set(enlace.ruta, nodo);
              else refs.current.delete(enlace.ruta);
            }}
            href={enlace.ruta}
            onClick={ir(enlace.ruta)}
            aria-current={esActivo ? "page" : undefined}
            className={`relative flex h-11 items-center gap-3 rounded-[var(--radius-control)] px-3 text-[15px] font-medium transition-colors duration-200 ${esActivo ? "text-cereza-700" : "text-chocolate-700 hover:bg-cereza-50/70 hover:text-chocolate-900"}`}
          >
            <motion.span
              className="relative grid"
              animate={
                esActivo && !reducir ? { scale: [1, 1.18, 1], rotate: [0, -8, 0] } : { scale: 1, rotate: 0 }
              }
              transition={{ duration: 0.45, ease: "easeOut" }}
            >
              <Icono className={`size-5 transition-colors ${esActivo ? "text-cereza-600" : ""}`} />
            </motion.span>
            <span className="relative">{enlace.texto}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function EnlaceBarra({
  enlace,
  activo,
  alIr,
}: {
  enlace: EnlaceNavegacion;
  activo: boolean;
  alIr: (e: MouseEvent) => void;
}) {
  const Icono = enlace.icono;

  return (
    <Link
      href={enlace.ruta}
      onClick={alIr}
      aria-current={activo ? "page" : undefined}
      className={`relative flex h-full flex-1 flex-col items-center justify-center gap-1 transition-colors ${activo ? "text-cereza-700" : "text-chocolate-500"}`}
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

/** Lo que se ve del módulo elegido mientras su página termina de cargar. */
function ModuloCargando({ enlace }: { enlace: EnlaceNavegacion | undefined }) {
  const Icono = enlace?.icono;
  return (
    <div aria-busy="true" aria-label={`Cargando ${enlace?.texto ?? "módulo"}`}>
      <section className="inicio-cabecera -mx-4 -mt-5 mb-5 sm:-mx-6 lg:-mx-10 lg:-mt-9">
        <div className="mx-auto max-w-[1320px] px-4 pt-6 pb-7 sm:px-6 lg:px-10 lg:pt-9 lg:pb-10">
          <div className="flex items-center gap-3">
            {Icono && <Icono className="size-7 text-cereza-500 lg:size-8" strokeWidth={1.8} />}
            <h1 className="font-display text-[32px] leading-tight font-semibold tracking-[-0.04em] lg:text-[44px]">
              {enlace?.texto ?? "Cargando"}
            </h1>
          </div>
          <Esqueleto className="mt-3 h-4 w-72 max-w-full rounded-full" />
        </div>
      </section>
      <Esqueleto className="mb-4 h-14 rounded-2xl" />
      <div className="grid gap-4 lg:grid-cols-3">
        <Esqueleto className="h-32 rounded-[var(--radius-panel)]" />
        <Esqueleto className="h-32 rounded-[var(--radius-panel)]" />
        <Esqueleto className="h-32 rounded-[var(--radius-panel)]" />
      </div>
      <Esqueleto className="mt-4 h-72 rounded-[var(--radius-panel)]" />
    </div>
  );
}
