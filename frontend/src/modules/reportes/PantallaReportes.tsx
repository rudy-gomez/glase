"use client";

import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Ban,
  BarChart3,
  CalendarDays,
  ChevronDown,
  Crown,
  FileText,
  LineChart as IconoLinea,
  PackageX,
  ReceiptText,
  ShoppingBag,
  Sparkles,
  Store,
  Tags,
  Wallet,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { fechaLima, formatoFecha, formatoFechaLarga, formatoSoles, variacion } from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { CifraAnimada, EstadoVacio, Esqueleto } from "@/shared/ui/Elementos";
import { CajaTooltip, COLOR, ejeTexto } from "@/shared/ui/graficos";
import { GraficoMetodos, IconoMetodo } from "@/shared/ui/MetodosPago";
import { textoMetodo } from "../caja/api";
import { estiloPara, FotoProducto } from "../catalogo/FotoProducto";
import { plataformaApi } from "../plataforma/api";
import { ventasApi } from "../ventas/api";
import { EstadoVenta } from "../ventas/DetalleVenta";
import { type Reporte, reportesApi } from "./api";
import { COLORES_SUCURSAL, etiquetaDia } from "./comun";
import { ReportePdf } from "./ReportePdf";

type Atajo = "hoy" | "ayer" | "7" | "30" | "mes" | "mesPasado" | "personalizado";

const primerDiaDelMes = () => `${fechaLima().slice(0, 8)}01`;
const finMesPasado = () => {
  const d = new Date(`${primerDiaDelMes()}T12:00:00Z`);
  d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
};

const ATAJOS: { valor: Atajo; texto: string; rango?: () => { desde: string; hasta: string } }[] = [
  { valor: "hoy", texto: "Hoy", rango: () => ({ desde: fechaLima(), hasta: fechaLima() }) },
  { valor: "ayer", texto: "Ayer", rango: () => ({ desde: fechaLima(-1), hasta: fechaLima(-1) }) },
  { valor: "7", texto: "Últimos 7 días", rango: () => ({ desde: fechaLima(-6), hasta: fechaLima() }) },
  { valor: "30", texto: "Últimos 30 días", rango: () => ({ desde: fechaLima(-29), hasta: fechaLima() }) },
  { valor: "mes", texto: "Este mes", rango: () => ({ desde: primerDiaDelMes(), hasta: fechaLima() }) },
  {
    valor: "mesPasado",
    texto: "Mes pasado",
    rango: () => ({ desde: `${finMesPasado().slice(0, 8)}01`, hasta: finMesPasado() }),
  },
  { valor: "personalizado", texto: "Elegir fechas…" },
];

