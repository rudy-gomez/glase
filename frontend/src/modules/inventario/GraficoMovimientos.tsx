"use client";

import { useReducedMotion } from "motion/react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CajaTooltip, COLOR, ejeTexto, Leyenda } from "@/shared/ui/graficos";
import type { TendenciaDia } from "./api";

const SERIES = [
  { clave: "ingresos", nombre: "Ingresos", color: COLOR.pistacho },
  { clave: "ajustesPositivos", nombre: "Ajustes +", color: "#8fd3b3" },
  { clave: "mermas", nombre: "Mermas", color: COLOR.cereza },
  { clave: "bajas", nombre: "Bajas por vencimiento", color: COLOR.caramelo },
  { clave: "ajustesNegativos", nombre: "Ajustes −", color: COLOR.arandano },
] as const;

const diaCorto = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", timeZone: "UTC" });
const diaLargo = new Intl.DateTimeFormat("es-PE", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

/** Totales diarios reales: verde para entradas, frambuesa para salidas. */
export function GraficoMovimientos({ datos }: { datos: TendenciaDia[] }) {
  const reducirMovimiento = useReducedMotion();
  const filas = datos.map((dia) => ({
    ...dia,
    etiqueta: diaCorto.format(new Date(`${dia.fecha}T12:00:00Z`)),
    entradas: dia.ingresos + dia.ajustesPositivos,
    salidas: dia.mermas + dia.bajas + dia.ajustesNegativos,
  }));
  const totales = filas.reduce(
    (acumulado, dia) => ({
      entradas: acumulado.entradas + dia.entradas,
      salidas: acumulado.salidas + dia.salidas,
    }),
    { entradas: 0, salidas: 0 },
  );

  return (
    <div className="flex flex-col gap-3">
      <Leyenda
        series={[
          { color: COLOR.pistacho, nombre: `Entradas · ${totales.entradas} und.` },
          { color: COLOR.cereza, nombre: `Salidas · ${totales.salidas} und.` },
        ]}
      />
      <div className="h-[210px] w-full sm:h-[228px]">
        <ResponsiveContainer>
          <AreaChart data={filas} margin={{ top: 10, right: 8, bottom: 0, left: 2 }}>
            <defs>
              <linearGradient id="sweetly-entradas" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={COLOR.pistacho} stopOpacity={0.27} />
                <stop offset="95%" stopColor={COLOR.pistacho} stopOpacity={0.01} />
              </linearGradient>
              <linearGradient id="sweetly-salidas" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={COLOR.cereza} stopOpacity={0.17} />
                <stop offset="95%" stopColor={COLOR.cereza} stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={COLOR.rejilla} strokeDasharray="3 4" />
            <XAxis
              dataKey="etiqueta"
              tick={ejeTexto}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
              minTickGap={22}
            />
            <YAxis tick={ejeTexto} tickLine={false} axisLine={false} allowDecimals={false} width={36} />
            <Tooltip
              cursor={{ stroke: COLOR.chocolateSuave, strokeDasharray: "4 4", strokeOpacity: 0.5 }}
              content={({ active, payload }) => {
                const dia = payload?.[0]?.payload as (typeof filas)[number] | undefined;
                if (!active || !dia) return null;
                return (
                  <CajaTooltip
                    titulo={diaLargo.format(new Date(`${dia.fecha}T12:00:00Z`))}
                    filas={SERIES.filter((serie) => dia[serie.clave] > 0).map((serie) => ({
                      color: serie.color,
                      nombre: serie.nombre,
                      valor: dia[serie.clave],
                    }))}
                    pie={`Balance: ${dia.entradas - dia.salidas > 0 ? "+" : ""}${dia.entradas - dia.salidas} unidades`}
                  />
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="entradas"
              stroke={COLOR.pistacho}
              strokeWidth={3}
              fill="url(#sweetly-entradas)"
              dot={{ r: 2.5, fill: COLOR.pistacho, stroke: "white", strokeWidth: 1.5 }}
              activeDot={{ r: 5, stroke: "white", strokeWidth: 2 }}
              isAnimationActive={!reducirMovimiento}
              animationDuration={900}
              animationEasing="ease-out"
            />
            <Area
              type="monotone"
              dataKey="salidas"
              stroke={COLOR.cereza}
              strokeWidth={2.5}
              fill="url(#sweetly-salidas)"
              dot={{ r: 2.5, fill: COLOR.cereza, stroke: "white", strokeWidth: 1.5 }}
              activeDot={{ r: 5, stroke: "white", strokeWidth: 2 }}
              isAnimationActive={!reducirMovimiento}
              animationBegin={130}
              animationDuration={1000}
              animationEasing="ease-out"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
