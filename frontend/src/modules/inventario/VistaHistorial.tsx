"use client";

import {
  AlarmClock,
  ArrowDownToLine,
  ArrowUpFromLine,
  CalendarDays,
  ClipboardList,
  Hash,
  History,
  Layers,
  type LucideIcon,
  MapPin,
  PackageX,
  RefreshCcw,
  RotateCcw,
  Scale,
  ShoppingCart,
  UserRound,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { FotoProducto } from "@/modules/catalogo/FotoProducto";
import { Panel } from "@/shared/ui/Panel";
import { fechaLima, formatoFechaHora, formatoHora } from "@/shared/formato";
import { CifraAnimada } from "@/shared/ui/Elementos";
import { useConsulta, useDiferido } from "@/shared/hooks/useConsulta";
import { useAccionRapida } from "@/shared/layout/accionRapida";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { Boton } from "@/shared/ui/Boton";
import { Buscador } from "@/shared/ui/Buscador";
import { SelectorCompacto } from "@/shared/ui/Campos";
import {
  EstadoVacio,
  Filtros,
  Insignia,
  ListaEsqueleto,
  Paginacion,
  Seccion,
  tabla,
} from "@/shared/ui/Elementos";
import { inventarioApi, type Movimiento, TIPO_MOVIMIENTO, type TipoMovimiento } from "./api";
import { CantidadMovimiento, COLOR_MOVIMIENTO } from "./Estados";

const POR_PAGINA = 20;
type Periodo = "todo" | "hoy" | "7" | "30" | "personalizado";

/** Agrupa por día para leer el historial como un diario. */
function agruparPorDia(movimientos: Movimiento[]) {
  const formato = new Intl.DateTimeFormat("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "America/Lima",
  });
  const grupos = new Map<string, Movimiento[]>();

  for (const movimiento of movimientos) {
    const dia = formato.format(new Date(movimiento.creadoEn));
    grupos.set(dia, [...(grupos.get(dia) ?? []), movimiento]);
  }

  return [...grupos.entries()];
}