/** RF13 · Ventas, cobros, categorías, mermas y comparativa de sucursales por periodo. */
export function PantallaReportes() {
  const { usuario } = useSesion();
  const [atajo, setAtajo] = useState<Atajo>("7");
  const [rango, setRango] = useState(ATAJOS[2]!.rango!());
  const [sucursalId, setSucursalId] = useState("");
  const [verPdf, setVerPdf] = useState(false);
  const sucursales = useConsulta(() => plataformaApi.sucursales(), []);

  const filtro = { ...rango, sucursalId: sucursalId || undefined };
  const reporte = useConsulta(() => reportesApi.resumen(filtro), [rango.desde, rango.hasta, sucursalId]);
  const ultimas = useConsulta(
    () => ventasApi.listar({ ...filtro, pagina: 1, porPagina: 6 }),
    [rango.desde, rango.hasta, sucursalId],
  );

  const elegirAtajo = (valor: Atajo) => {
    setAtajo(valor);
    const rangoNuevo = ATAJOS.find((a) => a.valor === valor)?.rango;
    if (rangoNuevo) setRango(rangoNuevo());
  };

  const nombreSucursal = sucursalId
    ? (sucursales.datos?.datos.find((s) => s.id === sucursalId)?.nombre ?? "Sucursal")
    : "Todas las sucursales";

  return (
    <>
      {/* Banda superior con foto */}
      <section className="inicio-cabecera -mx-4 -mt-5 mb-5 sm:-mx-6 lg:-mx-10 lg:-mt-9">
        <motion.div
          className="mx-auto max-w-[1320px] px-4 pt-6 pb-7 sm:px-6 lg:px-10 lg:pt-9 lg:pb-10"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <div className="flex items-center gap-3">
            <Sparkles className="size-7 text-cereza-500 lg:size-8" strokeWidth={1.8} />
            <h1 className="font-display text-[32px] leading-tight font-semibold tracking-[-0.04em] lg:text-[44px]">
              Reportes
            </h1>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <p className="mt-1 text-sm text-chocolate-600 lg:text-[15px]">
              Analiza tus ventas, productos, métodos de pago y sucursales.
            </p>
            <div className="flex shrink-0 gap-2.5">
              <button
                type="button"
                onClick={() => setVerPdf(true)}
                disabled={!reporte.datos}
                className="presionable inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-hoja-800 px-5 font-semibold text-crema shadow-[0_12px_26px_-14px_rgb(27_70_54/0.9)] hover:bg-hoja-700 disabled:opacity-50"
              >
                <FileText className="size-5" /> Generar reporte PDF
              </button>
            </div>
          </div>
        </motion.div>
      </section>

      {/* Barra de filtros y acciones */}
      <div className="mb-5 rounded-[22px] bg-superficie p-3 shadow-[0_14px_34px_-26px_rgb(60_30_10/0.5)] ring-1 ring-chocolate-100">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <SelectorTarjeta
            etiqueta="Periodo"
            icono={<CalendarDays />}
            valor={atajo}
            alCambiar={(v) => elegirAtajo(v as Atajo)}
            opciones={ATAJOS.map((a) => ({ valor: a.valor, texto: a.texto }))}
          />
          <SelectorTarjeta
            etiqueta="Sucursal"
            icono={<Store />}
            valor={sucursalId}
            alCambiar={setSucursalId}
            opciones={[
              { valor: "", texto: "Todas las sucursales" },
              ...(sucursales.datos?.datos ?? []).map((s) => ({ valor: s.id, texto: s.nombre })),
            ]}
          />
          <FechaTarjeta
            etiqueta="Desde"
            valor={rango.desde}
            maximo={rango.hasta}
            alCambiar={(desde) => {
              setAtajo("personalizado");
              setRango((r) => ({ ...r, desde }));
            }}
          />
          <FechaTarjeta
            etiqueta="Hasta"
            valor={rango.hasta}
            minimo={rango.desde}
            maximo={fechaLima()}
            alCambiar={(hasta) => {
              setAtajo("personalizado");
              setRango((r) => ({ ...r, hasta }));
            }}
          />
        </div>
      </div>

      {reporte.error ? (
        <div className="tarjeta">
          <EstadoVacio
            icono={<BarChart3 />}
            titulo="No se pudo cargar el reporte"
            texto={reporte.error.message}
          />
        </div>
      ) : !reporte.datos ? (
        <div className="grid gap-4 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Esqueleto key={i} className="h-28 rounded-[var(--radius-panel)]" />
          ))}
        </div>
      ) : (
        <ContenidoReporte
          reporte={reporte.datos}
          mostrarComparativa={!sucursalId}
          ultimas={ultimas.datos?.datos ?? null}
        />
      )}

      <ReportePdf
        abierto={verPdf && !!reporte.datos}
        alCerrar={() => setVerPdf(false)}
        reporte={reporte.datos ?? null}
        negocio={usuario?.negocio?.nombre ?? "Glasé"}
        sucursal={nombreSucursal}
        conComparativa={!sucursalId}
      />
    </>
  );
}

function SelectorTarjeta({
  etiqueta,
  icono,
  valor,
  opciones,
  alCambiar,
}: {
  etiqueta: string;
  icono: ReactNode;
  valor: string;
  opciones: { valor: string; texto: string }[];
  alCambiar: (v: string) => void;
}) {
  return (
    <label className="relative flex h-14 min-w-0 items-center gap-3 rounded-2xl bg-white px-3.5 ring-1 ring-chocolate-100 focus-within:ring-2 focus-within:ring-cereza-500 hover:ring-chocolate-200">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-cereza-50 text-cereza-600 [&>svg]:size-[18px]">
        {icono}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-medium text-chocolate-500">{etiqueta}</span>
        <select
          value={valor}
          onChange={(e) => alCambiar(e.target.value)}
          className="w-full appearance-none truncate bg-transparent pr-6 text-[15px] font-semibold text-chocolate-900 focus:outline-none"
        >
          {opciones.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.texto}
            </option>
          ))}
        </select>
      </span>
      <ChevronDown className="pointer-events-none absolute right-3.5 size-4 text-chocolate-500" />
    </label>
  );
}

