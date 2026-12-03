"use client";

import { BarChart3, Download, PackageX, Trophy } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fechaLima, formatoFechaLarga, formatoSoles } from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { Campo, Selector } from "@/shared/ui/Campos";
import { CifraAnimada, Encabezado, EstadoVacio, Esqueleto, Filtros, Medidor, Seccion } from "@/shared/ui/Elementos";
import { CajaTooltip, COLOR, ejeTexto } from "@/shared/ui/graficos";
import { textoMetodo } from "../caja/api";
import { plataformaApi } from "../plataforma/api";
import { type Reporte, reportesApi } from "./api";

type Atajo = "hoy" | "7" | "30" | "mes" | "personalizado";

const primerDiaDelMes = () => `${fechaLima().slice(0, 8)}01`;

const RANGOS: Record<Exclude<Atajo, "personalizado">, () => { desde: string; hasta: string }> = {
  hoy: () => ({ desde: fechaLima(), hasta: fechaLima() }),
  "7": () => ({ desde: fechaLima(-6), hasta: fechaLima() }),
  "30": () => ({ desde: fechaLima(-29), hasta: fechaLima() }),
  mes: () => ({ desde: primerDiaDelMes(), hasta: fechaLima() }),
};

const diaCorto = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", timeZone: "UTC" });

/** RF13 · Ventas, cobros y mermas por periodo y sucursal, con exportación a Excel. */
export function PantallaReportes() {
  const [atajo, setAtajo] = useState<Atajo>("7");
  const [rango, setRango] = useState(RANGOS["7"]());
  const [sucursalId, setSucursalId] = useState("");
  const sucursales = useConsulta(() => plataformaApi.sucursales(), []);

  const filtro = { ...rango, sucursalId: sucursalId || undefined };
  const reporte = useConsulta(() => reportesApi.resumen(filtro), [rango.desde, rango.hasta, sucursalId]);

  const elegirAtajo = (valor: Atajo) => {
    setAtajo(valor);
    if (valor !== "personalizado") setRango(RANGOS[valor]());
  };

  return (
    <>
      <Encabezado
        titulo="Reportes"
        subtitulo="Ventas, cobros y mermas del periodo, por sucursal."
        acciones={
          <a
            href={reportesApi.urlExcel(filtro)}
            className="presionable inline-flex h-11 items-center gap-2 rounded-[var(--radius-control)] bg-hoja-800 px-4 font-semibold text-crema hover:bg-hoja-700"
          >
            <Download className="size-[18px]" />
            Exportar a Excel
          </a>
        }
      />

      <div className="mb-6 flex flex-col gap-4">
        <Filtros
          id="periodo-reporte"
          etiqueta="Periodo"
          valor={atajo}
          alCambiar={elegirAtajo}
          opciones={[
            { valor: "hoy", texto: "Hoy" },
            { valor: "7", texto: "7 días" },
            { valor: "30", texto: "30 días" },
            { valor: "mes", texto: "Este mes" },
            { valor: "personalizado", texto: "Personalizado" },
          ]}
        />
        <div className="grid gap-3 sm:grid-cols-3">
          {atajo === "personalizado" && (
            <>
              <Campo
                etiqueta="Desde"
                type="date"
                value={rango.desde}
                max={rango.hasta}
                onChange={(e) => e.target.value && setRango((r) => ({ ...r, desde: e.target.value }))}
              />
              <Campo
                etiqueta="Hasta"
                type="date"
                value={rango.hasta}
                min={rango.desde}
                max={fechaLima()}
                onChange={(e) => e.target.value && setRango((r) => ({ ...r, hasta: e.target.value }))}
              />
            </>
          )}
          <Selector
            etiqueta="Sucursal"
            vacio="Todas las sucursales"
            value={sucursalId}
            onChange={(e) => setSucursalId(e.target.value)}
            opciones={(sucursales.datos?.datos ?? []).map((s) => ({ valor: s.id, texto: s.nombre }))}
          />
        </div>
        {/* En el celular las acciones del encabezado no se muestran: el botón va aquí. */}
        <a
          href={reportesApi.urlExcel(filtro)}
          className="presionable inline-flex h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-hoja-800 px-4 font-semibold text-crema lg:hidden"
        >
          <Download className="size-[18px]" />
          Exportar a Excel
        </a>
      </div>

      {reporte.error ? (
        <Seccion>
          <EstadoVacio icono={<BarChart3 />} titulo="No se pudo cargar el reporte" texto={reporte.error.message} />
        </Seccion>
      ) : !reporte.datos ? (
        <div className="grid gap-4 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Esqueleto key={i} className="h-28 rounded-[var(--radius-panel)]" />
          ))}
        </div>
      ) : (
        <ContenidoReporte reporte={reporte.datos} />
      )}
    </>
  );
}

