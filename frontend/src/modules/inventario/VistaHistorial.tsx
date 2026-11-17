"use client";

import { History, RotateCcw } from "lucide-react";
import { useState } from "react";
import { fechaLima, formatoFechaHora, formatoHora } from "@/shared/formato";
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
  const texto = useDiferido(buscar);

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

  return (
    <>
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
                      <li key={m.id} className="flex items-start gap-3 px-4 py-3">
                        <span
                          className="mt-1.5 size-2.5 shrink-0 rounded-full"
                          style={{ background: COLOR_MOVIMIENTO[m.tipo].color }}
                        />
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
                    <tr key={m.id} className={`${tabla.fila} cursor-default`}>
                      <td className={tabla.numero}>{(lista.pagina - 1) * lista.porPagina + i + 1}</td>
                      <td className="cifra whitespace-nowrap text-chocolate-700">
                        {formatoFechaHora(m.creadoEn)}
                      </td>
                      <td>
                        <Insignia tono={COLOR_MOVIMIENTO[m.tipo].tono}>{TIPO_MOVIMIENTO[m.tipo]}</Insignia>
                      </td>
                      <td className="font-medium">{m.producto}</td>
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
    </>
  );
}