function FechaTarjeta({
  etiqueta,
  valor,
  minimo,
  maximo,
  alCambiar,
}: {
  etiqueta: string;
  valor: string;
  minimo?: string;
  maximo?: string;
  alCambiar: (v: string) => void;
}) {
  return (
    <label className="flex h-14 min-w-0 items-center gap-3 rounded-2xl bg-white px-3.5 ring-1 ring-chocolate-100 focus-within:ring-2 focus-within:ring-cereza-500 hover:ring-chocolate-200">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-cereza-50 text-cereza-600">
        <CalendarDays className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-medium text-chocolate-500">{etiqueta}</span>
        <input
          type="date"
          value={valor}
          min={minimo}
          max={maximo}
          onChange={(e) => e.target.value && alCambiar(e.target.value)}
          className="cifra w-full bg-transparent text-[15px] font-semibold text-chocolate-900 focus:outline-none"
        />
      </span>
    </label>
  );
}

/** Píldora con la variación contra el periodo anterior. */
export function Variacion({
  actual,
  anterior,
  invertir = false,
}: {
  actual: number;
  anterior: number;
  invertir?: boolean;
}) {
  const cambio = variacion(actual, anterior);
  if (cambio === null)
    return (
      <span className="inline-flex items-center rounded-full bg-pistacho-100 px-2 py-0.5 text-xs font-semibold text-pistacho-700">
        Nuevo
      </span>
    );
  const bueno = invertir ? cambio <= 0 : cambio >= 0;
  const Icono = cambio >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={`cifra inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold ${
        cambio === 0
          ? "bg-chocolate-100 text-chocolate-600"
          : bueno
            ? "bg-pistacho-100 text-pistacho-700"
            : "bg-cereza-50 text-cereza-700"
      }`}
    >
      {cambio !== 0 && <Icono className="size-3.5" />}
      {cambio > 0 ? "+" : ""}
      {cambio}%
    </span>
  );
}

