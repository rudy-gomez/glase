"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { createContext, type ReactNode, useCallback, useContext, useState } from "react";

type TipoAviso = "exito" | "error";

interface Aviso {
  id: number;
  tipo: TipoAviso;
  texto: string;
}

const Contexto = createContext<(texto: string, tipo?: TipoAviso) => void>(() => undefined);

/**
 * Confirmaciones y errores breves. Entran y salen por el mismo lado:
 * arriba en el celular, abajo a la derecha en escritorio.
 */
export function AvisosProvider({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);

  const avisar = useCallback((texto: string, tipo: TipoAviso = "exito") => {
    const id = Date.now() + Math.random();
    setAvisos((actuales) => [...actuales.slice(-2), { id, tipo, texto }]);
    setTimeout(
      () => setAvisos((actuales) => actuales.filter((a) => a.id !== id)),
      tipo === "error" ? 5200 : 3400,
    );
  }, []);

  return (
    <Contexto.Provider value={avisar}>
      {children}

      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 px-4 pt-[max(12px,env(safe-area-inset-top))] lg:top-auto lg:right-6 lg:bottom-6 lg:left-auto lg:items-end"
        aria-live="polite"
      >
        <AnimatePresence initial={false}>
          {avisos.map((aviso) => (
            <motion.div
              key={aviso.id}
              layout
              initial={{ opacity: 0, y: -12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
              transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
              role={aviso.tipo === "error" ? "alert" : "status"}
              className="pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl bg-chocolate-900 py-3 pr-5 pl-3.5 text-[15px] font-medium text-crema shadow-[var(--shadow-flotante)]"
            >
              <span
                className={`grid size-7 shrink-0 place-items-center rounded-full ${aviso.tipo === "exito" ? "bg-pistacho-500/20 text-pistacho-500" : "bg-cereza-500/20 text-cereza-500"}`}
              >
                {aviso.tipo === "exito" ? (
                  <CircleCheck className="size-[18px]" />
                ) : (
                  <CircleAlert className="size-[18px]" />
                )}
              </span>
              {aviso.texto}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Contexto.Provider>
  );
}

export const useAvisos = () => useContext(Contexto);
