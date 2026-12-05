"use client";

import {
  CalendarDays,
  ChevronRight,
  Clock,
  CreditCard,
  FileSpreadsheet,
  ReceiptText,
  Search,
  Store,
  UserRound,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { fechaLima, formatoSoles } from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { EstadoVacio, Filtros, ListaEsqueleto, Paginacion, Seccion, tabla } from "@/shared/ui/Elementos";
import { CampoFecha, SelectorConIcono } from "@/shared/ui/CamposFiltro";
import { IconoMetodo } from "@/shared/ui/MetodosPago";
import { METODOS, type MetodoPago, textoMetodo } from "../caja/api";
import { plataformaApi } from "../plataforma/api";
import { type VentaResumen, ventasApi } from "./api";
import { DetalleVenta, EstadoVenta } from "./DetalleVenta";

type Estado = "TODAS" | "CONFIRMADA" | "ANULADA";

const fecha = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "America/Lima",
});
const hora = new Intl.DateTimeFormat("es-PE", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Lima",
});

/** RF10 y RF15 · Historial de ventas con filtros, su detalle y la anulación con motivo. */
export function PantallaVentas() {
  const { puede } = useSesion();
  const [estado, setEstado] = useState<Estado>("TODAS");
  const [texto, setTexto] = useState("");
  const [buscar, setBuscar] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [sucursalId, setSucursalId] = useState("");
  const [usuarioId, setUsuarioId] = useState("");
  const [metodo, setMetodo] = useState<MetodoPago | "">("");
  const [pagina, setPagina] = useState(1);
  const [version, setVersion] = useState(0);
  const [elegida, setElegida] = useState<string | null>(null);

  // La búsqueda espera a que dejes de escribir.
  useEffect(() => {
    const espera = setTimeout(() => {
      setBuscar(texto.trim());
      setPagina(1);
    }, 300);
    return () => clearTimeout(espera);
  }, [texto]);

  // El empleado solo recibe sus sucursales; con una sola, el filtro no hace falta.
  const sucursales = useConsulta(() => plataformaApi.sucursales(), []);
  const listaSucursales = sucursales.datos?.datos ?? [];
  const variasSucursales = listaSucursales.length > 1;
  const cajeros = useConsulta(() => ventasApi.cajeros(sucursalId || undefined), [sucursalId]);
  const filtro = {
    sucursalId: sucursalId || undefined,
    estado: estado === "TODAS" ? undefined : estado,
    buscar: buscar || undefined,
    desde: desde || undefined,
    hasta: hasta || undefined,
    usuarioId: usuarioId || undefined,
    metodo: metodo || undefined,
  } as const;
  const ventas = useConsulta(
    () => ventasApi.listar({ ...filtro, pagina }),
    [estado, buscar, desde, hasta, sucursalId, usuarioId, metodo, pagina, version],
  );

  const hayFiltros = Boolean(texto || desde || hasta || sucursalId || usuarioId || metodo);
  const cambiar =
    <T,>(asignar: (v: T) => void) =>
    (v: T) => {
      asignar(v);
      setPagina(1);
    };

  function limpiar() {
    setTexto("");
    setBuscar("");
    setDesde("");
    setHasta("");
    setSucursalId("");
    setUsuarioId("");
    setMetodo("");
    setPagina(1);
  }

  return (
    <>
      {/* Banda superior con foto, como en Inicio, Inventario y Vender. */}
      <section className="inicio-cabecera -mx-4 -mt-5 mb-6 sm:-mx-6 lg:-mx-10 lg:-mt-9">
        <motion.div
          className="mx-auto max-w-[1320px] px-4 pt-6 pb-7 sm:px-6 lg:px-10 lg:pt-9 lg:pb-10"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <div className="flex items-center gap-3">
            <ReceiptText className="size-7 text-cereza-500 lg:size-8" strokeWidth={1.8} />
            <h1 className="font-display text-[32px] leading-tight font-semibold tracking-[-0.04em] lg:text-[44px]">
              Ventas
            </h1>
          </div>
          <p className="mt-1 text-sm text-chocolate-600 lg:text-[15px]">
            Cada venta con su número, quién atendió, cómo pagaron y su estado.
          </p>
        </motion.div>
      </section>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Filtros
          id="estado-venta"
          etiqueta="Estado"
          valor={estado}
          alCambiar={cambiar(setEstado)}
          opciones={[
            { valor: "TODAS", texto: "Todas" },
            { valor: "CONFIRMADA", texto: "Cobradas" },
            { valor: "ANULADA", texto: "Anuladas" },
          ]}
        />
        <a
          href={ventasApi.urlExcel(filtro)}
          download
          className="presionable inline-flex h-11 items-center gap-2.5 rounded-2xl bg-hoja-800 pr-5 pl-2 text-[15px] font-semibold text-crema shadow-[0_12px_26px_-14px_rgb(27_70_54/0.9)] hover:bg-hoja-700"
          title={
            hayFiltros || estado !== "TODAS"
              ? "Exporta solo las ventas que ves con los filtros"
              : "Exporta todas las ventas"
          }
        >
          <span className="grid size-8 place-items-center rounded-xl bg-white/15">
            <FileSpreadsheet className="size-[18px]" />
          </span>
          Exportar Excel
          {(hayFiltros || estado !== "TODAS") && (
            <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs font-medium">con filtros</span>
          )}
        </a>
      </div>

      {/* Barra de filtros */}
      <div
        className={`mb-4 grid grid-cols-1 gap-2.5 rounded-2xl bg-superficie p-3 shadow-[0_12px_30px_-24px_rgb(60_30_10/0.45)] ring-1 ring-chocolate-100 sm:grid-cols-2 lg:grid-cols-3 ${variasSucursales ? "2xl:grid-cols-[minmax(0,1.4fr)_repeat(5,minmax(0,1fr))_auto]" : "2xl:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,1fr))_auto]"}`}
      >
        <label className="relative sm:col-span-2 lg:col-span-1">
          <span className="sr-only">Buscar por número o por quién atendió</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-chocolate-400" />
          <input
            type="search"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Buscar por N.º o por quién atendió…"
            maxLength={60}
            className="h-10 w-full rounded-[10px] bg-superficie pr-3 pl-9 text-sm ring-1 ring-chocolate-200 ring-inset placeholder:text-chocolate-400 focus:ring-2 focus:ring-cereza-500 focus:outline-none"
          />
        </label>

        <CampoFecha
          etiqueta="Desde"
          valor={desde}
          maximo={hasta || fechaLima()}
          alCambiar={cambiar(setDesde)}
        />
        <CampoFecha
          etiqueta="Hasta"
          valor={hasta}
          minimo={desde || undefined}
          maximo={fechaLima()}
          alCambiar={cambiar(setHasta)}
        />

        {variasSucursales && (
          <SelectorConIcono
            etiqueta="Sucursal"
            icono={<Store className="size-4" />}
            valor={sucursalId}
            alCambiar={cambiar((v: string) => {
              setSucursalId(v);
              // Quien atendió en otra sucursal podría no aparecer en la nueva lista.
              setUsuarioId("");
            })}
            opciones={[
              { valor: "", texto: "Todas las sucursales" },
              ...listaSucursales.map((s) => ({ valor: s.id, texto: s.nombre })),
            ]}
          />
        )}

        <SelectorConIcono
          etiqueta="Personal"
          icono={<UserRound className="size-4" />}
          valor={usuarioId}
          alCambiar={cambiar(setUsuarioId)}
          opciones={[
            { valor: "", texto: "Todo el personal" },
            ...(cajeros.datos?.datos ?? []).map((c) => ({ valor: c.id, texto: c.nombre })),
          ]}
        />

        <SelectorConIcono
          etiqueta="Método de pago"
          icono={
            metodo ? (
              <IconoMetodo metodo={metodo} className="size-5 rounded-md" />
            ) : (
              <CreditCard className="size-4" />
            )
          }
          valor={metodo}
          alCambiar={cambiar((v: string) => setMetodo(v as MetodoPago | ""))}
          opciones={[{ valor: "", texto: "Todos los métodos" }, ...METODOS]}
        />

        <button
          type="button"
          onClick={limpiar}
          disabled={!hayFiltros}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] px-3 text-sm font-semibold text-cereza-700 transition-colors hover:bg-cereza-50 disabled:invisible"
        >
          <X className="size-4" /> Limpiar
        </button>
      </div>

      <Seccion sinRelleno>
        {!ventas.datos ? (
          <div className="p-6">
            <ListaEsqueleto />
          </div>
        ) : ventas.datos.total === 0 ? (
          <EstadoVacio
            icono={<ReceiptText />}
            titulo={hayFiltros || estado !== "TODAS" ? "No hay ventas con esos filtros" : "Sin ventas"}
            texto={
              hayFiltros || estado !== "TODAS"
                ? "Prueba con otras fechas, otra persona u otro método de pago."
                : "Las ventas que cobres aparecerán aquí."
            }
          />
        ) : (
          <>
            {/* Escritorio: tabla. Toda la fila abre el detalle. */}
            <div className={`${tabla.contenedor} hidden md:block`}>
              <table className={tabla.tabla}>
                <thead className={tabla.encabezado}>
                  <tr>
                    <th>N.º</th>
                    <th>Fecha y hora</th>
                    <th>Sucursal / caja</th>
                    <th>Atendió</th>
                    <th>Pago</th>
                    <th className="text-right">Total</th>
                    <th className="text-center">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {ventas.datos.datos.map((venta) => (
                    <FilaVenta
                      key={venta.id}
                      venta={venta}
                      elegida={elegida === venta.id}
                      alAbrir={() => setElegida(venta.id)}
                    />
                  ))}
                </tbody>
              </table>
            </div>

            {/* Celular: tarjetas. */}
            <ul className="flex flex-col divide-y divide-chocolate-100 md:hidden">
              {ventas.datos.datos.map((venta) => (
                <li key={venta.id}>
                  <button
                    type="button"
                    onClick={() => setElegida(venta.id)}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-harina"
                  >
                    <span className="cifra grid size-10 shrink-0 place-items-center rounded-xl bg-harina font-semibold">
                      {venta.numero}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="truncate font-semibold">{venta.cajero}</span>
                        <EstadoVenta anulada={venta.estado === "ANULADA"} />
                      </span>
                      <span className="cifra block truncate text-xs text-chocolate-500">
                        {fecha.format(new Date(venta.creadaEn))} · {hora.format(new Date(venta.creadaEn))} ·{" "}
                        {venta.caja}
                      </span>
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <span
                        className={`cifra font-semibold ${venta.estado === "ANULADA" ? "text-chocolate-400 line-through" : ""}`}
                      >
                        {formatoSoles(venta.total)}
                      </span>
                      <span className="flex -space-x-1.5">
                        {venta.metodos.map((m) => (
                          <IconoMetodo key={m} metodo={m} className="size-5 rounded-md ring-2 ring-white" />
                        ))}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            <Paginacion {...ventas.datos} alCambiar={setPagina} nombre="ventas" />
          </>
        )}
      </Seccion>

      <DetalleVenta
        id={elegida}
        puedeAnular={puede("ventas.anular")}
        alCerrar={() => setElegida(null)}
        alAnular={() => setVersion((v) => v + 1)}
      />
    </>
  );
}

function FilaVenta({
  venta,
  elegida,
  alAbrir,
}: {
  venta: VentaResumen;
  elegida: boolean;
  alAbrir: () => void;
}) {
  const anulada = venta.estado === "ANULADA";
  const instante = new Date(venta.creadaEn);

  return (
    <tr
      className={`${tabla.fila} ${elegida ? "bg-cereza-50/60" : ""}`}
      onClick={alAbrir}
      tabIndex={0}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), alAbrir())}
      aria-label={`Ver detalle de la venta ${venta.numero}`}
    >
      <td className="cifra text-base font-semibold">{venta.numero}</td>
      <td className="cifra text-sm">
        <span className="flex items-center gap-1.5 font-medium">
          <CalendarDays className="size-3.5 text-cereza-500" /> {fecha.format(instante)}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-chocolate-500">
          <Clock className="size-3.5 text-cereza-500" /> {hora.format(instante)}
        </span>
      </td>
      <td className="text-sm">
        <span className="flex items-center gap-2">
          <Store className="size-4 shrink-0 text-cereza-500" />
          <span>
            <span className="block font-medium">{venta.sucursal}</span>
            <span className="text-chocolate-500">{venta.caja}</span>
          </span>
        </span>
      </td>
      <td className="text-sm">
        <span className="flex items-center gap-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-cereza-50 text-cereza-600">
            <UserRound className="size-3.5" />
          </span>
          {venta.cajero}
        </span>
      </td>
      <td className="text-sm">
        <span className="flex items-center gap-2">
          <span className="flex -space-x-1.5">
            {venta.metodos.map((m) => (
              <IconoMetodo key={m} metodo={m} className="size-7 rounded-lg ring-2 ring-white" />
            ))}
          </span>
          {venta.metodos.map(textoMetodo).join(" + ")}
        </span>
      </td>
      <td
        className={`cifra text-right text-base font-semibold ${anulada ? "text-chocolate-400 line-through" : ""}`}
      >
        {formatoSoles(venta.total)}
      </td>
      <td>
        <span className="flex items-center justify-center gap-2">
          <EstadoVenta anulada={anulada} />
          <ChevronRight className="size-4 text-chocolate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-chocolate-500" />
        </span>
      </td>
    </tr>
  );
}
