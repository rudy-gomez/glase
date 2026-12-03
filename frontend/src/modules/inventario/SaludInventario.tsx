"use client";

import Link from "next/link";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { CifraAnimada } from "@/shared/ui/Elementos";
import { CajaTooltip, COLOR } from "@/shared/ui/graficos";
import type { Resumen } from "./api";

/** Cómo están los productos del catálogo en esta ubicación (RF05). */
export function SaludInventario({ resumen }: { resumen: Resumen }) {
  const sinStock = resumen.productos - resumen.normales - resumen.bajoMinimo;

  const partes = [
    {
      nombre: "Con stock suficiente",
      valor: resumen.normales,
      color: COLOR.pistacho,
      vista: "existencias&estado=NORMAL",
    },
    {
      nombre: "Bajo el mínimo",
      valor: resumen.bajoMinimo,
      color: COLOR.caramelo,
      vista: "existencias&estado=BAJO_MINIMO",
    },
    { nombre: "Sin stock", valor: sinStock, color: COLOR.cereza, vista: "existencias&estado=AGOTADO" },
  ];

  const sano = resumen.productos > 0 ? Math.round((resumen.normales / resumen.productos) * 100) : 0;

  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 sm:flex-row xl:flex-col">
      <div className="relative mx-auto size-40 shrink-0">
        <ResponsiveContainer>
          <PieChart>
            <Pie
              data={partes.filter((p) => p.valor > 0)}
              dataKey="valor"
              nameKey="nombre"
              innerRadius={54}
              outerRadius={78}
              paddingAngle={2}
              cornerRadius={4}
              stroke="none"
              animationDuration={950}
            >
              {partes
                .filter((p) => p.valor > 0)
                .map((parte) => (
                  <Cell key={parte.nombre} fill={parte.color} />
                ))}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                const parte = payload?.[0]?.payload as (typeof partes)[number] | undefined;
                if (!active || !parte) return null;
                return (
                  <CajaTooltip
                    titulo={parte.nombre}
                    filas={[{ color: parte.color, nombre: "Productos", valor: parte.valor }]}
                  />
                );
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="font-display text-[30px] leading-none font-semibold">
              <CifraAnimada valor={sano} />%
            </p>
            <p className="mt-1 text-[11px] text-chocolate-500">Stock óptimo</p>
          </div>
        </div>
      </div>

      <ul className="flex w-full flex-col gap-0.5">
        {partes.map((parte) => (
          <li key={parte.nombre}>
            <Link
              href={`/inventario/?vista=${parte.vista}`}
              className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 transition-colors hover:bg-harina"
            >
              <span className="size-2.5 rounded-full" style={{ background: parte.color }} />
              <span className="flex-1 text-[13px] leading-tight text-chocolate-700">{parte.nombre}</span>
              <span className="cifra font-semibold">{parte.valor}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
