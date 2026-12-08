"use client";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Banknote,
  CalendarClock,
  ChevronRight,
  Clock,
  Coins,
  Receipt,
  Store,
  FileText,
  Landmark,
  LockKeyhole,
  PiggyBank,
  Scale,
  ShoppingBag,
  UserRound,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { formatoFechaHora, formatoHora, formatoSoles } from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { AlcanceSucursal, useSucursalConsultada } from "@/shared/ui/AlcanceSucursal";
import { Boton } from "@/shared/ui/Boton";
import { EstadoVacio, Insignia, ListaEsqueleto, Paginacion, Seccion, tabla } from "@/shared/ui/Elementos";
import { Isotipo } from "@/shared/ui/Logo";
import { COLOR_METODO, GraficoMetodos, IconoMetodo } from "@/shared/ui/MetodosPago";
import { Panel } from "@/shared/ui/Panel";
import { VisorDocumento } from "@/shared/ui/VisorDocumento";
import { cajaApi, type MovimientoCaja, type SesionCaja, textoMetodo } from "./api";

/** Neto cobrado por método (cobros menos devoluciones), solo los que tienen monto. */
const cobradoPorMetodo = (s: SesionCaja) =>
  s.porMetodo.map((m) => ({ metodo: m.metodo, total: m.cobros - m.devoluciones })).filter((m) => m.total > 0);

const totalCobrado = (s: SesionCaja) => cobradoPorMetodo(s).reduce((suma, m) => suma + m.total, 0);

function duracion(desde: string, hasta: string | null) {
  const minutos = Math.max(
    0,
    Math.round((new Date(hasta ?? Date.now()).getTime() - new Date(desde).getTime()) / 60000),
  );
  const h = Math.floor(minutos / 60);
  return h > 0 ? `${h} h ${minutos % 60} min` : `${minutos} min`;
}

/** Diferencia del arqueo en palabras: cuadra, sobra o falta. */
function Diferencia({ valor }: { valor: number | null }) {
  if (valor === null) return <span className="text-chocolate-400">—</span>;
  if (valor === 0) return <Insignia tono="exito">Cuadra</Insignia>;
  return (
    <Insignia tono={valor > 0 ? "info" : "alerta"}>
      {valor > 0 ? "Sobra " : "Falta "}
      {formatoSoles(Math.abs(valor))}
    </Insignia>
  );
}

const TITULO_MOVIMIENTO: Record<MovimientoCaja["tipo"], string> = {
  COBRO: "Cobro",
  VUELTO: "Vuelto",
  RETIRO: "Retiro de efectivo",
  ENTREGA: "Entrega de efectivo",
  DEVOLUCION: "Devolución",
};

// ─────────────────────────────── Tabla ───────────────────────────────

/**
 * Historial de sesiones de caja. Tocar una fila abre su resumen al costado;
 * el botón PDF abre el reporte del turno, listo para imprimir o guardar.
 */
