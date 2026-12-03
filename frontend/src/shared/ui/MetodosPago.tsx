"use client";

import { useReducedMotion } from "motion/react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { MetodoPago } from "@/modules/caja/api";
import { textoMetodo } from "@/modules/caja/api";
import { formatoSoles } from "@/shared/formato";
import { CifraAnimada } from "./Elementos";
import { CajaTooltip } from "./graficos";

/** Color propio de cada método: el mismo en íconos, gráficos y leyendas. */
export const COLOR_METODO: Record<MetodoPago, string> = {
  EFECTIVO: "#2e9a6b",
  YAPE: "#742284",
  PLIN: "#00b2c8",
  TARJETA: "#1f3b8f",
  TRANSFERENCIA: "#e08a1e",
  OTRO: "#949e98",
};

/** Ícono del método de pago: logo oficial para Yape y Plin, dibujo propio para los demás. */
export function IconoMetodo({ metodo, className = "size-9" }: { metodo: MetodoPago; className?: string }) {
  // Yape y Plin usan sus logos oficiales, los mismos que en Caja.
  if (metodo === "YAPE" || metodo === "PLIN") {
    return (
      <span
        className={`inline-grid shrink-0 place-items-center overflow-hidden rounded-[10px] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.06)] ${
          metodo === "YAPE" ? "bg-[#f5e9fb]" : "bg-[#e5f9fa]"
        } ${className}`}
        aria-hidden
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/imagenes/pagos/${metodo === "YAPE" ? "yape" : "plin"}-oficial.png`}
          alt=""
          className="size-[80%] object-contain"
        />
      </span>
    );
  }
  return (
    <span
      className={`inline-grid shrink-0 place-items-center overflow-hidden rounded-[10px] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.06)] ${className}`}
      aria-hidden
    >
      <svg viewBox="0 0 40 40" className="size-full">
        {metodo === "EFECTIVO" && (
          <>
            <rect width="40" height="40" fill="#e3f4ea" />
            <rect x="6" y="11" width="28" height="18" rx="3" fill="#2e9a6b" />
            <rect
              x="8.5"
              y="13.5"
              width="23"
              height="13"
              rx="2"
              fill="none"
              stroke="#bfe6cf"
              strokeWidth="1"
            />
            <circle cx="20" cy="20" r="4.6" fill="#bfe6cf" />
            <text
              x="20"
              y="22.3"
              textAnchor="middle"
              fill="#1d7650"
              fontFamily="Arial, sans-serif"
              fontWeight="800"
              fontSize="6.2"
            >
              S/
            </text>
          </>
        )}
        {metodo === "TARJETA" && (
          <>
            <rect width="40" height="40" fill="#e7ebf8" />
            <rect x="5" y="10" width="30" height="20" rx="3.5" fill="#1f3b8f" />
            <rect x="5" y="14" width="30" height="3.5" fill="#152a66" />
            <rect x="9" y="20.5" width="6" height="4.5" rx="1" fill="#f2c94c" />
            <circle cx="26" cy="25" r="2.6" fill="#eb5757" opacity="0.95" />
            <circle cx="29.2" cy="25" r="2.6" fill="#f2c94c" opacity="0.9" />
          </>
        )}
        {metodo === "TRANSFERENCIA" && (
          <>
            <rect width="40" height="40" fill="#fcefd9" />
            <path d="M20 8 8 14h24L20 8Z" fill="#e08a1e" />
            <rect x="10" y="15.5" width="3" height="10" rx="1" fill="#e08a1e" />
            <rect x="18.5" y="15.5" width="3" height="10" rx="1" fill="#e08a1e" />
            <rect x="27" y="15.5" width="3" height="10" rx="1" fill="#e08a1e" />
            <rect x="7.5" y="27" width="25" height="3.5" rx="1.2" fill="#94540a" />
          </>
        )}
        {metodo === "OTRO" && (
          <>
            <rect width="40" height="40" fill="#f0f2ee" />
            <circle cx="12" cy="20" r="2.6" fill="#67736c" />
            <circle cx="20" cy="20" r="2.6" fill="#67736c" />
            <circle cx="28" cy="20" r="2.6" fill="#67736c" />
          </>
        )}
      </svg>
    </span>
  );
}

/** Dona con el total cobrado por método y su leyenda con íconos. */
export function GraficoMetodos({ datos }: { datos: { metodo: MetodoPago; total: number }[] }) {
  const reducir = useReducedMotion();
  const visibles = datos.filter((d) => d.total > 0).sort((a, b) => b.total - a.total);
  const total = visibles.reduce((s, d) => s + d.total, 0);

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative size-40 shrink-0">
        <ResponsiveContainer>
          <PieChart>
            <Pie
              data={visibles}
              dataKey="total"
              nameKey="metodo"
              innerRadius={52}
              outerRadius={76}
              paddingAngle={visibles.length > 1 ? 3 : 0}
              cornerRadius={6}
              stroke="none"
              isAnimationActive={!reducir}
              animationDuration={900}
            >
              {visibles.map((d) => (
                <Cell key={d.metodo} fill={COLOR_METODO[d.metodo]} />
              ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                const d = payload?.[0]?.payload as (typeof visibles)[number] | undefined;
                if (!active || !d) return null;
                return (
                  <CajaTooltip
                    titulo={textoMetodo(d.metodo)}
                    filas={[
                      { color: COLOR_METODO[d.metodo], nombre: "Cobrado", valor: formatoSoles(d.total) },
                    ]}
                  />
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-[11px] text-chocolate-500">Total</p>
            <p className="cifra font-display text-lg leading-tight font-semibold">
              <CifraAnimada valor={total} formato={formatoSoles} />
            </p>
          </div>
        </div>
      </div>

      <ul className="flex w-full min-w-0 flex-col gap-2.5">
        {visibles.map((d) => (
          <li key={d.metodo} className="flex items-center gap-3">
            <IconoMetodo metodo={d.metodo} />
            <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-2 text-[14px]">
                <span className="font-medium">{textoMetodo(d.metodo)}</span>
                <span className="cifra font-semibold">{formatoSoles(d.total)}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-chocolate-100">
                <div
                  className="h-full rounded-full transition-[width] duration-700"
                  style={{
                    width: `${total ? (d.total / total) * 100 : 0}%`,
                    background: COLOR_METODO[d.metodo],
                  }}
                />
              </div>
            </div>
            <span className="cifra w-10 text-right text-xs text-chocolate-500">
              {total ? Math.round((d.total / total) * 100) : 0}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
