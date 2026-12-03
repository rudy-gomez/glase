"use client";

import { motion, useReducedMotion } from "motion/react";

const CHISPAS = ["#2e9a6b", "#d26a32", "#e08a1e", "#4b58c4", "#2e9a6b", "#d26a32", "#f2c94c", "#2e9a6b"];

/**
 * Check de éxito animado: el círculo aparece con rebote, el visto se dibuja
 * y unas chispas salen alrededor, como una pequeña celebración.
 */
export function CheckExito({ tamano = 96 }: { tamano?: number }) {
  const reducir = useReducedMotion();

  return (
    <div className="relative grid place-items-center" style={{ width: tamano * 1.9, height: tamano * 1.9 }}>
      {/* Onda que se expande y se desvanece */}
      {!reducir && (
        <motion.span
          className="absolute rounded-full bg-pistacho-500/25"
          style={{ width: tamano, height: tamano }}
          initial={{ scale: 0.6, opacity: 0.9 }}
          animate={{ scale: 1.9, opacity: 0 }}
          transition={{ duration: 0.9, delay: 0.25, ease: "easeOut" }}
        />
      )}

      {/* Chispas */}
      {!reducir &&
        CHISPAS.map((color, i) => {
          const angulo = (i / CHISPAS.length) * Math.PI * 2 - Math.PI / 2;
          const distancia = tamano * 0.82;
          return (
            <motion.span
              key={i}
              className="absolute rounded-full"
              style={{ background: color, width: i % 2 ? 7 : 9, height: i % 2 ? 7 : 9 }}
              initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
              animate={{
                x: Math.cos(angulo) * distancia,
                y: Math.sin(angulo) * distancia,
                scale: [0, 1.2, 0],
                opacity: [1, 1, 0],
              }}
              transition={{ duration: 0.75, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
            />
          );
        })}

      {/* Círculo con el visto */}
      <motion.svg
        viewBox="0 0 52 52"
        style={{ width: tamano, height: tamano }}
        className="relative drop-shadow-[0_14px_24px_rgb(46_154_107/0.4)]"
        initial={reducir ? false : { scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", duration: 0.55, bounce: 0.45 }}
      >
        <circle cx="26" cy="26" r="25" fill="#2e9a6b" />
        <motion.path
          d="M15 27.5 L22.5 34.5 L37.5 19"
          fill="none"
          stroke="white"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={reducir ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.4, delay: 0.28, ease: [0.65, 0, 0.35, 1] }}
        />
      </motion.svg>
    </div>
  );
}
