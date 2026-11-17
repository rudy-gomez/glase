"use client";

import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

// La escena 3D (Three.js) se descarga aparte, después de mostrar el formulario.
const TortaEscena = dynamic(() => import("./TortaEscena"), { ssr: false });

function admiteWebGL(): boolean {
  try {
    const lienzo = document.createElement("canvas");
    return Boolean(lienzo.getContext("webgl2") ?? lienzo.getContext("webgl"));
  } catch {
    return false;
  }
}

/**
 * Torta de la pantalla de ingreso.
 * - Con WebGL: escena 3D que gira despacio y se inclina con el cursor.
 * - Con "reducir movimiento": la misma escena, quieta.
 * - Sin WebGL o mientras carga: ilustración estática equivalente.
 *
 * `className` da la posición y el tamaño (por ejemplo "absolute inset-0").
 */
export function Torta({ className = "" }: { className?: string }) {
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [quieta, setQuieta] = useState(false);
  const [lista, setLista] = useState(false);

  useEffect(() => {
    setWebgl(admiteWebGL());

    const consulta = window.matchMedia("(prefers-reduced-motion: reduce)");
    setQuieta(consulta.matches);
    const cambiar = () => setQuieta(consulta.matches);
    consulta.addEventListener("change", cambiar);
    return () => consulta.removeEventListener("change", cambiar);
  }, []);

  return (
    <div className={className || "relative"}>
      <AnimatePresence>
        {!lista && (
          <motion.div
            className="absolute inset-0 grid place-items-center"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.5 } }}
          >
            <TortaEstatica className="h-[62%] w-auto" />
          </motion.div>
        )}
      </AnimatePresence>

      {webgl && (
        <motion.div
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: lista ? 1 : 0 }}
          transition={{ duration: 0.8, ease: [0.23, 1, 0.32, 1] }}
        >
          <TortaEscena quieta={quieta} alCargar={() => setLista(true)} />
        </motion.div>
      )}
    </div>
  );
}

/** Ilustración plana de la misma torta: alternativa sin WebGL. */
export function TortaEstatica({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 240" className={className} aria-hidden>
      <ellipse cx="120" cy="206" rx="96" ry="12" fill="#000" opacity=".25" />
      <ellipse cx="120" cy="196" rx="100" ry="14" fill="#fbf7f4" />
      <rect x="54" y="128" width="132" height="68" rx="6" fill="#5b2f1f" />
      <rect x="54" y="160" width="132" height="8" fill="#f7e6cf" />
      <path
        d="M52 128h136v10c-4 0-6 3-6 9s-3 11-7 11-6-6-6-12c0-4-3-6-7-6s-6 3-6 10-3 13-7 13-6-6-7-13c0-6-2-9-6-9s-6 4-6 8-3 14-7 14-7-8-7-15c0-4-3-6-7-6s-6 4-6 9-3 10-7 10-6-5-6-11c0-5-3-7-7-7s-6 3-6 9-3 9-7 9-5-5-5-10v-23Z"
        fill="#2c140c"
      />
      <rect x="80" y="88" width="80" height="44" rx="5" fill="#f3dcc0" />
      <path
        d="M78 88h84v8c-3 0-5 3-5 8s-3 9-6 9-5-5-5-10-2-6-5-6-5 3-5 9-2 11-6 11-5-7-5-12-2-6-5-6-5 4-5 8-3 8-6 8-5-5-5-9-2-6-6-6v-12Z"
        fill="#e04b70"
      />
      <ellipse cx="120" cy="84" rx="30" ry="9" fill="#fbf0e1" />
      <ellipse cx="120" cy="74" rx="21" ry="8" fill="#fbf0e1" />
      <ellipse cx="120" cy="65" rx="12" ry="6" fill="#fbf0e1" />
      <circle cx="120" cy="52" r="11" fill="#c4163a" />
      <path d="M121 42c2-8 7-12 13-13" stroke="#5a3b2a" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </svg>
  );
}
