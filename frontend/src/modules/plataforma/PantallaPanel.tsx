"use client";

import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CircleCheck,
  Layers,
  LineChart as IconoLinea,
  Receipt,
  Repeat,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatoFecha, formatoMes, formatoSoles, saludo, variacion } from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { CabeceraModulo, TarjetaCifra } from "@/shared/ui/CabeceraModulo";
import { CifraAnimada, Esqueleto, EstadoVacio } from "@/shared/ui/Elementos";
import { CajaTooltip, COLOR, ejeTexto } from "@/shared/ui/graficos";
import { IconoMetodo } from "@/shared/ui/MetodosPago";
import { type NegocioSaas, plataformaApi, TEXTO_METODO } from "./api";
import { DetalleNegocio } from "./DetalleNegocio";
import { InsigniaSuscripcion, textoRenovacion } from "./Suscripcion";

const mesLargo = new Intl.DateTimeFormat("es-PE", { month: "long", year: "numeric", timeZone: "UTC" });
const textoMesLargo = (mes: string) => mesLargo.format(new Date(`${mes}-15T12:00:00Z`));
const mesCorto = (mes: string) => formatoMes(mes).replace(".", "");

const enlace = "flex shrink-0 items-center gap-1 text-sm font-semibold text-cereza-700 hover:underline";

/**
 * Panel del superadministrador: la salud del servicio Glasé.
 * Quién está al día, quién debe renovar, cuánto ingresó y qué negocios requieren una acción.
 */