function Tarjeta({
  titulo,
  descripcion,
  icono,
  accion,
  children,
  className = "",
}: {
  titulo: string;
  descripcion?: string;
  icono: ReactNode;
  accion?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-[22px] bg-superficie p-5 shadow-[0_14px_34px_-26px_rgb(60_30_10/0.5)] ring-1 ring-chocolate-100 ${className}`}
    >
      <header className="mb-4 flex items-start gap-3">
        <span className="mt-0.5 text-cereza-500 [&>svg]:size-5">{icono}</span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg leading-tight font-semibold">{titulo}</h2>
          {descripcion && <p className="mt-0.5 text-xs text-chocolate-500">{descripcion}</p>}
        </div>
        {accion}
      </header>
      {children}
    </section>
  );
}

function ContenidoReporte({
  reporte,
  mostrarComparativa,
  ultimas,
}: {
  reporte: Reporte;
  mostrarComparativa: boolean;
  ultimas: import("../ventas/api").VentaResumen[] | null;
}) {
  const reducir = useReducedMotion();
  const maximoProducto = Math.max(1, ...reporte.productos.map((p) => p.unidades));
  const maximoMerma = Math.max(1, ...reporte.mermas.porProducto.map((m) => m.unidades));
  const totalCategorias = reporte.porCategoria.reduce((s, c) => s + c.total, 0);
  const filas = reporte.porDia.map((dia) => ({ ...dia, etiqueta: etiquetaDia(dia.fecha) }));
  const mejorDia = reporte.porDia.reduce<(typeof reporte.porDia)[number] | null>(
    (mejor, dia) => (!mejor || dia.total > mejor.total ? dia : mejor),
    null,
  );
  const comparar = mostrarComparativa && reporte.porSucursal.length > 1;

  const indicadores = [
    {
      nombre: "Ventas netas",
      valor: reporte.ventas.total,
      anterior: reporte.anterior.total,
      formato: formatoSoles,
      icono: Wallet,
      estilo: "bg-pistacho-100 text-pistacho-700",
      detalle:
        mejorDia && mejorDia.total > 0 ? `Mejor día: ${formatoFecha(mejorDia.fecha)}` : "Sin ventas aún",
    },
    {
      nombre: "Ventas",
      valor: reporte.ventas.cantidad,
      anterior: reporte.anterior.cantidad,
      formato: (n: number) => String(Math.round(n)),
      icono: ShoppingBag,
      estilo: "bg-caramelo-100 text-caramelo-700",
      detalle: `${reporte.porDia.length} ${reporte.porDia.length === 1 ? "día" : "días"} en el periodo`,
    },
    {
      nombre: "Ticket promedio",
      valor: reporte.ventas.ticketPromedio,
      anterior: reporte.anterior.ticketPromedio,
      formato: formatoSoles,
      icono: ReceiptText,
      estilo: "bg-cereza-100 text-cereza-700",
      detalle: "Lo que gasta un cliente por compra",
    },
    {
      nombre: "Anuladas",
      valor: reporte.ventas.anuladas,
      anterior: reporte.anterior.anuladas,
      formato: (n: number) => String(Math.round(n)),
      icono: Ban,
      estilo: "bg-arandano-100 text-arandano-600",
      detalle: `${formatoSoles(reporte.ventas.totalAnulado)} devueltos`,
      invertir: true,
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {indicadores.map((ind, i) => (
          <motion.div
            key={ind.nombre}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: i * 0.06, ease: [0.23, 1, 0.32, 1] }}
            className="rounded-[22px] bg-superficie p-4 shadow-[0_14px_34px_-26px_rgb(60_30_10/0.5)] ring-1 ring-chocolate-100 lg:p-5"
          >
            <div className="flex items-center gap-3">
              <span className={`grid size-11 shrink-0 place-items-center rounded-full ${ind.estilo}`}>
                <ind.icono className="size-5" />
              </span>
              <p className="min-w-0 flex-1 text-sm leading-tight font-medium text-chocolate-600">
                {ind.nombre}
              </p>
            </div>
            <p className="cifra mt-3 font-display text-[30px] leading-none font-bold">
              <CifraAnimada valor={ind.valor} formato={ind.formato} />
            </p>
            <div className="mt-2 flex items-center gap-2">
              <Variacion actual={ind.valor} anterior={ind.anterior} invertir={ind.invertir} />
              <p className="min-w-0 truncate text-xs text-chocolate-500">{ind.detalle}</p>
            </div>
          </motion.div>
        ))}
      </section>
      <p className="-mt-2 text-xs text-chocolate-500">
        Variación frente al periodo anterior: {formatoFecha(reporte.anterior.desde)} –{" "}
        {formatoFecha(reporte.anterior.hasta)}.
      </p>

      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr_1fr]">
        <Tarjeta
          titulo="Ventas por día"
          descripcion="Ventas confirmadas, en horario de Lima."
          icono={<BarChart3 />}
        >
          <div className="h-[250px] w-full">
            <ResponsiveContainer>
              <AreaChart data={filas} margin={{ top: 10, right: 8, bottom: 0, left: 2 }}>
                <defs>
                  <linearGradient id="relleno-ventas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLOR.cereza} stopOpacity={0.32} />
                    <stop offset="100%" stopColor={COLOR.cereza} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={COLOR.rejilla} strokeDasharray="3 4" />
                <XAxis dataKey="etiqueta" tick={ejeTexto} tickLine={false} axisLine={false} minTickGap={16} />
                <YAxis
                  tick={ejeTexto}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tickFormatter={(v) => `S/ ${v}`}
                />
                <Tooltip
                  cursor={{ stroke: COLOR.cereza, strokeDasharray: "3 3" }}
                  content={({ active, payload }) => {
                    const dia = payload?.[0]?.payload as (typeof filas)[number] | undefined;
                    if (!active || !dia) return null;
                    return (
                      <CajaTooltip
                        titulo={formatoFechaLarga(dia.fecha)}
                        filas={[
                          { color: COLOR.cereza, nombre: "Vendido", valor: formatoSoles(dia.total) },
                          { color: COLOR.pistacho, nombre: "Ventas", valor: dia.cantidad },
                        ]}
                      />
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  stroke={COLOR.cereza}
                  strokeWidth={2.5}
                  fill="url(#relleno-ventas)"
                  dot={{ r: 3, fill: "#fff", stroke: COLOR.cereza, strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: COLOR.cereza, stroke: "#fff", strokeWidth: 2 }}
                  isAnimationActive={!reducir}
                  animationDuration={900}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Tarjeta>

        <Tarjeta
          titulo="Cobrado por método"
          descripcion="Neto: cobros − vuelto − devoluciones."
          icono={<Wallet />}
        >
          {reporte.porMetodo.length === 0 ? (
            <EstadoVacio
              compacto
              icono={<Wallet />}
              titulo="Sin cobros"
              texto="No hay cobros en el periodo."
            />
          ) : (
            <GraficoMetodos datos={reporte.porMetodo} />
          )}
        </Tarjeta>

        <Tarjeta
          titulo="Ventas por categoría"
          descripcion="Importe vendido por cada categoría."
          icono={<Tags />}
        >
          {reporte.porCategoria.length === 0 ? (
            <EstadoVacio compacto icono={<Tags />} titulo="Sin ventas" texto="No hay ventas en el periodo." />
          ) : (
            <ul className="flex flex-col gap-3.5">
              {reporte.porCategoria.map((c, i) => {
                const estilo = estiloPara(c.categoria);
                const parte = totalCategorias ? c.total / totalCategorias : 0;
                return (
                  <motion.li
                    key={c.categoria}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className="flex items-center gap-3"
                  >
                    <span
                      className={`grid size-9 shrink-0 place-items-center rounded-xl ${estilo.fondo} ${estilo.color}`}
                    >
                      <estilo.icono className="size-[18px]" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate font-semibold">{c.categoria}</span>
                        <span className="cifra font-semibold">{formatoSoles(c.total)}</span>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-chocolate-100">
                          <motion.div
                            className="h-full rounded-full bg-cereza-500"
                            initial={{ width: 0 }}
                            animate={{ width: `${parte * 100}%` }}
                            transition={{ duration: 0.8, delay: 0.1 + i * 0.05 }}
                          />
                        </div>
                        <span className="cifra w-9 text-right text-xs text-chocolate-500">
                          {Math.round(parte * 100)}%
                        </span>
                      </div>
                    </div>
                  </motion.li>
                );
              })}
            </ul>
          )}
        </Tarjeta>
      </div>

      {comparar && <ComparativaSucursales reporte={reporte} />}

      <div className="grid gap-5 xl:grid-cols-[1.2fr_1.6fr]">
        <Tarjeta titulo="Más vendidos" descripcion="Por unidades vendidas." icono={<Crown />}>
          {reporte.productos.length === 0 ? (
            <EstadoVacio
              compacto
              icono={<ShoppingBag />}
              titulo="Sin ventas"
              texto="No hay productos vendidos."
            />
          ) : (
            <ol className="flex flex-col gap-3">
              {reporte.productos.slice(0, 6).map((producto, i) => (
                <motion.li
                  key={producto.productoId}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: i * 0.04 }}
                  className="flex items-center gap-3"
                >
                  <span
                    className={`cifra grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                      i === 0
                        ? "bg-caramelo-500 text-white"
                        : i < 3
                          ? "bg-caramelo-100 text-caramelo-700"
                          : "bg-chocolate-100 text-chocolate-500"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <FotoProducto productoId={producto.productoId} tieneFoto categoria="" className="size-12" />
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-3 text-[14px]">
                      <span className="truncate font-semibold">{producto.nombre}</span>
                      <span className="cifra shrink-0 font-semibold">{producto.unidades} und.</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-chocolate-100">
                        <motion.div
                          className="h-full rounded-full bg-pistacho-500"
                          initial={{ width: 0 }}
                          animate={{ width: `${(producto.unidades / maximoProducto) * 100}%` }}
                          transition={{ duration: 0.8, delay: 0.1 + i * 0.05 }}
                        />
                      </div>
                      <span className="cifra text-xs text-chocolate-500">{formatoSoles(producto.total)}</span>
                    </div>
                  </div>
                </motion.li>
              ))}
            </ol>
          )}
        </Tarjeta>

        <Tarjeta
          titulo="Últimas ventas"
          descripcion="Registros recientes del periodo."
          icono={<ReceiptText />}
          accion={
            <Link
              href="/ventas"
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold text-cereza-700 ring-1 ring-cereza-200 hover:bg-cereza-50"
            >
              Ver todas <ArrowRight className="size-4" />
            </Link>
          }
        >
          {!ultimas ? (
            <Esqueleto className="h-40 rounded-2xl" />
          ) : ultimas.length === 0 ? (
            <EstadoVacio
              compacto
              icono={<ReceiptText />}
              titulo="Sin ventas"
              texto="No hay ventas en el periodo."
            />
          ) : (
            <div className="-mx-2 overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="text-left text-[11px] tracking-wide text-chocolate-500 uppercase [&_th]:px-2 [&_th]:pb-2 [&_th]:font-semibold">
                    <th>N.º</th>
                    <th>Fecha y hora</th>
                    <th>Atendió</th>
                    <th>Método</th>
                    <th className="text-right">Total</th>
                    <th className="text-center">Estado</th>
                  </tr>
                </thead>
                <tbody className="[&_td]:border-t [&_td]:border-chocolate-100 [&_td]:px-2 [&_td]:py-2.5">
                  {ultimas.map((v) => (
                    <tr key={v.id}>
                      <td className="cifra font-semibold">{v.numero}</td>
                      <td className="cifra text-chocolate-600">
                        {formatoFecha(
                          new Date(v.creadaEn).toLocaleDateString("en-CA", { timeZone: "America/Lima" }),
                        )}
                        ,{" "}
                        {new Date(v.creadaEn).toLocaleTimeString("es-PE", {
                          hour: "2-digit",
                          minute: "2-digit",
                          timeZone: "America/Lima",
                        })}
                      </td>
                      <td>{v.cajero}</td>
                      <td>
                        <span className="flex items-center gap-2">
                          <IconoMetodo metodo={v.metodos[0] ?? "OTRO"} className="size-6 rounded-md" />
                          {v.metodos.map(textoMetodo).join(" + ")}
                        </span>
                      </td>
                      <td
                        className={`cifra text-right font-semibold ${v.estado === "ANULADA" ? "text-chocolate-400 line-through" : ""}`}
                      >
                        {formatoSoles(v.total)}
                      </td>
                      <td className="text-center">
                        <EstadoVenta anulada={v.estado === "ANULADA"} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Tarjeta>
      </div>

      <Tarjeta
        titulo="Mermas"
        descripcion={`${reporte.mermas.unidades} ${reporte.mermas.unidades === 1 ? "unidad perdida" : "unidades perdidas"} en el periodo (mermas y vencidos).`}
        icono={<PackageX />}
      >
        {reporte.mermas.porProducto.length === 0 ? (
          <EstadoVacio
            compacto
            icono={<PackageX />}
            titulo="Sin mermas"
            texto="No se registraron pérdidas. ¡Bien!"
          />
        ) : (
          <ol className="grid gap-x-8 gap-y-3 md:grid-cols-2">
            {reporte.mermas.porProducto.map((merma) => (
              <li key={merma.nombre} className="min-w-0">
                <div className="flex justify-between gap-3 text-[14px]">
                  <span className="truncate">{merma.nombre}</span>
                  <span className="cifra font-semibold text-cereza-700">−{merma.unidades}</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-cereza-50">
                  <div
                    className="h-full rounded-full bg-cereza-500 transition-[width] duration-700"
                    style={{ width: `${(merma.unidades / maximoMerma) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ol>
        )}
      </Tarjeta>
    </div>
  );
}

/** Comparativa entre sucursales: ranking con participación y la venta de cada una por día. */
function ComparativaSucursales({ reporte }: { reporte: Reporte }) {
  const reducir = useReducedMotion();
  const total = reporte.porSucursal.reduce((s, x) => s + x.total, 0);
  const lider = reporte.porSucursal[0];
  const filas = reporte.porDia.map((dia, i) => ({
    etiqueta: etiquetaDia(dia.fecha),
    fecha: dia.fecha,
    ...Object.fromEntries(reporte.porSucursal.map((s) => [s.sucursalId, s.porDia[i] ?? 0])),
  }));

  return (
    <Tarjeta
      titulo="Comparativa entre sucursales"
      descripcion="Cuánto vendió cada sucursal en el mismo periodo."
      icono={<IconoLinea />}
      accion={
        lider && lider.total > 0 ? (
          <span className="hidden items-center gap-1.5 rounded-full bg-caramelo-100 px-3 py-1 text-xs font-semibold text-caramelo-700 sm:inline-flex">
            <Crown className="size-3.5" /> {lider.nombre} lidera
          </span>
        ) : undefined
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <ul className="flex flex-col gap-3">
          {reporte.porSucursal.map((s, i) => {
            const parte = total ? s.total / total : 0;
            const color = COLORES_SUCURSAL[i % COLORES_SUCURSAL.length]!;
            return (
              <motion.li
                key={s.sucursalId}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06 }}
                className="rounded-2xl bg-white p-3.5 ring-1 ring-chocolate-100"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="cifra grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold text-white"
                    style={{ background: color }}
                  >
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{s.nombre}</p>
                    <p className="cifra text-xs text-chocolate-500">
                      {s.cantidad} {s.cantidad === 1 ? "venta" : "ventas"} · ticket{" "}
                      {formatoSoles(s.ticketPromedio)}
                      {s.anuladas > 0 && ` · ${s.anuladas} anulada${s.anuladas === 1 ? "" : "s"}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="cifra font-display text-lg leading-tight font-bold">
                      {formatoSoles(s.total)}
                    </p>
                    <p className="cifra text-xs font-semibold" style={{ color }}>
                      {Math.round(parte * 100)}% del total
                    </p>
                  </div>
                </div>
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-chocolate-100">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: color }}
                    initial={{ width: 0 }}
                    animate={{ width: `${parte * 100}%` }}
                    transition={{ duration: 0.9, delay: 0.15 + i * 0.06 }}
                  />
                </div>
              </motion.li>
            );
          })}
        </ul>

        <div className="h-[280px] min-w-0">
          <ResponsiveContainer>
            <LineChart data={filas} margin={{ top: 10, right: 8, bottom: 0, left: 2 }}>
              <CartesianGrid vertical={false} stroke={COLOR.rejilla} strokeDasharray="3 4" />
              <XAxis dataKey="etiqueta" tick={ejeTexto} tickLine={false} axisLine={false} minTickGap={16} />
              <YAxis
                tick={ejeTexto}
                tickLine={false}
                axisLine={false}
                width={56}
                tickFormatter={(v) => `S/ ${v}`}
              />
              <Tooltip
                content={({ active, payload }) => {
                  const fila = payload?.[0]?.payload as (typeof filas)[number] | undefined;
                  if (!active || !fila) return null;
                  return (
                    <CajaTooltip
                      titulo={formatoFechaLarga(fila.fecha)}
                      filas={reporte.porSucursal.map((s, i) => ({
                        color: COLORES_SUCURSAL[i % COLORES_SUCURSAL.length]!,
                        nombre: s.nombre,
                        valor: formatoSoles(Number((fila as Record<string, unknown>)[s.sucursalId] ?? 0)),
                      }))}
                    />
                  );
                }}
              />
              {reporte.porSucursal.map((s, i) => (
                <Line
                  key={s.sucursalId}
                  type="monotone"
                  dataKey={s.sucursalId}
                  name={s.nombre}
                  stroke={COLORES_SUCURSAL[i % COLORES_SUCURSAL.length]}
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }}
                  isAnimationActive={!reducir}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
          <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1">
            {reporte.porSucursal.map((s, i) => (
              <span
                key={s.sucursalId}
                className="inline-flex items-center gap-1.5 text-xs text-chocolate-600"
              >
                <span
                  className="size-2.5 rounded-full"
                  style={{ background: COLORES_SUCURSAL[i % COLORES_SUCURSAL.length] }}
                />
                {s.nombre}
              </span>
            ))}
          </div>
        </div>
      </div>
    </Tarjeta>
  );
}
