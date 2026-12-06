"use client";

import { BellRing, ChevronRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePedidosNuevos } from "./usePedidosMesa";

/** En Vender: avisa con un timbre que hay pedidos nuevos de las mesas y lleva a la pantalla Pedidos. */
export function AvisoPedidosMesa({ sucursalId }: { sucursalId: string }) {
  const nuevos = usePedidosNuevos(sucursalId);

  return (
    <AnimatePresence initial={false}>
      {nuevos > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -8, height: 0 }}
          animate={{ opacity: 1, y: 0, height: "auto" }}
          exit={{ opacity: 0, y: -8, height: 0 }}
          className="overflow-hidden"
        >
          <Link
            href="/pedidos/"
            className="presionable mb-5 flex items-center gap-3 rounded-[var(--radius-panel)] bg-hoja-800 p-3 pr-4 text-crema shadow-[var(--shadow-panel)]"
          >
            <span className="relative grid size-10 place-items-center rounded-xl bg-crema/15">
              <BellRing className="size-5" />
              <span className="absolute -top-1 -right-1 size-3 animate-ping rounded-full bg-cereza-500 motion-reduce:animate-none" />
              <span className="absolute -top-1 -right-1 size-3 rounded-full bg-cereza-500" />
            </span>
            <span className="flex-1 text-[15px] font-semibold">
              {nuevos === 1 ? "1 pedido nuevo de una mesa" : `${nuevos} pedidos nuevos de las mesas`}
            </span>
            <span className="flex items-center gap-1 text-sm font-semibold text-crema/85">
              Ver pedidos <ChevronRight className="size-4" />
            </span>
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