export function SesionesNegocio({ version }: { version: number }) {
  const [pagina, setPagina] = useState(1);
  const [elegida, setElegida] = useState<SesionCaja | null>(null);
  const [resumenAbierto, setResumenAbierto] = useState(false);
  const [reporte, setReporte] = useState<SesionCaja | null>(null);
  // Las sesiones de la sucursal elegida arriba, o de todas si se pide.
  const [todas, setTodas] = useState(false);
  const sucursalId = useSucursalConsultada(todas);
  const sesiones = useConsulta(() => cajaApi.sesiones({ pagina, sucursalId }), [pagina, sucursalId, version]);

  const abrirResumen = (s: SesionCaja) => {
    setElegida(s);
    setResumenAbierto(true);
  };

  return (
    <>
      <div className="mb-4">
        <AlcanceSucursal
          todas={todas}
          alCambiar={(valor) => {
            setTodas(valor);
            setPagina(1);
          }}
        />
      </div>
      <Seccion sinRelleno>
        {!sesiones.datos ? (
          <div className="p-6">
            <ListaEsqueleto />
          </div>
        ) : sesiones.datos.total === 0 ? (
          <EstadoVacio
            icono={<Landmark />}
            titulo="Aún no hay sesiones"
            texto="Cuando abras y cierres una caja, aparecerá aquí."
          />
        ) : (
          <>
            <p className="flex items-center gap-2 px-6 pt-5 pb-1 text-sm text-chocolate-500">
              <FileText className="size-4" /> Toca una sesión para ver su resumen, o el botón PDF para su
              reporte.
            </p>

            {/* Escritorio: tabla */}
            <div className={`hidden md:block ${tabla.contenedor}`}>
              <table className={tabla.tabla}>
                <thead className={tabla.encabezado}>
                  <tr>
                    <th className="w-10">N.º</th>
                    <th>Caja</th>
                    <th>Responsable</th>
                    <th>Apertura</th>
                    <th>Cierre</th>
                    <th className="text-right">Cobrado</th>
                    <th className="text-right">Diferencia</th>
                    <th className="text-center">Estado</th>
                    <th className="text-center">Reporte</th>
                  </tr>
                </thead>
                <tbody>
                  {sesiones.datos.datos.map((sesion, i) => (
                    <tr
                      key={sesion.id}
                      onClick={() => abrirResumen(sesion)}
                      className={`${tabla.fila} ${
                        elegida?.id === sesion.id && resumenAbierto
                          ? "bg-cereza-50/70"
                          : sesion.estado === "ABIERTA"
                            ? "bg-pistacho-100/35 shadow-[inset_4px_0_0_var(--color-pistacho-500)]"
                            : ""
                      }`}
                    >
                      <td className={tabla.numero}>
                        {(sesiones.datos!.pagina - 1) * sesiones.datos!.porPagina + i + 1}
                      </td>
                      <td>
                        <div className="flex items-center gap-3">
                          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-cereza-50 text-cereza-600">
                            <Landmark className="size-[18px]" />
                          </span>
                          <span>
                            <span className="block font-semibold">{sesion.caja.nombre}</span>
                            <span className="block text-sm text-chocolate-500">{sesion.sucursal.nombre}</span>
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className="inline-flex items-center gap-1.5 text-chocolate-700">
                          <UserRound className="size-4 text-chocolate-400" />
                          {sesion.responsable.nombre}
                        </span>
                      </td>
                      <td className="cifra text-sm">{formatoFechaHora(sesion.abiertaEn)}</td>
                      <td className="cifra text-sm">
                        {sesion.cerradaEn ? formatoFechaHora(sesion.cerradaEn) : "—"}
                      </td>
                      <td className="cifra text-right font-semibold">{formatoSoles(totalCobrado(sesion))}</td>
                      <td className="text-right">
                        <Diferencia valor={sesion.estado === "ABIERTA" ? null : sesion.diferencia} />
                      </td>
                      <td className="text-center">
                        <EstadoSesion abierta={sesion.estado === "ABIERTA"} />
                      </td>
                      <td className="text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setReporte(sesion);
                          }}
                          className="presionable inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[13px] font-semibold text-cereza-700 shadow-sm ring-1 ring-cereza-200 ring-inset hover:bg-cereza-50"
                          aria-label={`Ver reporte PDF de ${sesion.caja.nombre}`}
                        >
                          <FileText className="size-4" /> PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Celular: tarjetas */}
            <ul className="flex flex-col gap-2 p-3 md:hidden">
              {sesiones.datos.datos.map((sesion) => (
                <li key={sesion.id}>
                  <div className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-chocolate-100">
                    <button
                      type="button"
                      onClick={() => abrirResumen(sesion)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-cereza-50 text-cereza-600">
                        <Landmark className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">
                          {sesion.caja.nombre} · {sesion.sucursal.nombre}
                        </span>
                        <span className="block text-xs text-chocolate-500">
                          {formatoFechaHora(sesion.abiertaEn)} · {sesion.responsable.nombre}
                        </span>
                      </span>
                      <span className="cifra font-semibold">{formatoSoles(totalCobrado(sesion))}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setReporte(sesion)}
                      aria-label="Ver reporte PDF"
                      className="grid size-9 place-items-center rounded-lg text-cereza-700 ring-1 ring-cereza-200"
                    >
                      <FileText className="size-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <Paginacion {...sesiones.datos} alCambiar={setPagina} nombre="sesiones" />
          </>
        )}
      </Seccion>

      <ResumenSesion
        sesion={elegida}
        abierto={resumenAbierto}
        alCerrar={() => setResumenAbierto(false)}
        alVerReporte={(s) => {
          setResumenAbierto(false);
          setReporte(s);
        }}
      />
      <ReporteSesion sesion={reporte} alCerrar={() => setReporte(null)} />
    </>
  );
}

// ─────────────────────────────── Estado ───────────────────────────────

/** Estado de la sesión: "Abierta" con un punto que late, para que se note que está en curso. */
export function EstadoSesion({ abierta, grande = false }: { abierta: boolean; grande?: boolean }) {
  const tamano = grande ? "px-3.5 py-1.5 text-sm" : "px-2.5 py-1 text-[12.5px]";
  return abierta ? (
    <span
      className={`inline-flex items-center gap-2 rounded-full bg-pistacho-100 font-semibold whitespace-nowrap text-pistacho-700 ring-1 ring-pistacho-500/30 ${tamano}`}
    >
      <span className="relative flex size-2.5">
        <span className="no-imprimir absolute inline-flex size-full animate-ping rounded-full bg-pistacho-500 opacity-70" />
        <span className="relative inline-flex size-2.5 rounded-full bg-pistacho-500" />
      </span>
      Abierta
    </span>
  ) : (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-chocolate-100 font-semibold whitespace-nowrap text-chocolate-600 ${tamano}`}
    >
      <LockKeyhole className="size-3.5" />
      Cerrada
    </span>
  );
}

// ─────────────────────────────── Resumen (panel lateral) ───────────────────────────────

const SOMBRA_TARJETA = "shadow-[0_10px_24px_-20px_rgb(60_30_10/0.5)] ring-1 ring-chocolate-100";

function ResumenSesion({
  sesion,
  abierto,
  alCerrar,
  alVerReporte,
}: {
  sesion: SesionCaja | null;
  abierto: boolean;
  alCerrar: () => void;
  alVerReporte: (s: SesionCaja) => void;
}) {
  const detalle = useConsulta(sesion && abierto ? () => cajaApi.detalle(sesion.id) : null, [
    sesion?.id,
    abierto,
  ]);
  if (!sesion) return null;

  const enCurso = sesion.estado === "ABIERTA";
  const cobrado = totalCobrado(sesion);
  const clave = (detalle.datos?.movimientos ?? []).filter((m) => m.tipo === "RETIRO" || m.tipo === "ENTREGA");
  const cifras = [
    { texto: "Ventas", valor: String(sesion.ventas), icono: Receipt, tono: "bg-cereza-50 text-cereza-600" },
    {
      texto: "Ticket promedio",
      valor: formatoSoles(sesion.ventas ? cobrado / sesion.ventas : 0),
      icono: ShoppingBag,
      tono: "bg-caramelo-100 text-caramelo-700",
    },
    {
      texto: "Fondo inicial",
      valor: formatoSoles(sesion.fondoInicial),
      icono: PiggyBank,
      tono: "bg-pistacho-100 text-pistacho-700",
    },
    {
      texto: "Vuelto dado",
      valor: formatoSoles(sesion.vuelto),
      icono: Coins,
      tono: "bg-caramelo-100 text-caramelo-700",
    },
    {
      texto: "Retiros",
      valor: formatoSoles(sesion.retiros),
      icono: ArrowDownToLine,
      tono: "bg-arandano-100 text-arandano-600",
    },
    {
      texto: "Efectivo esperado",
      valor: formatoSoles(sesion.efectivoEsperado),
      icono: Banknote,
      tono: "bg-pistacho-100 text-pistacho-700",
    },
  ];

  return (
    <Panel
      abierto={abierto}
      alCerrar={alCerrar}
      ancho="lg"
      titulo="Resumen de la sesión"
      subtitulo="Lo que pasó en este turno de caja."
      pie={
        <Boton
          ancho
          tamano="lg"
          variante="oscuro"
          icono={<FileText className="size-5" />}
          onClick={() => alVerReporte(sesion)}
        >
          Ver reporte PDF
        </Boton>
      }
    >
      <div className="flex flex-col gap-4">
        {/* Portada: caja, responsable, estado y total */}
        <section
          className={`relative overflow-hidden rounded-3xl p-5 ring-1 shadow-[0_18px_40px_-28px_rgb(60_30_10/0.45)] ${
            enCurso
              ? "bg-gradient-to-br from-pistacho-100 via-white to-white ring-pistacho-500/25"
              : "bg-gradient-to-br from-cereza-50 via-white to-white ring-chocolate-100"
          }`}
        >
          <div className="flex items-start gap-4">
            <span
              className={`grid size-14 shrink-0 place-items-center rounded-2xl bg-white shadow-sm ${enCurso ? "text-pistacho-600" : "text-cereza-600"}`}
            >
              <Landmark className="size-7" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-[22px] leading-tight font-semibold">{sesion.caja.nombre}</h3>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-chocolate-600">
                <span className="inline-flex items-center gap-1">
                  <Store className="size-3.5" /> {sesion.sucursal.nombre}
                </span>
                <span className="inline-flex items-center gap-1">
                  <UserRound className="size-3.5" /> {sesion.responsable.nombre}
                </span>
              </p>
            </div>
            <EstadoSesion abierta={enCurso} grande />
          </div>

          <dl className="mt-5 grid grid-cols-3 gap-2">
            {[
              { t: "Apertura", v: formatoFechaHora(sesion.abiertaEn), i: CalendarClock },
              {
                t: "Cierre",
                v: sesion.cerradaEn ? formatoFechaHora(sesion.cerradaEn) : "En curso",
                i: LockKeyhole,
              },
              { t: "Duración", v: duracion(sesion.abiertaEn, sesion.cerradaEn), i: Clock },
            ].map(({ t, v, i: Icono }) => (
              <div key={t} className="rounded-2xl bg-white/85 px-3 py-2.5 ring-1 ring-chocolate-100">
                <dt className="flex items-center gap-1 text-[11px] font-medium text-chocolate-500">
                  <Icono className="size-3.5" /> {t}
                </dt>
                <dd className="cifra mt-0.5 text-sm font-semibold">{v}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-4 flex items-end justify-between gap-3 border-t border-chocolate-100 pt-4">
            <div>
              <p className="text-xs font-medium text-chocolate-500">Total cobrado en el turno</p>
              <p className="cifra font-display text-[34px] leading-none font-bold">{formatoSoles(cobrado)}</p>
            </div>
            {enCurso && (
              <p className="text-right text-xs font-medium text-pistacho-700">
                La caja sigue abierta:
                <br />
                las cifras pueden cambiar.
              </p>
            )}
          </div>
        </section>

        {/* Cifras */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {cifras.map(({ texto, valor, icono: Icono, tono }, i) => (
            <motion.div
              key={texto}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 + i * 0.04, duration: 0.3 }}
              className={`rounded-2xl bg-white p-3.5 ${SOMBRA_TARJETA}`}
            >
              <span className={`grid size-9 place-items-center rounded-xl ${tono}`}>
                <Icono className="size-[18px]" />
              </span>
              <p className="mt-2.5 text-xs text-chocolate-500">{texto}</p>
              <p className="cifra font-display text-lg leading-tight font-semibold">{valor}</p>
            </motion.div>
          ))}
        </div>

        {/* Arqueo */}
        {!enCurso && (
          <section
            className={`flex items-center gap-4 rounded-2xl p-4 ring-1 ring-inset ${
              sesion.diferencia === 0
                ? "bg-pistacho-100/70 text-pistacho-700 ring-pistacho-500/25"
                : "bg-cereza-50 text-cereza-700 ring-cereza-200"
            }`}
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white shadow-sm">
              <Scale className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {sesion.diferencia === 0
                  ? "La caja cuadró"
                  : (sesion.diferencia ?? 0) > 0
                    ? "Sobró efectivo al cerrar"
                    : "Faltó efectivo al cerrar"}
              </p>
              <p className="text-xs opacity-80">
                Esperado {formatoSoles(sesion.efectivoEsperado)} · Contado{" "}
                {formatoSoles(sesion.efectivoContado ?? 0)}
              </p>
            </div>
            <span className="cifra font-display text-2xl font-bold">
              {formatoSoles(Math.abs(sesion.diferencia ?? 0))}
            </span>
          </section>
        )}

        {/* Métodos */}
        <section className={`rounded-2xl bg-white p-4 ${SOMBRA_TARJETA}`}>
          <h3 className="font-sans text-base font-semibold">Cobrado por método de pago</h3>
          <p className="mb-3 text-xs text-chocolate-500">Cuánto entró por cada medio en este turno.</p>
          {cobradoPorMetodo(sesion).length === 0 ? (
            <p className="text-sm text-chocolate-500">Sin cobros en esta sesión.</p>
          ) : (
            <GraficoMetodos datos={cobradoPorMetodo(sesion)} />
          )}
        </section>

        {/* Momentos clave */}
        <section className={`rounded-2xl bg-white p-4 ${SOMBRA_TARJETA}`}>
          <h3 className="mb-3 font-sans text-base font-semibold">Momentos clave</h3>
          <ol className="relative flex flex-col gap-3.5 before:absolute before:top-3 before:bottom-3 before:left-[17px] before:w-0.5 before:rounded-full before:bg-chocolate-100">
            <Momento
              hora={formatoHora(sesion.abiertaEn)}
              icono={<PiggyBank className="size-4" />}
              tono="bg-pistacho-100 text-pistacho-700"
              titulo="Apertura de caja"
              detalle={`Fondo inicial: ${formatoSoles(sesion.fondoInicial)}`}
            />
            {clave.map((m) => (
              <Momento
                key={m.id}
                hora={formatoHora(m.creadoEn)}
                icono={
                  m.tipo === "RETIRO" ? (
                    <ArrowDownToLine className="size-4" />
                  ) : (
                    <ArrowUpFromLine className="size-4" />
                  )
                }
                tono="bg-arandano-100 text-arandano-600"
                titulo={TITULO_MOVIMIENTO[m.tipo]}
                detalle={`${formatoSoles(Math.abs(m.importe))}${m.motivo ? ` · ${m.motivo}` : ""}${m.receptor ? ` · ${m.receptor}` : ""}`}
              />
            ))}
            {sesion.cerradaEn ? (
              <Momento
                hora={formatoHora(sesion.cerradaEn)}
                icono={<LockKeyhole className="size-4" />}
                tono="bg-chocolate-100 text-chocolate-700"
                titulo="Cierre de caja"
                detalle={`Contado: ${formatoSoles(sesion.efectivoContado ?? 0)}`}
              />
            ) : (
              <Momento
                hora="Ahora"
                icono={<Clock className="size-4" />}
                tono="bg-pistacho-100 text-pistacho-700"
                titulo="Caja en curso"
                detalle={`Abierta hace ${duracion(sesion.abiertaEn, null)}`}
              />
            )}
          </ol>
          {!detalle.datos && <p className="mt-2 text-xs text-chocolate-400">Cargando movimientos…</p>}
        </section>
      </div>
    </Panel>
  );
}

function Momento({
  hora,
  icono,
  tono,
  titulo,
  detalle,
}: {
  hora: string;
  icono: React.ReactNode;
  tono: string;
  titulo: string;
  detalle: string;
}) {
  return (
    <li className="relative flex items-center gap-3">
      <span
        className={`relative grid size-9 shrink-0 place-items-center rounded-full ring-4 ring-white ${tono}`}
      >
        {icono}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{titulo}</p>
        <p className="truncate text-xs text-chocolate-500">{detalle}</p>
      </div>
      <span className="cifra rounded-full bg-harina px-2 py-0.5 text-xs font-medium text-chocolate-600">
        {hora}
      </span>
    </li>
  );
}

// ─────────────────────────────── Reporte (vista previa PDF) ───────────────────────────────

type CobroMetodo = { metodo: SesionCaja["porMetodo"][number]["metodo"]; total: number };

/** Dona en SVG puro: se imprime nítida en el PDF. */
function DonaReporte({ datos, total }: { datos: CobroMetodo[]; total: number }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  let acumulado = 0;
  return (
    <div className="relative size-32 shrink-0">
      <svg viewBox="0 0 110 110" className="size-full -rotate-90">
        <circle cx="55" cy="55" r={r} fill="none" stroke="#efeae1" strokeWidth="14" />
        {datos.map((d) => {
          const largo = total ? (d.total / total) * c : 0;
          const inicio = acumulado;
          acumulado += largo;
          return (
            <circle
              key={d.metodo}
              cx="55"
              cy="55"
              r={r}
              fill="none"
              stroke={COLOR_METODO[d.metodo]}
              strokeWidth="14"
              strokeDasharray={`${Math.max(0, largo - (datos.length > 1 ? 1.5 : 0))} ${c}`}
              strokeDashoffset={-inicio}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="text-[10px] text-chocolate-500">Total</p>
          <p className="cifra font-display text-[15px] leading-tight font-bold">{formatoSoles(total)}</p>
        </div>
      </div>
    </div>
  );
}

function TituloSeccion({ icono, children }: { icono: React.ReactNode; children: React.ReactNode }) {
  return (
    <h3 className="mb-3 flex items-center gap-2 font-sans text-[15px] font-semibold text-chocolate-900">
      <span className="grid size-7 place-items-center rounded-lg bg-cereza-50 text-cereza-600">{icono}</span>
      {children}
    </h3>
  );
}

/**
 * Vista previa del reporte del turno como una hoja A4. "Imprimir o guardar PDF"
 * usa el diálogo del navegador, donde se elige "Guardar como PDF".
 */
function ReporteSesion({ sesion, alCerrar }: { sesion: SesionCaja | null; alCerrar: () => void }) {
  const detalle = useConsulta(sesion ? () => cajaApi.detalle(sesion.id) : null, [sesion?.id]);

  const movimientos = detalle.datos?.movimientos ?? [];

  return (
    <VisorDocumento
      abierto={sesion !== null}
      alCerrar={alCerrar}
      titulo="Reporte de caja"
      subtitulo={
        sesion
          ? `${sesion.caja.nombre} · ${sesion.sucursal.nombre} · ${formatoFechaHora(sesion.abiertaEn)}`
          : undefined
      }
      icono={<FileText />}
    >
      {sesion && (
        <>
          {/* Portada */}
          <header className="relative overflow-hidden bg-[radial-gradient(120%_140%_at_100%_0%,#fbe3d3_0%,#fdf3ec_38%,#ffffff_70%)] px-8 pt-8 pb-6 sm:px-10">
            <svg
              viewBox="0 0 120 120"
              className="pointer-events-none absolute top-16 right-10 hidden size-28 text-cereza-500/20 sm:block"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M32 64h56l-7 36H39z" />
              <path d="M44 64l3 36M60 64v36M76 64l-3 36" />
              <path d="M28 64c-5-13 6-24 16-20 2-13 19-19 29-9 10-6 23 2 19 15 8 4 6 13-4 14" />
              <circle cx="62" cy="26" r="5" />
            </svg>

            <div className="relative flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <Isotipo className="size-12" />
                <div>
                  <p className="font-display text-[26px] leading-none font-semibold">Glasé</p>
                  <p className="mt-1 text-[11px] font-semibold tracking-[0.18em] text-cereza-700 uppercase">
                    Reporte de caja
                  </p>
                </div>
              </div>
              <div className="relative flex flex-col items-end gap-1.5">
                <EstadoSesion abierta={sesion.estado === "ABIERTA"} />
                <p className="cifra text-[11px] text-chocolate-500">
                  Sesión #{sesion.id.slice(0, 8).toUpperCase()}
                </p>
              </div>
            </div>

            <h2 className="relative mt-6 text-[30px] leading-tight font-semibold">
              {sesion.caja.nombre} · {sesion.sucursal.nombre}
            </h2>
            <p className="relative text-sm text-chocolate-600">
              Resumen del turno, cobros por método y arqueo de efectivo.
            </p>

            <dl className="relative mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-chocolate-100 ring-1 ring-chocolate-100 sm:grid-cols-4">
              {[
                { t: "Responsable", v: sesion.responsable.nombre, i: UserRound },
                { t: "Apertura", v: formatoFechaHora(sesion.abiertaEn), i: CalendarClock },
                {
                  t: "Cierre",
                  v: sesion.cerradaEn ? formatoFechaHora(sesion.cerradaEn) : "En curso",
                  i: LockKeyhole,
                },
                { t: "Duración", v: duracion(sesion.abiertaEn, sesion.cerradaEn), i: Clock },
              ].map(({ t, v, i: Icono }) => (
                <div key={t} className="flex items-center gap-2.5 bg-white px-3.5 py-3">
                  <Icono className="size-4 shrink-0 text-cereza-600" />
                  <div className="min-w-0">
                    <dt className="text-[10.5px] text-chocolate-500">{t}</dt>
                    <dd className="cifra truncate text-[13px] font-semibold">{v}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </header>

          <div className="flex flex-col gap-5 px-8 pt-2 pb-8 sm:px-10">
            {/* Cifras principales */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { t: "Total cobrado", v: formatoSoles(totalCobrado(sesion)), destacado: true },
                { t: "Ventas", v: String(sesion.ventas) },
                {
                  t: "Ticket promedio",
                  v: formatoSoles(sesion.ventas ? totalCobrado(sesion) / sesion.ventas : 0),
                },
                { t: "Efectivo esperado", v: formatoSoles(sesion.efectivoEsperado) },
              ].map(({ t, v, destacado }) => (
                <div
                  key={t}
                  className={`rounded-2xl px-4 py-3.5 ${destacado ? "bg-hoja-800 text-white" : "bg-harina ring-1 ring-chocolate-100"}`}
                >
                  <p
                    className={`text-[11px] font-medium ${destacado ? "text-white/70" : "text-chocolate-500"}`}
                  >
                    {t}
                  </p>
                  <p className="cifra mt-0.5 font-display text-[22px] leading-tight font-bold">{v}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              {/* Resumen del turno */}
              <section className="rounded-2xl p-5 ring-1 ring-chocolate-100">
                <TituloSeccion icono={<Receipt className="size-4" />}>Efectivo del turno</TituloSeccion>
                <dl className="text-sm">
                  {[
                    ["Fondo inicial", sesion.fondoInicial, "+"],
                    [
                      "Cobros en efectivo",
                      cobradoPorMetodo(sesion).find((m) => m.metodo === "EFECTIVO")?.total ?? 0,
                      "+",
                    ],
                    ["Vuelto entregado", sesion.vuelto, "−"],
                    ["Retiros", sesion.retiros, "−"],
                  ].map(([t, v, signo]) => (
                    <div
                      key={t as string}
                      className="flex items-center justify-between border-b border-dashed border-chocolate-100 py-2"
                    >
                      <dt className="flex items-center gap-2 text-chocolate-600">
                        <span
                          className={`grid size-5 place-items-center rounded-full text-[11px] font-bold ${signo === "+" ? "bg-pistacho-100 text-pistacho-700" : "bg-cereza-50 text-cereza-700"}`}
                        >
                          {signo}
                        </span>
                        {t}
                      </dt>
                      <dd className="cifra font-semibold">{formatoSoles(v as number)}</dd>
                    </div>
                  ))}
                  <div className="mt-2 flex items-center justify-between rounded-xl bg-harina px-3 py-2.5">
                    <dt className="font-semibold">Efectivo esperado</dt>
                    <dd className="cifra font-display text-lg font-bold">
                      {formatoSoles(sesion.efectivoEsperado)}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Métodos */}
              <section className="rounded-2xl p-5 ring-1 ring-chocolate-100">
                <TituloSeccion icono={<Banknote className="size-4" />}>Métodos de pago</TituloSeccion>
                {cobradoPorMetodo(sesion).length === 0 ? (
                  <p className="text-sm text-chocolate-500">Sin cobros en este turno.</p>
                ) : (
                  <div className="flex items-center gap-4">
                    <DonaReporte datos={cobradoPorMetodo(sesion)} total={totalCobrado(sesion)} />
                    <ul className="flex min-w-0 flex-1 flex-col gap-2 text-sm">
                      {cobradoPorMetodo(sesion).map((m) => (
                        <li key={m.metodo} className="flex items-center gap-2.5">
                          <IconoMetodo metodo={m.metodo} className="size-7 rounded-lg" />
                          <span className="min-w-0 flex-1">
                            <span className="block leading-tight font-medium">{textoMetodo(m.metodo)}</span>
                            <span className="cifra block text-[11px] text-chocolate-500">
                              {Math.round((m.total / totalCobrado(sesion)) * 100)}% del total
                            </span>
                          </span>
                          <span className="cifra font-semibold whitespace-nowrap">
                            {formatoSoles(m.total)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            </div>

            {/* Arqueo */}
            <section
              className={`rounded-2xl p-5 ring-1 ${
                sesion.diferencia === null
                  ? "bg-harina ring-chocolate-100"
                  : sesion.diferencia === 0
                    ? "bg-pistacho-100/60 ring-pistacho-500/20"
                    : "bg-cereza-50 ring-cereza-200"
              }`}
            >
              <TituloSeccion icono={<Scale className="size-4" />}>Arqueo de cierre</TituloSeccion>
              <div className="grid grid-cols-3 items-center gap-3 text-center">
                <div>
                  <p className="text-xs text-chocolate-500">Efectivo esperado</p>
                  <p className="cifra font-display text-2xl font-bold">
                    {formatoSoles(sesion.efectivoEsperado)}
                  </p>
                </div>
                <div className="border-x border-chocolate-200/70">
                  <p className="text-xs text-chocolate-500">Efectivo contado</p>
                  <p className="cifra font-display text-2xl font-bold">
                    {sesion.efectivoContado === null ? "—" : formatoSoles(sesion.efectivoContado)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-chocolate-500">Diferencia</p>
                  {sesion.diferencia === null ? (
                    <p className="mt-1 text-sm font-medium text-chocolate-500">Caja aún abierta</p>
                  ) : (
                    <p
                      className={`cifra mt-1 inline-flex rounded-full bg-white px-3 py-1 font-display text-xl font-bold ${
                        sesion.diferencia === 0 ? "text-pistacho-700" : "text-cereza-700"
                      }`}
                    >
                      {formatoSoles(sesion.diferencia)}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Movimientos */}
            <section>
              <TituloSeccion icono={<FileText className="size-4" />}>
                Movimientos de caja{" "}
                <span className="font-normal text-chocolate-500">({movimientos.length})</span>
              </TituloSeccion>
              {!detalle.datos ? (
                <p className="text-sm text-chocolate-500">Cargando…</p>
              ) : movimientos.length === 0 ? (
                <p className="text-sm text-chocolate-500">Sin movimientos.</p>
              ) : (
                <div className="overflow-hidden rounded-2xl ring-1 ring-chocolate-100">
                  <table className="w-full text-sm">
                    <thead className="bg-harina text-left text-[11px] tracking-wide text-chocolate-500 uppercase">
                      <tr className="[&_th]:px-3 [&_th]:py-2.5 [&_th]:font-semibold">
                        <th className="w-10">N.º</th>
                        <th>Hora</th>
                        <th>Movimiento</th>
                        <th>Responsable</th>
                        <th className="text-right">Monto</th>
                      </tr>
                    </thead>
                    <tbody className="[&_td]:px-3 [&_td]:py-2 [&_tr:nth-child(even)]:bg-harina/50">
                      {movimientos.map((m, i) => (
                        <tr key={m.id} className="border-t border-chocolate-100">
                          <td className="cifra text-chocolate-400">{i + 1}</td>
                          <td className="cifra text-chocolate-600">{formatoHora(m.creadoEn)}</td>
                          <td>
                            <span className="flex items-center gap-2">
                              <IconoMetodo metodo={m.metodo} className="size-5 rounded" />
                              <span>
                                {TITULO_MOVIMIENTO[m.tipo]} · {textoMetodo(m.metodo)}
                                {m.motivo ? <span className="text-chocolate-500"> · {m.motivo}</span> : null}
                              </span>
                            </span>
                          </td>
                          <td className="text-chocolate-600">{m.responsable}</td>
                          <td
                            className={`cifra text-right font-semibold ${m.importe < 0 ? "text-cereza-700" : "text-pistacho-700"}`}
                          >
                            {m.importe > 0 ? "+" : ""}
                            {formatoSoles(m.importe)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          <footer className="flex items-center justify-between gap-3 bg-hoja-800 px-8 py-4 text-xs text-white/80 sm:px-10">
            <span className="flex items-center gap-2">
              <Isotipo className="size-5" /> Glasé · Gestión para pastelerías
            </span>
            <span className="inline-flex items-center gap-1">
              Generado el {formatoFechaHora(new Date())}
              <ChevronRight className="size-3" />
            </span>
          </footer>
        </>
      )}
    </VisorDocumento>
  );
}