/** RF17 · Quién registró qué, cuándo y por qué, con filtros combinables (AC07). */
export function VistaHistorial() {
  const { ubicacion } = useSesion();
  const accion = useAccionRapida();

  const [tipo, setTipo] = useState<TipoMovimiento | "">("");
  const [periodo, setPeriodo] = useState<Periodo>("todo");
  const [desde, setDesde] = useState(fechaLima(-7));
  const [hasta, setHasta] = useState(fechaLima());
  const [usuarioId, setUsuarioId] = useState("");
  const [buscar, setBuscar] = useState("");
  const [pagina, setPagina] = useState(1);
  const [elegido, setElegido] = useState<Movimiento | null>(null);
  const texto = useDiferido(buscar);

  // Unidades de los últimos 30 días por tipo, para las tarjetas de arriba.
  const tendencia = useConsulta(ubicacion ? () => inventarioApi.tendencia(ubicacion.id, 30) : null, [
    ubicacion?.id,
    accion?.version,
  ]);
  const totales = useMemo(() => {
    const dias = tendencia.datos?.datos;
    if (!dias) return null;
    return dias.reduce(
      (t, d) => ({
        ingresos: t.ingresos + d.ingresos,
        salidas: t.salidas + d.mermas + d.bajas,
        ajustes: t.ajustes + d.ajustesPositivos + d.ajustesNegativos,
      }),
      { ingresos: 0, salidas: 0, ajustes: 0 },
    );
  }, [tendencia.datos]);

  const rango =
    periodo === "hoy"
      ? { desde: fechaLima(), hasta: fechaLima() }
      : periodo === "7"
        ? { desde: fechaLima(-6), hasta: fechaLima() }
        : periodo === "30"
          ? { desde: fechaLima(-29), hasta: fechaLima() }
          : periodo === "personalizado"
            ? { desde, hasta }
            : {};

  const responsables = useConsulta(() => inventarioApi.responsables(ubicacion?.id), [ubicacion?.id]);
  const movimientos = useConsulta(
    ubicacion
      ? () =>
          inventarioApi.movimientos({
            ubicacionId: ubicacion.id,
            tipo: tipo || undefined,
            usuarioId: usuarioId || undefined,
            buscar: texto || undefined,
            ...rango,
            pagina,
            porPagina: POR_PAGINA,
          })
      : null,
    [ubicacion?.id, tipo, usuarioId, texto, periodo, desde, hasta, pagina, accion?.version],
  );

  const hayFiltros = tipo || usuarioId || texto || periodo !== "todo";
  const reiniciar =
    <T,>(fijar: (valor: T) => void) =>
    (valor: T) => {
      fijar(valor);
      setPagina(1);
    };

  const lista = movimientos.datos;

  const tarjetas = [
    {
      texto: "Movimientos",
      detalle: hayFiltros ? "con los filtros" : "en total",
      valor: lista?.total,
      icono: Layers,
      estilo: "bg-chocolate-100 text-chocolate-800",
      fondo: "bg-white",
    },
    {
      texto: "Ingresos",
      detalle: "und. en 30 días",
      valor: totales?.ingresos,
      icono: ArrowDownToLine,
      estilo: "bg-white text-pistacho-700",
      fondo: "bg-pistacho-100/70",
    },
    {
      texto: "Mermas y bajas",
      detalle: "und. en 30 días",
      valor: totales?.salidas,
      icono: ArrowUpFromLine,
      estilo: "bg-white text-cereza-700",
      fondo: "bg-cereza-100/70",
    },
    {
      texto: "Ajustes",
      detalle: "und. en 30 días",
      valor: totales?.ajustes,
      icono: Scale,
      estilo: "bg-white text-arandano-600",
      fondo: "bg-arandano-100/70",
    },
  ];

  return (
    <>
      <div className="mb-4 grid grid-cols-2 gap-2.5 lg:gap-3 xl:grid-cols-4">
        {tarjetas.map((t, i) => (
          <motion.div
            key={t.texto}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: i * 0.05 }}
            className={`tarjeta flex items-center gap-3 p-3.5 sm:p-4 ${t.fondo}`}
          >
            <span className={`grid size-11 shrink-0 place-items-center rounded-2xl shadow-sm ${t.estilo}`}>
              <t.icono className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-chocolate-700">{t.texto}</p>
              <p className="cifra font-display text-2xl leading-tight font-semibold">
                {t.valor === undefined ? "—" : <CifraAnimada valor={t.valor} />}
              </p>
              <p className="truncate text-[11px] text-chocolate-500">{t.detalle}</p>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="mb-4 flex flex-col gap-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <Buscador
            valor={buscar}
            alCambiar={reiniciar(setBuscar)}
            etiqueta="Buscar producto"
            placeholder="Buscar producto"
          />
          <div className="grid grid-cols-2 gap-2 lg:flex">
            <SelectorCompacto
              etiqueta="Periodo"
              value={periodo}
              onChange={(e) => reiniciar(setPeriodo)(e.target.value as Periodo)}
              opciones={[
                { valor: "todo", texto: "Todo el historial" },
                { valor: "hoy", texto: "Hoy" },
                { valor: "7", texto: "Últimos 7 días" },
                { valor: "30", texto: "Últimos 30 días" },
                { valor: "personalizado", texto: "Elegir fechas…" },
              ]}
            />
            <SelectorCompacto
              etiqueta="Responsable"
              value={usuarioId}
              onChange={(e) => reiniciar(setUsuarioId)(e.target.value)}
              opciones={[
                { valor: "", texto: "Todo el equipo" },
                ...(responsables.datos?.datos ?? []).map((r) => ({ valor: r.id, texto: r.nombre })),
              ]}
            />
          </div>
        </div>

        {periodo === "personalizado" && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <label className="flex items-center gap-2">
              Desde
              <input
                type="date"
                value={desde}
                max={hasta}
                onChange={(e) => reiniciar(setDesde)(e.target.value)}
                className="h-10 rounded-[10px] bg-superficie px-3 ring-1 ring-chocolate-200 ring-inset"
              />
            </label>
            <label className="flex items-center gap-2">
              hasta
              <input
                type="date"
                value={hasta}
                min={desde}
                max={fechaLima()}
                onChange={(e) => reiniciar(setHasta)(e.target.value)}
                className="h-10 rounded-[10px] bg-superficie px-3 ring-1 ring-chocolate-200 ring-inset"
              />
            </label>
          </div>
        )}

        <div className="flex items-center gap-2">
          <Filtros
            id="tipo-historial"
            etiqueta="Tipo de movimiento"
            valor={tipo}
            alCambiar={reiniciar(setTipo)}
            opciones={[
              { valor: "", texto: "Todos" },
              ...(Object.keys(TIPO_MOVIMIENTO) as TipoMovimiento[]).map((clave) => ({
                valor: clave,
                texto: TIPO_MOVIMIENTO[clave],
              })),
            ]}
          />
          {hayFiltros && (
            <Boton
              variante="fantasma"
              tamano="sm"
              icono={<RotateCcw className="size-4" />}
              className="hidden lg:inline-flex"
              onClick={() => {
                setTipo("");
                setUsuarioId("");
                setBuscar("");
                setPeriodo("todo");
                setPagina(1);
              }}
            >
              Limpiar
            </Boton>
          )}
        </div>
      </div>

      <Seccion sinRelleno>
        {!lista && movimientos.cargando ? (
          <ListaEsqueleto />
        ) : !lista?.datos.length ? (
          <EstadoVacio
            icono={<History />}
            titulo={hayFiltros ? "Sin resultados" : "Sin movimientos"}
            texto={
              hayFiltros
                ? "Ningún movimiento coincide con los filtros elegidos."
                : "Cuando registres ingresos, mermas o ajustes aparecerán aquí."
            }
          />
        ) : (
          <>
            {/* Celular: agrupado por día */}
            <div className="flex flex-col lg:hidden">
              {agruparPorDia(lista.datos).map(([dia, grupo]) => (
                <section key={dia}>
                  <h3 className="sticky top-14 z-10 bg-superficie/95 px-4 py-2 font-sans text-xs font-semibold tracking-wide text-chocolate-500 uppercase backdrop-blur">
                    {dia}
                  </h3>
                  <ul className="divide-y divide-chocolate-100">
                    {grupo.map((m) => (
                      <li
                        key={m.id}
                        onClick={() => setElegido(m)}
                        className="flex cursor-pointer items-start gap-3 px-4 py-3 active:bg-harina"
                      >
                        <FotoProducto productoId={m.productoId} tieneFoto categoria="" className="size-11" />
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">{m.producto}</p>
                          <p className="text-sm text-chocolate-500">
                            {TIPO_MOVIMIENTO[m.tipo]} · {m.responsable} · {formatoHora(m.creadoEn)}
                          </p>
                          {m.motivo && <p className="mt-0.5 text-sm text-chocolate-700">«{m.motivo}»</p>}
                        </div>
                        <CantidadMovimiento cantidad={m.cantidad} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>

            {/* Escritorio: tabla numerada */}
            <div className={`hidden lg:block ${tabla.contenedor}`}>
              <table className={tabla.tabla}>
                <thead className={tabla.encabezado}>
                  <tr>
                    <th scope="col" className="w-10">
                      #
                    </th>
                    <th scope="col">Fecha</th>
                    <th scope="col">Tipo</th>
                    <th scope="col">Producto</th>
                    <th scope="col">Motivo</th>
                    <th scope="col">Responsable</th>
                    <th scope="col" className="text-right">
                      Cantidad
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {lista.datos.map((m, i) => (
                    <tr
                      key={m.id}
                      onClick={() => setElegido(m)}
                      className={`${tabla.fila} ${elegido?.id === m.id ? "bg-hoja-100/60" : ""}`}
                    >
                      <td className={tabla.numero}>{(lista.pagina - 1) * lista.porPagina + i + 1}</td>
                      <td className="cifra whitespace-nowrap text-chocolate-700">
                        {formatoFechaHora(m.creadoEn)}
                      </td>
                      <td>
                        <TipoPastilla tipo={m.tipo} />
                      </td>
                      <td>
                        <div className="flex items-center gap-3">
                          <FotoProducto
                            productoId={m.productoId}
                            tieneFoto
                            categoria=""
                            className="size-10 shadow-sm"
                          />
                          <span className="font-semibold">{m.producto}</span>
                        </div>
                      </td>
                      <td className="max-w-56 truncate text-chocolate-600">{m.motivo ?? "—"}</td>
                      <td className="text-chocolate-700">{m.responsable}</td>
                      <td className="text-right">
                        <CantidadMovimiento cantidad={m.cantidad} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Paginacion {...lista} nombre="movimientos" alCambiar={setPagina} />
          </>
        )}
      </Seccion>

      <DetalleMovimiento movimiento={elegido} alCerrar={() => setElegido(null)} />
    </>
  );
}

const ICONO_TIPO: Record<TipoMovimiento, LucideIcon> = {
  INGRESO: ArrowDownToLine,
  MERMA: ArrowUpFromLine,
  AJUSTE: RefreshCcw,
  BAJA_VENCIMIENTO: AlarmClock,
  VENTA: ShoppingCart,
  ANULACION_VENTA: PackageX,
};

/** Pastilla del tipo con su ícono y su color. */
function TipoPastilla({ tipo }: { tipo: TipoMovimiento }) {
  const Icono = ICONO_TIPO[tipo];
  const color = COLOR_MOVIMIENTO[tipo].color;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold whitespace-nowrap"
      style={{
        background: `color-mix(in srgb, ${color} 14%, white)`,
        color: `color-mix(in srgb, ${color} 80%, black)`,
      }}
    >
      <Icono className="size-3.5" strokeWidth={2.4} />
      {TIPO_MOVIMIENTO[tipo]}
    </span>
  );
}

/** Panel lateral con todo lo de un movimiento y lo último que pasó con el mismo producto. */
function DetalleMovimiento({
  movimiento,
  alCerrar,
}: {
  movimiento: Movimiento | null;
  alCerrar: () => void;
}) {
  const { ubicacion } = useSesion();
  // Se guarda el último para que el panel no quede vacío mientras se cierra.
  const [ultimo, setUltimo] = useState<Movimiento | null>(null);
  if (movimiento && movimiento !== ultimo) setUltimo(movimiento);
  const m = movimiento ?? ultimo;

  const historial = useConsulta(
    m && ubicacion
      ? () => inventarioApi.movimientos({ ubicacionId: ubicacion.id, buscar: m.producto, porPagina: 6 })
      : null,
    [m?.id, ubicacion?.id],
  );

  if (!m) return null;
  const color = COLOR_MOVIMIENTO[m.tipo].color;
  const filas: [LucideIcon, string, React.ReactNode][] = [
    [
      Hash,
      "Cantidad",
      <span
        key="c"
        className="cifra font-semibold"
        style={{ color: `color-mix(in srgb, ${color} 85%, black)` }}
      >
        {m.cantidad > 0 ? "+" : ""}
        {m.cantidad} {Math.abs(m.cantidad) === 1 ? "unidad" : "unidades"}
      </span>,
    ],
    [ClipboardList, "Motivo", m.motivo ?? "—"],
    [UserRound, "Responsable", m.responsable],
    [MapPin, "Ubicación", m.ubicacion],
    [CalendarDays, "Fecha", formatoFechaHora(m.creadoEn)],
  ];
  const otros = (historial.datos?.datos ?? []).filter((x) => x.productoId === m.productoId && x.id !== m.id);

  return (
    <Panel
      abierto={Boolean(movimiento)}
      alCerrar={alCerrar}
      titulo="Detalle del movimiento"
      subtitulo={
        <span className="flex items-center gap-2">
          <TipoPastilla tipo={m.tipo} />
          <span className="cifra text-xs text-chocolate-400">#{m.operacionId.slice(0, 8).toUpperCase()}</span>
        </span>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-4 rounded-[20px] bg-white p-3 shadow-[var(--shadow-panel)] ring-1 ring-chocolate-100">
          <FotoProducto productoId={m.productoId} tieneFoto categoria="" className="size-16" />
          <div className="min-w-0">
            <p className="truncate font-display text-xl font-semibold">{m.producto}</p>
            <p className="text-sm text-chocolate-500">{m.ubicacion}</p>
          </div>
        </div>

        <dl className="divide-y divide-chocolate-100 rounded-[20px] bg-harina/60 px-4 ring-1 ring-chocolate-100 ring-inset">
          {filas.map(([Icono, nombre, valor], i) => (
            <motion.div
              key={nombre}
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.15 + i * 0.04 }}
              className="flex items-center gap-3 py-3 text-[15px]"
            >
              <Icono className="size-[18px] text-chocolate-400" />
              <dt className="flex-1 text-chocolate-600">{nombre}</dt>
              <dd className="max-w-[60%] text-right font-medium">{valor}</dd>
            </motion.div>
          ))}
        </dl>

        <div>
          <h3 className="mb-2 text-lg font-semibold">Historial del producto</h3>
          {!historial.datos ? (
            <ListaEsqueleto filas={3} />
          ) : otros.length === 0 ? (
            <p className="text-sm text-chocolate-500">No hay otros movimientos recientes de este producto.</p>
          ) : (
            <ol className="relative ml-3 border-l-2 border-dashed border-chocolate-200 pl-5">
              {otros.slice(0, 4).map((x) => {
                const Icono = ICONO_TIPO[x.tipo];
                const c = COLOR_MOVIMIENTO[x.tipo].color;
                return (
                  <li key={x.id} className="relative pb-4 last:pb-0">
                    <span
                      className="absolute top-0 -left-[33px] grid size-7 place-items-center rounded-full ring-4 ring-white"
                      style={{ background: `color-mix(in srgb, ${c} 16%, white)`, color: c }}
                    >
                      <Icono className="size-3.5" />
                    </span>
                    <p className="text-sm font-semibold">
                      {TIPO_MOVIMIENTO[x.tipo]}: {x.cantidad > 0 ? "+" : ""}
                      {x.cantidad} und.
                    </p>
                    <p className="text-xs text-chocolate-500">
                      {formatoFechaHora(x.creadoEn)} · {x.responsable}
                    </p>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </Panel>
  );
}