function ContenidoReporte({ reporte }: { reporte: Reporte }) {
  const reducirMovimiento = useReducedMotion();
  const maximoProducto = Math.max(1, ...reporte.productos.map((p) => p.unidades));
  const totalMetodos = reporte.porMetodo.reduce((suma, m) => suma + m.total, 0);
  const filas = reporte.porDia.map((dia) => ({
    ...dia,
    etiqueta: diaCorto.format(new Date(`${dia.fecha}T12:00:00Z`)),
  }));

  const indicadores = [
    { nombre: "Ventas netas", valor: reporte.ventas.total, formato: formatoSoles },
    { nombre: "Ventas", valor: reporte.ventas.cantidad, formato: (n: number) => String(Math.round(n)) },
    { nombre: "Ticket promedio", valor: reporte.ventas.ticketPromedio, formato: formatoSoles },
    {
      nombre: "Anuladas",
      valor: reporte.ventas.anuladas,
      formato: (n: number) => `${Math.round(n)} · ${formatoSoles(reporte.ventas.totalAnulado)}`,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Banda verde con los cuatro indicadores del periodo. */}
      <section className="superficie-hoja grid grid-cols-2 overflow-hidden rounded-[var(--radius-panel)] shadow-[var(--shadow-panel)] md:grid-cols-4">
        {indicadores.map((indicador, i) => (
          <div
            key={indicador.nombre}
            className={`p-5 text-crema ${i > 0 ? "md:border-l md:border-white/10" : ""} ${i % 2 === 1 ? "max-md:border-l max-md:border-white/10" : ""} ${i > 1 ? "max-md:border-t max-md:border-white/10" : ""}`}
          >
            <p className="text-sm text-crema/65">{indicador.nombre}</p>
            <p className="mt-1 font-display text-2xl font-bold lg:text-3xl">
              <CifraAnimada valor={indicador.valor} formato={indicador.formato} />
            </p>
          </div>
        ))}
      </section>

      <Seccion titulo="Ventas por día" descripcion="Ventas confirmadas, en hora de Lima.">
        <div className="h-[240px] w-full">
          <ResponsiveContainer>
            <BarChart data={filas} margin={{ top: 10, right: 8, bottom: 0, left: 2 }}>
              <CartesianGrid vertical={false} stroke={COLOR.rejilla} strokeDasharray="3 4" />
              <XAxis dataKey="etiqueta" tick={ejeTexto} tickLine={false} axisLine={false} minTickGap={16} />
              <YAxis tick={ejeTexto} tickLine={false} axisLine={false} width={56} tickFormatter={(v) => `S/ ${v}`} />
              <Tooltip
                cursor={{ fill: COLOR.rejilla }}
                content={({ active, payload }) => {
                  const dia = payload?.[0]?.payload as (typeof filas)[number] | undefined;
                  if (!active || !dia) return null;
                  return (
                    <CajaTooltip
                      titulo={formatoFechaLarga(dia.fecha)}
                      filas={[
                        { color: COLOR.cereza, nombre: "Vendido", valor: formatoSoles(dia.total) },
                        { color: COLOR.caramelo, nombre: "Ventas", valor: dia.cantidad },
                      ]}
                    />
                  );
                }}
              />
              <Bar
                dataKey="total"
                fill={COLOR.cereza}
                radius={[6, 6, 0, 0]}
                maxBarSize={42}
                isAnimationActive={!reducirMovimiento}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Seccion>

      <div className="grid gap-6 lg:grid-cols-3">
        <Seccion titulo="Cobrado por método" descripcion="Neto: cobros − vuelto − devoluciones.">
          {reporte.porMetodo.length === 0 ? (
            <p className="text-sm text-chocolate-500">Sin cobros en el periodo.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {reporte.porMetodo.map((metodo) => (
                <li key={metodo.metodo} className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-[15px]">
                    <span>{textoMetodo(metodo.metodo)}</span>
                    <span className="cifra font-semibold">{formatoSoles(metodo.total)}</span>
                  </div>
                  <Medidor valor={metodo.total} maximo={totalMetodos} />
                </li>
              ))}
            </ul>
          )}
        </Seccion>

        <Seccion titulo="Más vendidos" descripcion="Por unidades vendidas.">
          {reporte.productos.length === 0 ? (
            <EstadoVacio compacto icono={<Trophy />} titulo="Sin ventas" texto="No hay productos vendidos en el periodo." />
          ) : (
            <ol className="flex flex-col gap-3">
              {reporte.productos.map((producto, i) => (
                <li key={producto.productoId} className="flex flex-col gap-1.5">
                  <div className="flex justify-between gap-3 text-[15px]">
                    <span className="truncate">
                      <span className="cifra mr-2 text-chocolate-400">{i + 1}</span>
                      {producto.nombre}
                    </span>
                    <span className="cifra shrink-0 font-semibold">{producto.unidades} und.</span>
                  </div>
                  <Medidor valor={producto.unidades} maximo={maximoProducto} tono="exito" />
                </li>
              ))}
            </ol>
          )}
        </Seccion>

        <Seccion titulo="Mermas" descripcion={`${reporte.mermas.unidades} unidades perdidas en el periodo.`}>
          {reporte.mermas.porProducto.length === 0 ? (
            <EstadoVacio compacto icono={<PackageX />} titulo="Sin mermas" texto="No se registraron pérdidas." />
          ) : (
            <ul className="flex flex-col divide-y divide-chocolate-100">
              {reporte.mermas.porProducto.map((merma) => (
                <li key={merma.nombre} className="flex justify-between py-2 text-[15px]">
                  <span className="truncate">{merma.nombre}</span>
                  <span className="cifra font-semibold text-cereza-700">−{merma.unidades}</span>
                </li>
              ))}
            </ul>
          )}
        </Seccion>
      </div>
    </div>
  );
}
