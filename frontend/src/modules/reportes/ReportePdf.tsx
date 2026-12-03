"use client";

import { BarChart3, CalendarDays, Store } from "lucide-react";
import type { ReactNode } from "react";
import { formatoFecha, formatoFechaHora, formatoSoles, variacion } from "@/shared/formato";
import { Isotipo } from "@/shared/ui/Logo";
import { COLOR_METODO, IconoMetodo } from "@/shared/ui/MetodosPago";
import { VisorDocumento } from "@/shared/ui/VisorDocumento";
import { textoMetodo } from "../caja/api";
import type { Reporte } from "./api";
import { COLORES_SUCURSAL, etiquetaDia } from "./comun";

const fechaLarga = (fecha: string) =>
  new Intl.DateTimeFormat("es-PE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${fecha}T12:00:00Z`));

/** Reporte del periodo como hoja A4, para imprimir o guardar como PDF. */
export function ReportePdf({
  abierto,
  alCerrar,
  reporte,
  negocio,
  sucursal,
  conComparativa,
}: {
  abierto: boolean;
  alCerrar: () => void;
  reporte: Reporte | null;
  negocio: string;
  sucursal: string;
  conComparativa: boolean;
}) {
  const periodo = reporte
    ? reporte.periodo.desde === reporte.periodo.hasta
      ? fechaLarga(reporte.periodo.desde)
      : `${fechaLarga(reporte.periodo.desde)} al ${fechaLarga(reporte.periodo.hasta)}`
    : "";

  return (
    <VisorDocumento
      abierto={abierto}
      alCerrar={alCerrar}
      titulo="Reporte de ventas"
      subtitulo={`${sucursal} · ${periodo}`}
      icono={<BarChart3 />}
    >
      {reporte && (
        <Hoja
          reporte={reporte}
          negocio={negocio}
          sucursal={sucursal}
          periodo={periodo}
          conComparativa={conComparativa}
        />
      )}
    </VisorDocumento>
  );
}

function Seccion({ numero, titulo, children }: { numero: number; titulo: string; children: ReactNode }) {
  return (
    <section className="break-inside-avoid">
      <h3 className="mb-3 flex items-center gap-2.5 font-sans text-[13px] font-bold tracking-[0.08em] text-hoja-800 uppercase">
        <span className="cifra grid size-6 place-items-center rounded-full bg-hoja-800 text-[11px] text-white">
          {numero}
        </span>
        {titulo}
      </h3>
      {children}
    </section>
  );
}

/** Gráfico lineal estático (SVG) de ventas por día; imprime nítido en el PDF. */
function LineaDias({
  dias,
  max,
  mejor,
}: {
  dias: Reporte["porDia"];
  max: number;
  mejor: Reporte["porDia"][number] | undefined;
}) {
  const ancho = 720;
  const alto = 150;
  const margen = { x: 10, arriba: 14, abajo: 6 };
  const util = alto - margen.arriba - margen.abajo;
  const paso = dias.length > 1 ? (ancho - margen.x * 2) / (dias.length - 1) : 0;
  const puntos = dias.map((d, i) => ({
    x: dias.length > 1 ? margen.x + i * paso : ancho / 2,
    y: margen.arriba + util - (d.total / max) * util,
    d,
  }));
  const linea = puntos.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const base = margen.arriba + util;
  const area = `${linea} L${puntos.at(-1)!.x.toFixed(1)},${base} L${puntos[0]!.x.toFixed(1)},${base} Z`;
  const conPuntos = dias.length <= 45;

  return (
    <svg viewBox={`0 0 ${ancho} ${alto}`} className="h-auto w-full" role="img">
      <defs>
        <linearGradient id="relleno-dias" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d26a32" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#d26a32" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {[0, 0.25, 0.5, 0.75, 1].map((f) => (
        <line
          key={f}
          x1={0}
          x2={ancho}
          y1={margen.arriba + util * f}
          y2={margen.arriba + util * f}
          stroke="#eee5dc"
          strokeDasharray={f === 1 ? undefined : "3 4"}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <path d={area} fill="url(#relleno-dias)" />
      <path
        d={linea}
        fill="none"
        stroke="#d26a32"
        strokeWidth={2.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      {puntos.map((p) => {
        const esMejor = p.d === mejor && p.d.total > 0;
        if (!conPuntos && !esMejor) return null;
        return (
          <circle
            key={p.d.fecha}
            cx={p.x}
            cy={p.y}
            r={esMejor ? 5 : 3}
            fill={esMejor ? "#d26a32" : "#fff"}
            stroke="#d26a32"
            strokeWidth={2}
          />
        );
      })}
    </svg>
  );
}

function Cambio({
  actual,
  anterior,
  invertir = false,
}: {
  actual: number;
  anterior: number;
  invertir?: boolean;
}) {
  const c = variacion(actual, anterior);
  if (c === null) return <span className="text-[11px] font-semibold text-pistacho-700">Nuevo</span>;
  const bueno = invertir ? c <= 0 : c >= 0;
  return (
    <span
      className={`cifra text-[11px] font-semibold ${c === 0 ? "text-chocolate-500" : bueno ? "text-pistacho-700" : "text-cereza-700"}`}
    >
      {c > 0 ? "▲ +" : c < 0 ? "▼ " : ""}
      {c}% vs. periodo anterior
    </span>
  );
}

function Hoja({
  reporte,
  negocio,
  sucursal,
  periodo,
  conComparativa,
}: {
  reporte: Reporte;
  negocio: string;
  sucursal: string;
  periodo: string;
  conComparativa: boolean;
}) {
  const totalMetodos = reporte.porMetodo.reduce((s, m) => s + m.total, 0);
  const totalCategorias = reporte.porCategoria.reduce((s, c) => s + c.total, 0);
  const totalSucursales = reporte.porSucursal.reduce((s, x) => s + x.total, 0);
  const maxDia = Math.max(1, ...reporte.porDia.map((d) => d.total));
  const mejorDia = reporte.porDia.reduce((a, b) => (b.total > a.total ? b : a), reporte.porDia[0]!);
  const comparar = conComparativa && reporte.porSucursal.length > 1;
  let n = 0;

  return (
    <div className="text-[13px]">
      {/* Portada */}
      <header className="relative overflow-hidden bg-[radial-gradient(120%_140%_at_100%_0%,#fbe3d3_0%,#fdf3ec_40%,#ffffff_72%)] px-10 pt-9 pb-6">
        <div className="flex items-start justify-between gap-6">
          <div className="flex items-center gap-3.5">
            <Isotipo className="size-14" />
            <div>
              <p className="font-display text-[22px] leading-tight font-semibold">{negocio}</p>
              <p className="text-xs text-chocolate-500">
                Glasé · Gestión para pastelerías · Reporte de ventas
              </p>
            </div>
          </div>
          <div className="text-right text-xs text-chocolate-500">
            <p>Emitido el</p>
            <p className="cifra font-semibold text-chocolate-800">{formatoFechaHora(new Date())}</p>
          </div>
        </div>
        <div className="mt-5 h-[3px] rounded-full bg-gradient-to-r from-hoja-800 via-cereza-500 to-caramelo-500" />
        <h1 className="mt-5 text-[30px] leading-tight font-semibold">Reporte de ventas</h1>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold ring-1 ring-chocolate-200 inline-flex items-center gap-1.5">
            <CalendarDays className="size-3.5 text-cereza-600" /> {periodo}
          </span>
          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold ring-1 ring-chocolate-200 inline-flex items-center gap-1.5">
            <Store className="size-3.5 text-cereza-600" /> {sucursal}
          </span>
          <span className="rounded-full bg-white px-3 py-1 text-xs text-chocolate-600 ring-1 ring-chocolate-200">
            Comparado con {formatoFecha(reporte.anterior.desde)} – {formatoFecha(reporte.anterior.hasta)}
          </span>
        </div>
      </header>

      <div className="flex flex-col gap-7 px-10 pt-6 pb-8">
        {/* Indicadores */}
        <div className="grid grid-cols-4 gap-3">
          {[
            {
              t: "Ventas netas",
              v: formatoSoles(reporte.ventas.total),
              a: reporte.ventas.total,
              b: reporte.anterior.total,
              destacado: true,
            },
            {
              t: "Ventas",
              v: String(reporte.ventas.cantidad),
              a: reporte.ventas.cantidad,
              b: reporte.anterior.cantidad,
            },
            {
              t: "Ticket promedio",
              v: formatoSoles(reporte.ventas.ticketPromedio),
              a: reporte.ventas.ticketPromedio,
              b: reporte.anterior.ticketPromedio,
            },
            {
              t: "Anuladas",
              v: String(reporte.ventas.anuladas),
              a: reporte.ventas.anuladas,
              b: reporte.anterior.anuladas,
              invertir: true,
            },
          ].map((k) => (
            <div
              key={k.t}
              className={`rounded-2xl p-3.5 ${k.destacado ? "bg-hoja-800 text-white" : "bg-harina ring-1 ring-chocolate-100"}`}
            >
              <p
                className={`text-[11px] font-semibold tracking-wide uppercase ${k.destacado ? "text-white/75" : "text-chocolate-500"}`}
              >
                {k.t}
              </p>
              <p className="cifra mt-1 font-display text-[22px] leading-tight font-bold">{k.v}</p>
              <div className={k.destacado ? "[&_span]:!text-white/85" : ""}>
                <Cambio actual={k.a} anterior={k.b} invertir={k.invertir} />
              </div>
            </div>
          ))}
        </div>

        {/* Ventas por día */}
        <Seccion numero={++n} titulo="Ventas por día">
          <div className="rounded-2xl p-4 ring-1 ring-chocolate-100">
            <LineaDias dias={reporte.porDia} max={maxDia} mejor={mejorDia} />
            <div className="mt-1.5 flex justify-between text-[10px] text-chocolate-500">
              <span>{etiquetaDia(reporte.porDia[0]!.fecha)}</span>
              {reporte.porDia.length > 2 && (
                <span>{etiquetaDia(reporte.porDia[Math.floor(reporte.porDia.length / 2)]!.fecha)}</span>
              )}
              <span>{etiquetaDia(reporte.porDia.at(-1)!.fecha)}</span>
            </div>
            {mejorDia && mejorDia.total > 0 && (
              <p className="mt-2 text-xs text-chocolate-600">
                Mejor día: <strong>{fechaLarga(mejorDia.fecha)}</strong> con{" "}
                <strong className="cifra">{formatoSoles(mejorDia.total)}</strong> en {mejorDia.cantidad}{" "}
                {mejorDia.cantidad === 1 ? "venta" : "ventas"}.
              </p>
            )}
          </div>
        </Seccion>

        {/* Comparativa */}
        {comparar && (
          <Seccion numero={++n} titulo="Comparativa entre sucursales">
            <table className="w-full overflow-hidden rounded-2xl text-[12.5px] ring-1 ring-chocolate-100">
              <thead className="bg-harina text-left text-[10.5px] tracking-wide text-chocolate-500 uppercase">
                <tr className="[&_th]:px-3 [&_th]:py-2 [&_th]:font-semibold">
                  <th>Sucursal</th>
                  <th className="text-center">Ventas</th>
                  <th className="text-right">Ticket</th>
                  <th className="text-center">Anuladas</th>
                  <th className="text-right">Total</th>
                  <th className="w-[30%]">Participación</th>
                </tr>
              </thead>
              <tbody className="[&_td]:border-t [&_td]:border-chocolate-100 [&_td]:px-3 [&_td]:py-2">
                {reporte.porSucursal.map((s, i) => {
                  const parte = totalSucursales ? s.total / totalSucursales : 0;
                  const color = COLORES_SUCURSAL[i % COLORES_SUCURSAL.length]!;
                  return (
                    <tr key={s.sucursalId}>
                      <td className="font-semibold">
                        <span
                          className="mr-2 inline-block size-2.5 rounded-full"
                          style={{ background: color }}
                        />
                        {s.nombre}
                      </td>
                      <td className="cifra text-center">{s.cantidad}</td>
                      <td className="cifra text-right">{formatoSoles(s.ticketPromedio)}</td>
                      <td className="cifra text-center">{s.anuladas}</td>
                      <td className="cifra text-right font-bold">{formatoSoles(s.total)}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-chocolate-100">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${parte * 100}%`, background: color }}
                            />
                          </div>
                          <span className="cifra w-9 text-right text-[11px] font-semibold">
                            {Math.round(parte * 100)}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Seccion>
        )}

        <div className="grid grid-cols-2 gap-6">
          <Seccion numero={++n} titulo="Cobrado por método">
            {reporte.porMetodo.length === 0 ? (
              <p className="text-chocolate-500">Sin cobros en el periodo.</p>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {reporte.porMetodo.map((m) => {
                  const parte = totalMetodos ? m.total / totalMetodos : 0;
                  return (
                    <li key={m.metodo} className="flex items-center gap-2.5">
                      <IconoMetodo metodo={m.metodo} className="size-7 rounded-lg" />
                      <div className="min-w-0 flex-1">
                        <div className="flex justify-between">
                          <span className="font-medium">{textoMetodo(m.metodo)}</span>
                          <span className="cifra font-semibold">{formatoSoles(m.total)}</span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-chocolate-100">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${parte * 100}%`, background: COLOR_METODO[m.metodo] }}
                          />
                        </div>
                      </div>
                      <span className="cifra w-9 text-right text-[11px] text-chocolate-500">
                        {Math.round(parte * 100)}%
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Seccion>

          <Seccion numero={++n} titulo="Ventas por categoría">
            {reporte.porCategoria.length === 0 ? (
              <p className="text-chocolate-500">Sin ventas en el periodo.</p>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {reporte.porCategoria.map((c) => {
                  const parte = totalCategorias ? c.total / totalCategorias : 0;
                  return (
                    <li key={c.categoria}>
                      <div className="flex justify-between">
                        <span className="font-medium">
                          {c.categoria}{" "}
                          <span className="cifra text-[11px] text-chocolate-500">· {c.unidades} und.</span>
                        </span>
                        <span className="cifra font-semibold">{formatoSoles(c.total)}</span>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-chocolate-100">
                          <div
                            className="h-full rounded-full bg-cereza-500"
                            style={{ width: `${parte * 100}%` }}
                          />
                        </div>
                        <span className="cifra w-9 text-right text-[11px] text-chocolate-500">
                          {Math.round(parte * 100)}%
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Seccion>
        </div>

        <Seccion numero={++n} titulo="Productos más vendidos">
          {reporte.productos.length === 0 ? (
            <p className="text-chocolate-500">Sin productos vendidos en el periodo.</p>
          ) : (
            <table className="w-full overflow-hidden rounded-2xl text-[12.5px] ring-1 ring-chocolate-100">
              <thead className="bg-harina text-left text-[10.5px] tracking-wide text-chocolate-500 uppercase">
                <tr className="[&_th]:px-3 [&_th]:py-2 [&_th]:font-semibold">
                  <th className="w-10">#</th>
                  <th>Producto</th>
                  <th className="text-center">Unidades</th>
                  <th className="text-right">Importe</th>
                </tr>
              </thead>
              <tbody className="[&_td]:border-t [&_td]:border-chocolate-100 [&_td]:px-3 [&_td]:py-2 [&_tr:nth-child(even)]:bg-harina/50">
                {reporte.productos.map((p, i) => (
                  <tr key={p.productoId}>
                    <td>
                      <span
                        className={`cifra grid size-5 place-items-center rounded-full text-[10px] font-bold ${i === 0 ? "bg-caramelo-500 text-white" : i < 3 ? "bg-caramelo-100 text-caramelo-700" : "text-chocolate-500"}`}
                      >
                        {i + 1}
                      </span>
                    </td>
                    <td className="font-medium">{p.nombre}</td>
                    <td className="cifra text-center">{p.unidades}</td>
                    <td className="cifra text-right font-semibold">{formatoSoles(p.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Seccion>

        <Seccion numero={++n} titulo="Mermas y vencidos">
          {reporte.mermas.porProducto.length === 0 ? (
            <p className="rounded-xl bg-pistacho-100/60 px-4 py-3 text-pistacho-700">
              No se registraron pérdidas en el periodo.
            </p>
          ) : (
            <div className="rounded-2xl bg-cereza-50/60 p-4 ring-1 ring-cereza-100">
              <p className="mb-2 font-semibold text-cereza-800">
                {reporte.mermas.unidades}{" "}
                {reporte.mermas.unidades === 1 ? "unidad perdida" : "unidades perdidas"}
              </p>
              <ul className="grid grid-cols-2 gap-x-6 gap-y-1">
                {reporte.mermas.porProducto.map((m) => (
                  <li key={m.nombre} className="flex justify-between">
                    <span className="truncate">{m.nombre}</span>
                    <span className="cifra font-semibold text-cereza-700">−{m.unidades}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Seccion>

        {reporte.ventas.anuladas > 0 && (
          <p className="rounded-xl bg-harina px-4 py-3 text-xs text-chocolate-600">
            Se anularon {reporte.ventas.anuladas} {reporte.ventas.anuladas === 1 ? "venta" : "ventas"} por{" "}
            <strong className="cifra">{formatoSoles(reporte.ventas.totalAnulado)}</strong>. No se incluyen en
            las ventas netas.
          </p>
        )}
      </div>

      <footer className="flex items-center justify-between gap-3 bg-hoja-800 px-10 py-4 text-xs text-white/80">
        <span className="flex items-center gap-2">
          <Isotipo className="size-5" /> Glasé · Gestión para pastelerías
        </span>
        <span>Montos en soles · horario de Lima</span>
      </footer>
    </div>
  );
}
