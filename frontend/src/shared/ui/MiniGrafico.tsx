"use client";

import { motion, useReducedMotion } from "motion/react";
import { useId } from "react";

/**
 * Gráfico de línea pequeño (sparkline) para acompañar una cifra.
 * Se estira al ancho de su contenedor, así se acomoda a cualquier pantalla.
 */
export function MiniGrafico({
  valores,
  color,
  className = "h-10 w-full",
}: {
  valores: number[];
  color: string;
  className?: string;
}) {
  const id = useId();
  const reducir = useReducedMotion();
  if (valores.length < 2) return <div className={className} />;

  const ancho = 100;
  const alto = 32;
  const max = Math.max(...valores, 1);
  const paso = ancho / (valores.length - 1);
  const puntos = valores.map((v, i) => [i * paso, alto - 3 - (v / max) * (alto - 8)] as const);

  // Curva suave entre puntos (puntos de control a mitad de camino).
  const linea = puntos
    .map(([x, y], i) => {
      if (i === 0) return `M${x},${y}`;
      const [px, py] = puntos[i - 1];
      const cx = (px + x) / 2;
      return `C${cx},${py} ${cx},${y} ${x},${y}`;
    })
    .join(" ");
  const area = `${linea} L${ancho},${alto} L0,${alto} Z`;

  return (
    <motion.svg
      initial={reducir ? false : { clipPath: "inset(0 100% 0 0)" }}
      animate={{ clipPath: "inset(0 0% 0 0)" }}
      transition={{ duration: 1, delay: 0.25, ease: [0.23, 1, 0.32, 1] }}
      viewBox={`0 0 ${ancho} ${alto}`}
      preserveAspectRatio="none"
      className={className}
      aria-hidden
    >
      <defs>
        <linearGradient id={`relleno-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#relleno-${id})`} />
      <path
        d={linea}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </motion.svg>
  );
}
