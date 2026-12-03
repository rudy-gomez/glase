"use client";

import { X } from "lucide-react";
import { AnimatePresence, motion, useDragControls } from "motion/react";
import { type ReactNode, useEffect, useRef } from "react";
import { useEsMovil } from "../hooks/useEsMovil";
import { Portal } from "./Portal";

interface PropsPanel {
  abierto: boolean;
  alCerrar: () => void;
  titulo: string;
  subtitulo?: ReactNode;
  children: ReactNode;
  /** Botones fijos al pie (guardar, cancelar). */
  pie?: ReactNode;
  /** Escritorio: ancho del cajón lateral. */
  ancho?: "md" | "lg";
}

/**
 * Formulario o detalle sobre la pantalla actual.
 * En el celular es una hoja que sube desde abajo y se cierra deslizándola;
 * en escritorio es un cajón lateral a la derecha.
 */
export function Panel({ abierto, alCerrar, titulo, subtitulo, children, pie, ancho = "md" }: PropsPanel) {
  const esMovil = useEsMovil();
  // Se arrastra solo desde la cabecera, para no pelear con el desplazamiento del contenido.
  const arrastre = useDragControls();
  const contenedor = useRef<HTMLElement>(null);
  // La función de cierre puede cambiar en cada render (al escribir en un campo);
  // se guarda aparte para que el efecto de abajo corra solo al abrir y cerrar,
  // y no le robe el foco al campo en el que se está escribiendo.
  const cerrar = useRef(alCerrar);
  cerrar.current = alCerrar;

  // Mientras está abierto: el fondo no se desplaza, Escape cierra y el foco entra al panel.
  useEffect(() => {
    if (!abierto) return;

    const anterior = document.body.style.overflow;
    const enfocadoAntes = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => contenedor.current?.focus());

    const conEscape = (e: KeyboardEvent) => e.key === "Escape" && cerrar.current();
    window.addEventListener("keydown", conEscape);

    return () => {
      document.body.style.overflow = anterior;
      window.removeEventListener("keydown", conEscape);
      enfocadoAntes?.focus?.();
    };
  }, [abierto]);

  // Entra con un resorte suave y sale más rápido, acelerando: así se siente liviano.
  const movimiento = esMovil
    ? {
        initial: { y: "100%" },
        animate: { y: 0, transition: { type: "spring" as const, duration: 0.5, bounce: 0.12 } },
        exit: { y: "100%", transition: { duration: 0.26, ease: [0.4, 0, 1, 1] as const } },
      }
    : {
        initial: { x: "calc(100% + 32px)", opacity: 0.6 },
        animate: {
          x: 0,
          opacity: 1,
          transition: { type: "spring" as const, duration: 0.55, bounce: 0.14 },
        },
        exit: {
          x: "calc(100% + 32px)",
          opacity: 0.6,
          transition: { duration: 0.28, ease: [0.4, 0, 1, 1] as const },
        },
      };

  return (
    <Portal>
      <AnimatePresence>
        {abierto && (
          <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={titulo}>
            <motion.div
              className="absolute inset-0 bg-chocolate-950/30 backdrop-blur-[3px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={alCerrar}
            />

            <motion.section
              ref={contenedor}
              tabIndex={-1}
              {...movimiento}
              drag={esMovil ? "y" : false}
              dragListener={false}
              dragControls={arrastre}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.6 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 120 || info.velocity.y > 600) alCerrar();
              }}
              className={`flex flex-col bg-superficie outline-none ${
                esMovil
                  ? "absolute inset-x-0 bottom-0 max-h-[92dvh] rounded-t-[24px] shadow-[0_-16px_40px_-16px_rgb(28_13_8/0.4)]"
                  : `absolute inset-y-3 right-3 overflow-hidden rounded-[28px] shadow-[-30px_0_80px_-24px_rgb(60_30_10/0.45),0_0_0_1px_rgb(255_255_255/0.7)] ${ancho === "lg" ? "w-[600px]" : "w-[480px]"}`
              }`}
            >
              <header
                onPointerDown={(e) => esMovil && arrastre.start(e)}
                className="relative flex touch-none flex-col overflow-hidden border-b border-chocolate-100 bg-[radial-gradient(120%_140%_at_100%_0%,rgb(249_230_216/0.85)_0,transparent_55%)] px-5 pt-2.5 pb-4 lg:touch-auto lg:px-7 lg:pt-6"
              >
                {esMovil && (
                  <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-chocolate-200" aria-hidden />
                )}
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[22px] leading-tight font-semibold">{titulo}</h2>
                    {subtitulo && <div className="mt-1 text-sm text-chocolate-500">{subtitulo}</div>}
                  </div>
                  <button
                    type="button"
                    onClick={alCerrar}
                    aria-label="Cerrar"
                    className="presionable -mr-1.5 grid size-10 place-items-center rounded-full text-chocolate-500 hover:bg-chocolate-100"
                  >
                    <X className="size-5" />
                  </button>
                </div>
              </header>

              <motion.div
                className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 lg:px-7"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0, transition: { delay: 0.12, duration: 0.3 } }}
              >
                {children}
              </motion.div>

              {pie && (
                <footer className="zona-segura-abajo border-t border-chocolate-100 bg-harina/60 px-5 pt-3 pb-3 lg:px-7 lg:py-5">
                  <div className="flex gap-3">{pie}</div>
                </footer>
              )}
            </motion.section>
          </div>
        )}
      </AnimatePresence>
    </Portal>
  );
}
