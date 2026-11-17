"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { Portal } from "../ui/Portal";

/**
 * Acción propia de una pantalla (agregar producto, programar turno…) en el celular.
 * Se ubica encima de la barra inferior, a la derecha, para el pulgar.
 */
export function BotonFlotante({
  icono,
  texto,
  alPulsar,
}: {
  icono: ReactNode;
  texto: string;
  alPulsar: () => void;
}) {
  return (
    <Portal>
      <motion.button
        type="button"
        onClick={alPulsar}
        initial={{ opacity: 0, y: 12, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1], delay: 0.1 }}
        className="presionable fixed right-4 bottom-[calc(104px+env(safe-area-inset-bottom))] z-30 flex h-12 items-center gap-2 rounded-full bg-chocolate-900 pr-5 pl-4 font-semibold text-crema shadow-[var(--shadow-flotante)] lg:hidden"
      >
        {icono}
        {texto}
      </motion.button>
    </Portal>
  );
}
