"use client";

import { ArrowRight, Building2, CircleCheck, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatoFecha, formatoMes, formatoSoles, saludo, variacion } from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { Boton } from "@/shared/ui/Boton";
import { CifraAnimada, Esqueleto, EstadoVacio, Medidor, Seccion } from "@/shared/ui/Elementos";
import { CajaTooltip, COLOR, ejeTexto } from "@/shared/ui/graficos";
import { type NegocioSaas, plataformaApi } from "./api";
import { DetalleNegocio } from "./DetalleNegocio";
import { InsigniaSuscripcion, textoRenovacion } from "./Suscripcion";

const mesLargo = new Intl.DateTimeFormat("es-PE", { month: "long", year: "numeric", timeZone: "UTC" });

/**
 * Panel del superadministrador: la salud del servicio Sweetly.
 * Quién está al día, quién debe renovar, cuánto ingresó y qué negocios requieren una acción.
 */
export function PantallaPanel() {
  const { usuario } = useSesion();
  const [version, setVersion] = useState(0);
  const [elegido, setElegido] = useState<string | null>(null);

  const resumen = useConsulta(() => plataformaApi.resumen(), [version]);
  const r = resumen.datos;
  const cambio = r ? variacion(r.ingresos.mesActual, r.ingresos.mesAnterior) : null;

  const estados = r
    ? [
        { texto: "Al día", valor: r.negocios.activas, color: COLOR.pistacho, filtro: "ACTIVA" },
        {
          texto: "Por vencer (7 días)",
          valor: r.negocios.porVencer,
          color: COLOR.caramelo,
          filtro: "POR_VENCER",
        },
        { texto: "Vencidas", valor: r.negocios.vencidas, color: COLOR.cereza, filtro: "VENCIDA" },
        { texto: "Suspendidas", valor: r.negocios.suspendidas, color: COLOR.chocolate, filtro: "SUSPENDIDA" },
      ]
    : [];

  return (
    <>
      {/* ─────────────── Banda del servicio ─────────────── */}
      <section className="inicio-cabecera -mx-4 -mt-5 sm:-mx-6 lg:-mx-10 lg:-mt-9">
        <div className="px-4 pt-8 pb-8 sm:px-6 lg:px-10 lg:pt-11 lg:pb-9">
          <div className="mx-auto max-w-[1320px]">
            <p className="text-sm text-chocolate-700">Servicio Sweetly · {mesLargo.format(new Date())}</p>
            <h1 className="mt-1 font-display text-[34px] leading-tight font-semibold tracking-[-0.04em] lg:text-[50px]">
              {saludo()}, {usuario?.nombre.split(" ")[0]}
            </h1>

            <dl className="metricas-inicio mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div>
                <dt className="text-sm text-crema/60">Suscripciones vigentes</dt>
                <dd className="mt-1 font-display text-[40px] leading-none font-semibold">
                  {r ? (
                    <CifraAnimada valor={r.negocios.activas + r.negocios.porVencer} />
                  ) : (
                    <Esqueleto className="h-10 w-14 opacity-20" />
                  )}
                </dd>
                <dd className="mt-1.5 text-[13px] text-crema/55">
                  {r ? `de ${r.negocios.total} registrados` : ""}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-crema/60">Requieren atención</dt>
                <dd
                  className={`mt-1 font-display text-[40px] leading-none font-semibold ${r && r.atencion.length > 0 ? "text-cereza-500" : ""}`}
                >
                  {r ? (
                    <CifraAnimada valor={r.atencion.length} />
                  ) : (
                    <Esqueleto className="h-10 w-14 opacity-20" />
                  )}
                </dd>
                <dd className="mt-1.5 text-[13px] text-crema/55">vencidas, por vencer o sin plan</dd>
              </div>
              <div>
                <dt className="text-sm text-crema/60">Cobrado este mes</dt>
                <dd className="mt-1 font-display text-[34px] leading-none font-semibold lg:text-[40px]">
                  {r ? (
                    <CifraAnimada valor={r.ingresos.mesActual} formato={(n) => formatoSoles(Math.round(n))} />
                  ) : (
                    <Esqueleto className="h-10 w-24 opacity-20" />
                  )}
                </dd>
                <dd className="mt-1.5 flex items-center gap-1 text-[13px] text-crema/55">
                  {cambio !== null && cambio !== 0 && (
                    <span className={cambio > 0 ? "text-pistacho-500" : "text-cereza-500"}>
                      {cambio > 0 ? (
                        <TrendingUp className="size-3.5" />
                      ) : (
                        <TrendingDown className="size-3.5" />
                      )}
                    </span>
                  )}
                  {r &&
                    (cambio === null
                      ? "El mes pasado no hubo pagos"
                      : `${cambio > 0 ? "+" : ""}${cambio}% vs. mes pasado`)}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-crema/60">Ingreso mensual recurrente</dt>
                <dd className="mt-1 font-display text-[34px] leading-none font-semibold lg:text-[40px]">
                  {r ? (
                    <CifraAnimada
                      valor={r.ingresos.recurrenteMensual}
                      formato={(n) => formatoSoles(Math.round(n))}
                    />
                  ) : (
                    <Esqueleto className="h-10 w-24 opacity-20" />
                  )}
                </dd>
                <dd className="mt-1.5 text-[13px] text-crema/55">planes de los negocios al día</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      <div className="mt-4 grid gap-5 lg:mt-6 xl:grid-cols-3">
        {/* ─────────────── Requieren atención ─────────────── */}
        <Seccion
          titulo="Requieren atención"
          descripcion="Suscripciones vencidas o que vencen en 7 días, de la más urgente a la menos."
          className="xl:col-span-2"
          sinRelleno
          accion={
            <Link
              href="/negocios/"
              className="flex items-center gap-1 text-sm font-semibold text-cereza-700 hover:underline"
            >
              Todos <ArrowRight className="size-4" />
            </Link>
          }
        >
          {!r ? (
            <div className="flex flex-col gap-3 p-6">
              {[0, 1, 2].map((i) => (
                <Esqueleto key={i} className="h-14" />
              ))}
            </div>
          ) : r.atencion.length === 0 ? (
            <EstadoVacio
              compacto
              icono={<CircleCheck />}
              titulo="Todo al día"
              texto="Ninguna suscripción vence en los próximos 7 días."
            />
          ) : (
            <ul className="mt-3 divide-y divide-chocolate-100">
              {r.atencion.map((negocio) => (
                <FilaAtencion key={negocio.id} negocio={negocio} alAbrir={() => setElegido(negocio.id)} />
              ))}
            </ul>
          )}
        </Seccion>

        {/* ─────────────── Estado de las suscripciones ─────────────── */}
        <Seccion titulo="Suscripciones" descripcion="Cómo están los negocios registrados.">
          {!r ? (
            <Esqueleto className="h-40" />
          ) : (
            <ul className="flex flex-col gap-4">
              {estados.map((estado) => (
                <li key={estado.texto}>
                  <Link href={`/negocios/?estado=${estado.filtro}`} className="group block">
                    <div className="mb-1.5 flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 text-chocolate-700 group-hover:text-chocolate-900">
                        <span className="size-2.5 rounded-full" style={{ background: estado.color }} />
                        {estado.texto}
                      </span>
                      <span className="cifra font-semibold">{estado.valor}</span>
                    </div>
                    <Medidor
                      valor={estado.valor}
                      maximo={r.negocios.total}
                      tono={
                        estado.filtro === "ACTIVA"
                          ? "exito"
                          : estado.filtro === "POR_VENCER"
                            ? "aviso"
                            : estado.filtro === "VENCIDA"
                              ? "alerta"
                              : "neutro"
                      }
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Seccion>

        {/* ─────────────── Ingresos por mes ─────────────── */}
        <Seccion
          titulo="Pagos registrados por mes"
          descripcion="Suma de los pagos que registraste, por mes de pago."
          className="xl:col-span-2"
          accion={
            <Link
              href="/pagos/"
              className="flex items-center gap-1 text-sm font-semibold text-cereza-700 hover:underline"
            >
              Pagos <ArrowRight className="size-4" />
            </Link>
          }
        >
          {!r ? (
            <Esqueleto className="h-64" />
          ) : (
            <div className="h-64">
              <ResponsiveContainer>
                <BarChart data={r.ingresos.porMes} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
                  <CartesianGrid vertical={false} stroke={COLOR.rejilla} />
                  <XAxis
                    dataKey="mes"
                    tickFormatter={formatoMes}
                    tick={ejeTexto}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tick={ejeTexto}
                    tickLine={false}
                    axisLine={false}
                    width={70}
                    tickFormatter={(v: number) => `S/ ${v}`}
                  />
                  <Tooltip
                    cursor={{ fill: COLOR.rejilla, opacity: 0.6 }}
                    content={({ active, payload }) => {
                      const fila = payload?.[0]?.payload as { mes: string; total: number } | undefined;
                      if (!active || !fila) return null;
                      return (
                        <CajaTooltip
                          titulo={mesLargo.format(new Date(`${fila.mes}-15T12:00:00Z`))}
                          filas={[
                            { color: COLOR.cereza, nombre: "Cobrado", valor: formatoSoles(fila.total) },
                          ]}
                        />
                      );
                    }}
                  />
                  <Bar dataKey="total" radius={[6, 6, 0, 0]} maxBarSize={44} animationDuration={600}>
                    {r.ingresos.porMes.map((fila, i) => (
                      <Cell
                        key={fila.mes}
                        fill={i === r.ingresos.porMes.length - 1 ? COLOR.cereza : COLOR.chocolate}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Seccion>

        {/* ─────────────── Planes ─────────────── */}
        <Seccion
          titulo="Negocios por plan"
          accion={
            <Link
              href="/planes/"
              className="flex items-center gap-1 text-sm font-semibold text-cereza-700 hover:underline"
            >
              Planes <ArrowRight className="size-4" />
            </Link>
          }
        >
          {!r ? (
            <Esqueleto className="h-32" />
          ) : r.planes.length === 0 ? (
            <EstadoVacio
              compacto
              icono={<Building2 />}
              titulo="Sin planes asignados"
              texto="Crea un plan y asígnalo al registrar negocios."
            />
          ) : (
            <ul className="flex flex-col gap-4">
              {r.planes
                .sort((a, b) => b.negocios - a.negocios)
                .map((plan) => (
                  <li key={plan.id}>
                    <div className="mb-1.5 flex items-center justify-between text-sm">
                      <span className="font-medium">{plan.nombre}</span>
                      <span className="cifra text-chocolate-500">
                        {plan.negocios} {plan.negocios === 1 ? "negocio" : "negocios"}
                      </span>
                    </div>
                    <Medidor valor={plan.negocios} maximo={r.negocios.total} />
                  </li>
                ))}
            </ul>
          )}
        </Seccion>
      </div>

      <DetalleNegocio
        negocioId={elegido}
        alCerrar={() => setElegido(null)}
        alCambiar={() => setVersion((v) => v + 1)}
      />
    </>
  );
}

function FilaAtencion({ negocio, alAbrir }: { negocio: NegocioSaas; alAbrir: () => void }) {
  const urgente = negocio.estadoSuscripcion === "VENCIDA";

  return (
    <li className="flex items-center gap-3 px-5 py-3 lg:px-6">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-medium">{negocio.nombre}</p>
          <InsigniaSuscripcion estado={negocio.estadoSuscripcion} />
        </div>
        <p className="mt-0.5 truncate text-sm text-chocolate-500">
          {textoRenovacion(negocio.diasRestantes)}
          {negocio.suscripcionVence && ` (${formatoFecha(negocio.suscripcionVence)})`}
          {negocio.plan && ` · ${negocio.plan.nombre}, ${formatoSoles(negocio.plan.precioMensual)}/mes`}
        </p>
      </div>
      <Boton variante={urgente ? "principal" : "secundario"} tamano="sm" onClick={alAbrir}>
        Gestionar
      </Boton>
    </li>
  );
}
