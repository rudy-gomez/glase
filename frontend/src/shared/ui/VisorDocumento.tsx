"use client";

import { FileText, Minus, Plus, Printer, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Portal } from "./Portal";

const ZOOMS = [0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5];

interface PropsVisor {
  abierto: boolean;
  alCerrar: () => void;
  titulo: string;
  subtitulo?: string;
  icono?: ReactNode;
  /** "a4" para reportes; "ticket" para comprobantes angostos. */
  formato?: "a4" | "ticket";
  /** Contenido de la hoja: lo que se imprime o se guarda como PDF. */
  children: ReactNode;
}

/**
 * Visor de documentos: un cuadro con barra superior (título, zoom, imprimir y cerrar)
 * y la hoja sobre un fondo gris, como un lector de PDF. "Imprimir o guardar PDF"
 * abre el diálogo del navegador, donde se elige "Guardar como PDF".
 */
export function VisorDocumento({
  abierto,
  alCerrar,
  titulo,
  subtitulo,
  icono,
  formato = "a4",
  children,
}: PropsVisor) {
  const [zoom, setZoom] = useState(1);
  const cerrar = useRef(alCerrar);
  cerrar.current = alCerrar;

  useEffect(() => {
    if (!abierto) return;
    setZoom(window.innerWidth < 900 && formato === "a4" ? 0.5 : 1);
    // En captura: si el visor está sobre un panel, Escape cierra solo el visor.
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      cerrar.current();
    };
    window.addEventListener("keydown", alTeclear, true);
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", alTeclear, true);
      document.body.style.overflow = anterior;
    };
  }, [abierto, formato]);

  const indice = ZOOMS.indexOf(zoom);
  const cambiarZoom = (paso: number) =>
    setZoom(ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, (indice < 0 ? 4 : indice) + paso))]!);

  return (
    <Portal>
      <AnimatePresence>
        {abierto && (
          <motion.div
            key="visor"
            className="reporte-caja visor-capa fixed inset-0 z-[60] grid place-items-center p-2 sm:p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
          >
            <div
              className="no-imprimir absolute inset-0 bg-chocolate-950/55 backdrop-blur-[3px]"
              onClick={alCerrar}
            />

            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={titulo}
              className="visor-capa relative flex h-full max-h-[calc(100dvh-16px)] w-full max-w-[1180px] flex-col overflow-hidden rounded-[22px] bg-white shadow-[0_40px_90px_-30px_rgb(0_0_0/0.65)] sm:max-h-[calc(100dvh-48px)] sm:rounded-[28px]"
              initial={{ y: 24, scale: 0.97, opacity: 0 }}
              animate={{ y: 0, scale: 1, opacity: 1 }}
              exit={{ y: 14, scale: 0.98, opacity: 0, transition: { duration: 0.18 } }}
              transition={{ type: "spring", duration: 0.5, bounce: 0.14 }}
            >
              {/* Barra superior */}
              <header className="no-imprimir flex shrink-0 items-center gap-3 border-b border-chocolate-100 px-3 py-3 sm:gap-4 sm:px-6 sm:py-4">
                <span className="hidden size-12 shrink-0 place-items-center rounded-2xl bg-cereza-50 text-cereza-600 sm:grid [&>svg]:size-6">
                  {icono ?? <FileText />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-semibold sm:text-lg">{titulo}</p>
                  {subtitulo && <p className="truncate text-xs text-chocolate-500 sm:text-sm">{subtitulo}</p>}
                </div>

                <div className="hidden items-center rounded-2xl bg-harina p-1 md:flex">
                  <button
                    type="button"
                    onClick={() => cambiarZoom(-1)}
                    disabled={indice === 0}
                    aria-label="Alejar"
                    className="grid size-9 place-items-center rounded-xl text-chocolate-700 hover:bg-white disabled:opacity-35"
                  >
                    <Minus className="size-4" />
                  </button>
                  <span className="cifra w-14 text-center text-sm font-semibold">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => cambiarZoom(1)}
                    disabled={indice === ZOOMS.length - 1}
                    aria-label="Acercar"
                    className="grid size-9 place-items-center rounded-xl text-chocolate-700 hover:bg-white disabled:opacity-35"
                  >
                    <Plus className="size-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="presionable inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl bg-hoja-800 px-3 text-sm font-semibold text-crema shadow-[0_10px_24px_-12px_rgb(27_70_54/0.8)] hover:bg-hoja-700 sm:px-5 sm:text-[15px]"
                >
                  <Printer className="size-[18px]" />
                  <span className="hidden sm:inline">Imprimir o guardar PDF</span>
                  <span className="sm:hidden">PDF</span>
                </button>
                <button
                  type="button"
                  onClick={alCerrar}
                  aria-label="Cerrar"
                  className="grid size-11 shrink-0 place-items-center rounded-2xl bg-harina text-chocolate-700 hover:bg-chocolate-100"
                >
                  <X className="size-5" />
                </button>
              </header>

              {/* Mesa gris con la hoja */}
              <div className="visor-capa min-h-0 flex-1 overflow-auto bg-[#4a4542] px-3 py-5 sm:px-8 sm:py-8">
                <div className="visor-capa mx-auto w-fit" style={{ zoom }}>
                  <motion.article
                    className={`hoja-reporte ${formato === "ticket" ? "hoja-ticket w-[380px]" : "w-[820px]"} overflow-hidden rounded-[4px] bg-white text-chocolate-900 shadow-[0_24px_60px_-20px_rgb(0_0_0/0.7)]`}
                    initial={{ y: 18, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.08, duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
                  >
                    {children}
                  </motion.article>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Portal>
  );
}
