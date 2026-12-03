"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

/** Banda superior con foto de cada módulo: icono, título, descripción y acciones. */
export function CabeceraModulo({
  icono,
  titulo,
  subtitulo,
  antetitulo,
  acciones,
  children,
}: {
  icono?: ReactNode;
  titulo: ReactNode;
  subtitulo?: ReactNode;
  antetitulo?: ReactNode;
  acciones?: ReactNode;
  /** Contenido extra dentro de la banda (por ejemplo, cifras). */
  children?: ReactNode;
}) {
  return (
    <section className="inicio-cabecera -mx-4 -mt-5 mb-5 sm:-mx-6 lg:-mx-10 lg:-mt-9">
      <motion.div
        className="mx-auto max-w-[1320px] px-4 pt-6 pb-7 sm:px-6 lg:px-10 lg:pt-9 lg:pb-10"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        {antetitulo && <p className="mb-1 text-sm text-chocolate-600">{antetitulo}</p>}
        <div className="flex items-center gap-3">
          {icono && <span className="text-cereza-500 [&>svg]:size-7 lg:[&>svg]:size-8">{icono}</span>}
          <h1 className="font-display text-[32px] leading-tight font-semibold tracking-[-0.04em] lg:text-[44px]">
            {titulo}
          </h1>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          {subtitulo && <p className="mt-1 max-w-[70ch] text-sm text-chocolate-600 lg:text-[15px]">{subtitulo}</p>}
          {acciones && <div className="hidden shrink-0 gap-2.5 lg:flex">{acciones}</div>}
        </div>
        {children}
      </motion.div>
    </section>
  );
}

/** Botón principal naranja de la banda. */
export const claseBotonBanda =
  "presionable inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-cereza-500 px-5 font-semibold text-white shadow-[0_12px_26px_-14px_rgb(210_106_50/0.95)] hover:bg-cereza-600";

/** Tarjeta de cifra con icono, para las filas de indicadores. */
export function TarjetaCifra({
  icono,
  tono,
  titulo,
  valor,
  detalle,
}: {
  icono: ReactNode;
  tono: string;
  titulo: string;
  valor: ReactNode;
  detalle?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-2.5 rounded-[22px] bg-superficie/95 p-3.5 shadow-[0_16px_34px_-26px_rgb(60_30_10/0.55)] ring-1 ring-chocolate-100 backdrop-blur-sm sm:flex-row sm:gap-3.5 sm:p-4 lg:p-5">
      <span className={`grid size-9 shrink-0 place-items-center rounded-xl sm:size-11 sm:rounded-2xl [&>svg]:size-5 ${tono}`}>{icono}</span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-chocolate-600 sm:text-[13px]">{titulo}</p>
        <p className="cifra mt-1 font-display text-[22px] leading-none sm:text-[28px] font-semibold text-chocolate-900">{valor}</p>
        {detalle && <div className="mt-1.5 text-xs text-chocolate-500">{detalle}</div>}
      </div>
    </div>
  );
}