export function PantallaPanel() {
  const { usuario } = useSesion();
  const [version, setVersion] = useState(0);
  const [elegido, setElegido] = useState<string | null>(null);

  const resumen = useConsulta(() => plataformaApi.resumen(), [version]);
  const ultimos = useConsulta(() => plataformaApi.pagos({ pagina: 1, porPagina: 5 }), [version]);
  const r = resumen.datos;
  const cambio = r ? variacion(r.ingresos.mesActual, r.ingresos.mesAnterior) : null;

  return (
    <>
      <CabeceraModulo
        antetitulo={`Servicio Glasé · ${mesLargo.format(new Date())}`}
        titulo={`${saludo()}, ${usuario?.nombre.split(" ")[0] ?? ""}`}
        subtitulo="Cómo van tus clientes: quién está al día, quién debe renovar y cuánto ingresó."
      >
        <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
          <TarjetaCifra
            icono={<Building2 />}
            tono="bg-pistacho-100 text-pistacho-700"
            titulo="Suscripciones vigentes"
            valor={r ? <CifraAnimada valor={r.negocios.activas + r.negocios.porVencer} /> : "…"}
            detalle={r ? `de ${r.negocios.total} negocios registrados` : null}
          />
          <TarjetaCifra
            icono={<AlertTriangle />}
            tono="bg-cereza-100 text-cereza-700"
            titulo="Requieren atención"
            valor={r ? <CifraAnimada valor={r.atencion.length} /> : "…"}
            detalle="vencidas o por vencer en 7 días"
          />
          <TarjetaCifra
            icono={<Wallet />}
            tono="bg-caramelo-100 text-caramelo-700"
            titulo="Cobrado este mes"
            valor={
              r ? <CifraAnimada valor={r.ingresos.mesActual} formato={(n) => formatoSoles(Math.round(n))} /> : "…"
            }
            detalle={
              r &&
              (cambio === null ? (
                "El mes pasado no hubo pagos"
              ) : (
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${cambio >= 0 ? "text-pistacho-700" : "text-cereza-700"}`}
                >
                  {cambio >= 0 ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
                  {cambio > 0 ? "+" : ""}
                  {cambio}% vs. mes pasado
                </span>
              ))
            }
          />
          <TarjetaCifra
            icono={<Repeat />}
            tono="bg-arandano-100 text-arandano-600"
            titulo="Ingreso mensual recurrente"
            valor={
              r ? (
                <CifraAnimada valor={r.ingresos.recurrenteMensual} formato={(n) => formatoSoles(Math.round(n))} />
              ) : (
                "…"
              )
            }
            detalle="suma de planes de negocios al día"
          />
        </div>
      </CabeceraModulo>

      <div className="grid gap-5 xl:grid-cols-3">
        {/* ─────────────── Ingresos por mes (lineal) ─────────────── */}
        <Tarjeta
          className="xl:col-span-2"
          icono={<IconoLinea />}
          tono="bg-cereza-100 text-cereza-700"
          titulo="Ingresos por mes"
          descripcion="Pagos de suscripción registrados, por mes de pago."
          accion={
            <Link href="/pagos/" className={enlace}>
              Ver pagos <ArrowRight className="size-4" />
            </Link>
          }
        >
          {!r ? <Esqueleto className="h-72" /> : <GraficoIngresos porMes={r.ingresos.porMes} />}
        </Tarjeta>

        {/* ─────────────── Suscripciones ─────────────── */}
        <Tarjeta
          icono={<CircleCheck />}
          tono="bg-pistacho-100 text-pistacho-700"
          titulo="Suscripciones"
          descripcion="Cómo están los negocios registrados."
        >
          {!r ? <Esqueleto className="h-72" /> : <DonaSuscripciones negocios={r.negocios} />}
        </Tarjeta>

        {/* ─────────────── Requieren atención ─────────────── */}
        <Tarjeta
          className="xl:col-span-2"
          icono={<AlertTriangle />}
          tono="bg-caramelo-100 text-caramelo-700"
          titulo="Requieren atención"
          descripcion="Vencidas o que vencen en 7 días, de la más urgente a la menos."
          sinRelleno
          accion={
            <Link href="/negocios/" className={enlace}>
              Todos <ArrowRight className="size-4" />
            </Link>
          }
        >
          {!r ? (
            <div className="flex flex-col gap-3 p-5">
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
            <ul className="divide-y divide-chocolate-100 border-t border-chocolate-100">
              {r.atencion.map((negocio) => (
                <FilaAtencion key={negocio.id} negocio={negocio} alAbrir={() => setElegido(negocio.id)} />
              ))}
            </ul>
          )}
        </Tarjeta>

        <div className="flex flex-col gap-5">
          {/* ─────────────── Planes ─────────────── */}
          <Tarjeta
            icono={<Layers />}
            tono="bg-arandano-100 text-arandano-600"
            titulo="Negocios por plan"
            accion={
              <Link href="/planes/" className={enlace}>
                Planes <ArrowRight className="size-4" />
              </Link>
            }
          >
            {!r ? (
              <Esqueleto className="h-28" />
            ) : r.planes.length === 0 ? (
              <p className="text-sm text-chocolate-500">Aún no hay planes asignados.</p>
            ) : (
              <ul className="flex flex-col gap-3.5">
                {[...r.planes]
                  .sort((a, b) => b.negocios - a.negocios)
                  .map((plan, i) => (
                    <li key={plan.id}>
                      <div className="mb-1.5 flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2 font-medium">
                          {plan.nombre}
                          {i === 0 && plan.negocios > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-caramelo-100 px-2 py-0.5 text-[11px] font-semibold text-caramelo-700">
                              <Sparkles className="size-3" /> Más elegido
                            </span>
                          )}
                        </span>
                        <span className="cifra text-chocolate-500">
                          {plan.negocios} {plan.negocios === 1 ? "negocio" : "negocios"}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-chocolate-100">
                        <div
                          className="h-full rounded-full bg-arandano-600"
                          style={{ width: `${r.negocios.total ? (plan.negocios / r.negocios.total) * 100 : 0}%` }}
                        />
                      </div>
                    </li>
                  ))}
              </ul>
            )}
          </Tarjeta>

          {/* ─────────────── Últimos pagos ─────────────── */}
          <Tarjeta
            icono={<Receipt />}
            tono="bg-hoja-100 text-hoja-800"
            titulo="Últimos pagos"
            sinRelleno
            accion={
              <Link href="/pagos/" className={enlace}>
                Todos <ArrowRight className="size-4" />
              </Link>
            }
          >
            {!ultimos.datos ? (
              <div className="px-5 pb-5">
                <Esqueleto className="h-32" />
              </div>
            ) : ultimos.datos.datos.length === 0 ? (
              <p className="px-5 pb-5 text-sm text-chocolate-500">Aún no registras pagos.</p>
            ) : (
              <ul className="divide-y divide-chocolate-100 border-t border-chocolate-100">
                {ultimos.datos.datos.map((pago) => (
                  <li key={pago.id} className="flex items-center gap-3 px-5 py-3">
                    <IconoMetodo metodo={pago.metodo} className="size-9" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{pago.negocio.nombre}</p>
                      <p className="truncate text-xs text-chocolate-500">
                        {formatoFecha(pago.fechaPago)} · {TEXTO_METODO[pago.metodo]} · {pago.meses}{" "}
                        {pago.meses === 1 ? "mes" : "meses"}
                      </p>
                    </div>
                    <span className="cifra text-sm font-semibold text-pistacho-700">+{formatoSoles(pago.monto)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Tarjeta>
        </div>
      </div>

      <DetalleNegocio
        negocioId={elegido}
        alCerrar={() => setElegido(null)}
        alCambiar={() => setVersion((v) => v + 1)}
      />
    </>
  );
}

/** Superficie blanca con icono, título, descripción y acción. */
export function Tarjeta({
  icono,
  tono,
  titulo,
  descripcion,
  accion,
  children,
  className = "",
  sinRelleno = false,
}: {
  icono: ReactNode;
  tono: string;
  titulo: string;
  descripcion?: string;
  accion?: ReactNode;
  children: ReactNode;
  className?: string;
  sinRelleno?: boolean;
}) {
  return (
    <section
      className={`overflow-hidden rounded-[var(--radius-panel)] bg-superficie shadow-[0_16px_36px_-30px_rgb(60_30_10/0.55)] ring-1 ring-chocolate-100 ${className}`}
    >
      <header className="flex items-start justify-between gap-3 px-5 pt-5 pb-4">
        <div className="flex items-center gap-3">
          <span className={`grid size-10 shrink-0 place-items-center rounded-xl [&>svg]:size-5 ${tono}`}>{icono}</span>
          <div>
            <h2 className="font-sans text-base font-semibold">{titulo}</h2>
            {descripcion && <p className="text-[13px] text-chocolate-500">{descripcion}</p>}
          </div>
        </div>
        {accion}
      </header>
      <div className={sinRelleno ? "" : "px-5 pb-5"}>{children}</div>
    </section>
  );
}

/** Ingresos por mes como línea con área suave. */
export function GraficoIngresos({ porMes, alto = "h-60" }: { porMes: { mes: string; total: number }[]; alto?: string }) {
  if (porMes.length === 0)
    return <EstadoVacio compacto icono={<Receipt />} titulo="Sin pagos" texto="Aún no registras pagos." />;

  const total = porMes.reduce((s, m) => s + m.total, 0);
  const mejor = porMes.reduce((a, b) => (b.total > a.total ? b : a), porMes[0]!);

  return (
    <>
      <div className="mb-4 grid grid-cols-3 gap-2">
        {[
          { texto: `Total de ${porMes.length} meses`, valor: formatoSoles(total) },
          { texto: "Promedio mensual", valor: formatoSoles(Math.round(total / porMes.length)) },
          { texto: `Mejor mes · ${mesCorto(mejor.mes)}`, valor: formatoSoles(mejor.total) },
        ].map((dato) => (
          <div key={dato.texto} className="rounded-2xl bg-harina px-2.5 py-2.5 sm:px-3.5">
            <p className="text-[11px] leading-tight text-chocolate-500 sm:truncate sm:text-xs">{dato.texto}</p>
            <p className="cifra mt-0.5 font-display text-base font-semibold sm:text-lg">{dato.valor}</p>
          </div>
        ))}
      </div>
      <div className={alto}>
        <ResponsiveContainer>
          <AreaChart data={porMes} margin={{ top: 10, right: 10, bottom: 0, left: 2 }}>
            <defs>
              <linearGradient id="relleno-ingresos" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={COLOR.cereza} stopOpacity={0.32} />
                <stop offset="100%" stopColor={COLOR.cereza} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={COLOR.rejilla} strokeDasharray="3 4" />
            <XAxis dataKey="mes" tickFormatter={mesCorto} tick={ejeTexto} tickLine={false} axisLine={false} />
            <YAxis tick={ejeTexto} tickLine={false} axisLine={false} width={64} tickFormatter={(v) => `S/ ${v}`} />
            <Tooltip
              cursor={{ stroke: COLOR.cereza, strokeDasharray: "3 3" }}
              content={({ active, payload }) => {
                const fila = payload?.[0]?.payload as { mes: string; total: number } | undefined;
                if (!active || !fila) return null;
                return (
                  <CajaTooltip
                    titulo={textoMesLargo(fila.mes)}
                    filas={[{ color: COLOR.cereza, nombre: "Cobrado", valor: formatoSoles(fila.total) }]}
                  />
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="total"
              stroke={COLOR.cereza}
              strokeWidth={2.5}
              fill="url(#relleno-ingresos)"
              dot={{ r: 3.5, fill: "#fff", stroke: COLOR.cereza, strokeWidth: 2 }}
              activeDot={{ r: 6, fill: COLOR.cereza, stroke: "#fff", strokeWidth: 2 }}
              animationDuration={700}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}

function DonaSuscripciones({
  negocios,
}: {
  negocios: { total: number; activas: number; porVencer: number; vencidas: number; suspendidas: number; sinPlan: number };
}) {
  const estados = [
    { texto: "Al día", valor: negocios.activas, color: COLOR.pistacho, filtro: "ACTIVA" },
    { texto: "Por vencer", valor: negocios.porVencer, color: COLOR.caramelo, filtro: "POR_VENCER" },
    { texto: "Vencidas", valor: negocios.vencidas, color: COLOR.cereza, filtro: "VENCIDA" },
    { texto: "Suspendidas", valor: negocios.suspendidas, color: COLOR.chocolate, filtro: "SUSPENDIDA" },
    ...(negocios.sinPlan
      ? [{ texto: "Sin plan", valor: negocios.sinPlan, color: "#b9b2a8", filtro: "SIN_PLAN" }]
      : []),
  ];
  const conValor = estados.filter((e) => e.valor > 0);
  const datos = conValor.length ? conValor : [{ texto: "", valor: 1, color: COLOR.rejilla, filtro: "" }];

  return (
    <div className="flex flex-col items-center">
      <div className="relative size-44">
        <ResponsiveContainer>
          <PieChart>
            <Pie
              data={datos}
              dataKey="valor"
              innerRadius="68%"
              outerRadius="100%"
              paddingAngle={datos.length > 1 ? 3 : 0}
              cornerRadius={6}
              stroke="none"
              animationDuration={700}
            >
              {datos.map((e, i) => (
                <Cell key={i} fill={e.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="cifra font-display text-4xl leading-none font-semibold">{negocios.total}</p>
            <p className="mt-1 text-xs text-chocolate-500">negocios</p>
          </div>
        </div>
      </div>
      <ul className="mt-5 grid w-full grid-cols-2 gap-2">
        {estados.map((estado) => (
          <li key={estado.texto}>
            <Link
              href={`/negocios/?estado=${estado.filtro}`}
              className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm ring-1 ring-chocolate-100 transition-colors hover:bg-harina"
            >
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: estado.color }} />
              <span className="min-w-0 flex-1 truncate text-chocolate-700">{estado.texto}</span>
              <span className="cifra font-semibold">{estado.valor}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function FilaAtencion({ negocio, alAbrir }: { negocio: NegocioSaas; alAbrir: () => void }) {
  const urgente = negocio.estadoSuscripcion === "VENCIDA";

  return (
    <li>
      <button
        type="button"
        onClick={alAbrir}
        className="group flex w-full items-center gap-3.5 px-5 py-3.5 text-left transition-colors hover:bg-harina"
      >
        <span
          className={`grid size-11 shrink-0 place-items-center rounded-2xl font-display text-lg font-semibold ${
            urgente ? "bg-cereza-100 text-cereza-700" : "bg-caramelo-100 text-caramelo-700"
          }`}
        >
          {negocio.nombre.charAt(0)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate font-semibold">{negocio.nombre}</p>
            <InsigniaSuscripcion estado={negocio.estadoSuscripcion} />
          </div>
          <p className="mt-0.5 truncate text-sm text-chocolate-500">
            {negocio.plan ? `${negocio.plan.nombre} · ${formatoSoles(negocio.plan.precioMensual)}/mes` : "Sin plan"}
            {negocio.administrador && ` · ${negocio.administrador.nombre}`}
          </p>
        </div>
        <div className="hidden text-right sm:block">
          <p className={`text-sm font-semibold ${urgente ? "text-cereza-700" : "text-caramelo-700"}`}>
            {textoRenovacion(negocio.diasRestantes)}
          </p>
          {negocio.suscripcionVence && (
            <p className="cifra text-xs text-chocolate-500">{formatoFecha(negocio.suscripcionVence)}</p>
          )}
        </div>
        <span
          className={`inline-flex h-9 items-center rounded-xl px-3 text-sm font-semibold ${
            urgente ? "bg-cereza-500 text-white" : "text-hoja-800 ring-1 ring-hoja-800/20 group-hover:bg-hoja-100"
          }`}
        >
          Gestionar
        </span>
      </button>
    </li>
  );
}
