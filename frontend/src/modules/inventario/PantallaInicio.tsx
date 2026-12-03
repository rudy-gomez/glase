"use client";

import {
  AlarmClock,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  BellRing,
  CircleCheck,
  Clock,
  OctagonAlert,
  Package,
  PackageX,
  RefreshCcw,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { accesoApi } from "@/modules/acceso/api";
import { ErrorApi } from "@/shared/api/cliente";
import {
  fechaLima,
  formatoDiaSemana,
  formatoFecha,
  formatoHora,
  saludo,
  textoVencimiento,
  variacion,
} from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { useAccionRapida } from "@/shared/layout/accionRapida";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { CifraAnimada, Esqueleto, EstadoVacio, Filtros, Insignia, Seccion } from "@/shared/ui/Elementos";
import { inventarioApi, type Movimiento } from "./api";
import { COLOR_MOVIMIENTO } from "./Estados";
import { GraficoMovimientos } from "./GraficoMovimientos";
import { SaludInventario } from "./SaludInventario";

type Rango = "7" | "14" | "30";

/** Algo que necesita una decisión hoy, ordenado de lo más urgente a lo menos. */
interface Pendiente {
  id: string;
  urgencia: number;
  icono: typeof OctagonAlert;
  tono: "alerta" | "aviso" | "info";
  titulo: string;
  detalle: string;
  accion?: { texto: string; ejecutar: () => void };
}

/**
 * Inicio: el centro de control de la sucursal.
 * Arriba, lo que pasa hoy; luego lo que requiere atención, cómo se mueve el stock
 * y la actividad reciente del equipo.
 */
export function PantallaInicio() {
  const { usuario, ubicacion, puede } = useSesion();
  const accion = useAccionRapida();
  const avisar = useAvisos();
  const [rango, setRango] = useState<Rango>("14");
  const [version, setVersion] = useState(0);

  const ubicacionId = ubicacion?.id;
  const consulta = puede("inventario.consultar");
  // Se refresca al registrar algo desde el botón central o al dar de baja aquí.
  const refresco = [ubicacionId, version, accion?.version];

  const resumen = useConsulta(
    ubicacionId && consulta ? () => inventarioApi.resumen(ubicacionId) : null,
    refresco,
  );
  // Siempre 14 días como mínimo para comparar una semana con la anterior.
  const tendencia = useConsulta(
    ubicacionId && consulta ? () => inventarioApi.tendencia(ubicacionId, Math.max(14, Number(rango))) : null,
    [...refresco, rango],
  );
  const vencidos = useConsulta(
    ubicacionId && consulta ? () => inventarioApi.lotes({ ubicacionId, vencimiento: "VENCIDOS" }) : null,
    refresco,
  );
  const porVencer = useConsulta(
    ubicacionId && consulta
      ? () => inventarioApi.lotes({ ubicacionId, vencimiento: "POR_VENCER", dias: 3 })
      : null,
    refresco,
  );
  const sinStock = useConsulta(
    ubicacionId && consulta
      ? () => inventarioApi.existencias({ ubicacionId, estado: "AGOTADO", porPagina: 6 })
      : null,
    refresco,
  );
  const bajoMinimo = useConsulta(
    ubicacionId && consulta
      ? () =>
          inventarioApi.existencias({ ubicacionId, estado: "BAJO_MINIMO", porPagina: 6, orden: "disponible" })
      : null,
    refresco,
  );
  const recientes = useConsulta(
    ubicacionId && consulta ? () => inventarioApi.movimientos({ ubicacionId, porPagina: 7 }) : null,
    refresco,
  );
  const turnosHoy = useConsulta(
    () => accesoApi.turnos(`${fechaLima()}T00:00:00-05:00`, `${fechaLima()}T23:59:59-05:00`),
    [],
  );

  // Mermas de esta semana frente a la anterior, con los datos reales de la tendencia.
  const semana = useMemo(() => {
    const dias = tendencia.datos?.datos ?? [];
    if (dias.length < 14) return null;

    const perdidas = (lista: typeof dias) => lista.reduce((s, d) => s + d.mermas + d.bajas, 0);
    const actual = perdidas(dias.slice(-7));
    const anterior = perdidas(dias.slice(-14, -7));
    return { actual, anterior, cambio: variacion(actual, anterior) };
  }, [tendencia.datos]);

  async function darDeBaja(id: string, producto: string, cantidad: number) {
    try {
      await inventarioApi.bajaLote(id, "Producto vencido");
      avisar(`Baja registrada: ${cantidad} × ${producto}`);
      setVersion((v) => v + 1);
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo dar de baja.", "error");
    }
  }

  const pendientes = useMemo<Pendiente[]>(() => {
    const lista: Pendiente[] = [];
    const reponer = (productoId: string) =>
      accion && puede("inventario.ingresar")
        ? { texto: "Reponer", ejecutar: () => accion.abrir({ tipo: "ingreso", productoId }) }
        : undefined;

    for (const lote of vencidos.datos?.datos ?? []) {
      lista.push({
        id: `v-${lote.id}`,
        urgencia: 0,
        icono: OctagonAlert,
        tono: "alerta",
        titulo: `${lote.producto} vencido`,
        detalle: `${lote.cantidad} und. fuera de venta · ${textoVencimiento(lote.diasParaVencer)}`,
        accion: puede("inventario.merma")
          ? { texto: "Dar de baja", ejecutar: () => darDeBaja(lote.id, lote.producto, lote.cantidad) }
          : undefined,
      });
    }

    for (const fila of sinStock.datos?.datos ?? []) {
      if (fila.stockMinimo === 0) continue;
      lista.push({
        id: `a-${fila.producto.id}`,
        urgencia: 1,
        icono: PackageX,
        tono: "alerta",
        titulo: `${fila.producto.nombre} sin stock`,
        detalle: `El mínimo es ${fila.stockMinimo} ${fila.stockMinimo === 1 ? "unidad" : "unidades"}`,
        accion: reponer(fila.producto.id),
      });
    }

    for (const lote of porVencer.datos?.datos ?? []) {
      lista.push({
        id: `p-${lote.id}`,
        urgencia: lote.diasParaVencer === 0 ? 1.5 : 2,
        icono: AlarmClock,
        tono: "aviso",
        titulo: `${lote.producto}: ${textoVencimiento(lote.diasParaVencer).toLowerCase()}`,
        detalle: `${lote.cantidad} und. · ${lote.vencimiento ? formatoFecha(lote.vencimiento) : ""}`,
      });
    }

    for (const fila of bajoMinimo.datos?.datos ?? []) {
      lista.push({
        id: `b-${fila.producto.id}`,
        urgencia: 3,
        icono: TrendingDown,
        tono: "info",
        titulo: `${fila.producto.nombre} bajo el mínimo`,
        detalle: `Quedan ${fila.disponible} de ${fila.stockMinimo}`,
        accion: reponer(fila.producto.id),
      });
    }

    return lista.sort((a, b) => a.urgencia - b.urgencia);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vencidos.datos, sinStock.datos, porVencer.datos, bajoMinimo.datos, accion]);

  const r = resumen.datos;
  const cargandoPendientes = !vencidos.datos || !porVencer.datos || !sinStock.datos || !bajoMinimo.datos;
  const misTurnos = (turnosHoy.datos?.datos ?? []).filter(
    (t) => usuario?.rol === "ADMIN" || t.usuarioId === usuario?.id,
  );

  return (
    <>
      {/* ─────────────── Banda de hoy ─────────────── */}
      <section className="inicio-cabecera -mx-4 -mt-5 sm:-mx-6 lg:-mx-10 lg:-mt-9">
        <div className="px-4 pt-5 pb-5 sm:px-6 lg:px-10 lg:pt-6 lg:pb-6">
          <div className="mx-auto max-w-[1320px]">
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
            >
              <p className="text-sm text-chocolate-700 first-letter:uppercase">
                {formatoDiaSemana(new Date())}
                {ubicacion && ` · ${ubicacion.nombre}`}
              </p>
              <h1 className="mt-0.5 font-display text-[32px] leading-tight font-semibold tracking-[-0.04em] lg:text-[44px]">
                {saludo()}, {usuario?.nombre.split(" ")[0]}{" "}
                <span className="text-cereza-600" aria-hidden>
                  ♡
                </span>
              </h1>
              <p className="mt-0.5 text-sm text-chocolate-500">
                Así va {ubicacion?.nombre ?? "tu negocio"} hoy.
              </p>
            </motion.div>

            {consulta && (
              <dl className="metricas-inicio mt-5 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                <Cifra
                  titulo="Requieren atención"
                  valor={cargandoPendientes ? undefined : pendientes.length}
                  detalle={pendientes.length === 0 ? "Todo en orden" : "Ver la lista de abajo"}
                  destacado={pendientes.length > 0}
                  icono={BellRing}
                  tono="cereza"
                />
                <Cifra
                  titulo="Productos con stock"
                  valor={r ? r.normales + r.bajoMinimo : undefined}
                  detalle={r ? `de ${r.productos} del catálogo` : ""}
                  icono={Package}
                  tono="pistacho"
                />
                <Cifra
                  titulo="Vencen en 3 días"
                  valor={r?.porVencer}
                  detalle={
                    r?.vencidos ? `y ${r.vencidos} ya vencido${r.vencidos > 1 ? "s" : ""}` : "Nada vencido"
                  }
                  icono={AlarmClock}
                  tono="caramelo"
                />
                <Cifra
                  titulo="Pérdidas en 7 días"
                  valor={semana?.actual}
                  detalle={
                    semana === null
                      ? ""
                      : semana.cambio === null
                        ? "La semana pasada no hubo"
                        : semana.cambio === 0
                          ? "Igual que la semana pasada"
                          : `${semana.cambio > 0 ? "+" : ""}${semana.cambio}% vs. semana pasada`
                  }
                  tendencia={semana?.cambio ?? undefined}
                  icono={TrendingDown}
                  tono="arandano"
                />
              </dl>
            )}

            {misTurnos.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
                <span className="text-chocolate-500">
                  {usuario?.rol === "ADMIN" ? "Hoy trabajan:" : "Tu turno de hoy:"}
                </span>
                {misTurnos.map((turno) => (
                  <span
                    key={turno.id}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1 ring-1 ring-chocolate-200 ring-inset"
                  >
                    <Clock className="size-3.5 text-cereza-500" />
                    {usuario?.rol === "ADMIN" && `${turno.usuario.split(" ")[0]} · `}
                    {formatoHora(turno.inicio)}–{formatoHora(turno.fin)}
                    {usuario?.rol === "ADMIN" && ` · ${turno.sucursal}`}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {!consulta ? (
        <Seccion className="mt-4">
          <EstadoVacio
            icono={<CircleCheck />}
            titulo="Tu panel de inventario no está activo"
            texto="Pide a tu administrador el permiso «Ver inventario» para ver existencias y alertas."
            accion={
              <Link href="/catalogo/">
                <Boton variante="secundario">Ver el catálogo</Boton>
              </Link>
            }
          />
        </Seccion>
      ) : (
        <div className="dashboard-grid mt-3 grid items-start gap-3 lg:mt-4 xl:grid-cols-12">
          {/* ─────────────── Requiere atención ─────────────── */}
          <Seccion
            titulo="Requiere atención"
            descripcion="Prioridades de hoy."
            className="xl:order-3 xl:col-span-4"
            sinRelleno
            accion={
              <Link
                href="/inventario/?vista=vencimientos"
                className="flex items-center gap-1 text-sm font-semibold text-cereza-700 hover:underline"
              >
                Vencimientos <ArrowRight className="size-4" />
              </Link>
            }
          >
            {cargandoPendientes ? (
              <div className="flex flex-col gap-3 p-5 lg:px-6">
                {[0, 1, 2].map((i) => (
                  <Esqueleto key={i} className="h-14" />
                ))}
              </div>
            ) : pendientes.length === 0 ? (
              <EstadoVacio
                compacto
                icono={<CircleCheck />}
                titulo="Nada pendiente"
                texto="Sin vencidos, sin productos agotados y nada por vencer en 3 días."
              />
            ) : (
              <ul className="mt-1 divide-y divide-chocolate-100">
                {pendientes.slice(0, 4).map((p, i) => (
                  <motion.li
                    key={p.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: i * 0.03 }}
                    className="flex items-center gap-2.5 px-4 py-2 lg:px-5"
                  >
                    <span
                      className={`grid size-8 shrink-0 place-items-center rounded-[10px] ${p.tono === "alerta" ? "bg-cereza-100 text-cereza-700" : p.tono === "aviso" ? "bg-caramelo-100 text-caramelo-700" : "bg-arandano-100 text-arandano-600"}`}
                    >
                      <p.icono className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-[13px] leading-snug font-semibold">{p.titulo}</p>
                      <p className="truncate text-xs text-chocolate-500">{p.detalle}</p>
                    </div>
                    {p.accion && (
                      <Boton
                        variante={p.tono === "alerta" ? "peligro" : "secundario"}
                        tamano="sm"
                        onClick={p.accion.ejecutar}
                      >
                        {p.accion.texto}
                      </Boton>
                    )}
                  </motion.li>
                ))}
              </ul>
            )}
            {pendientes.length > 4 && (
              <Link
                href="/inventario/"
                className="block border-t border-chocolate-100 px-5 py-2.5 text-sm font-semibold text-cereza-700 hover:bg-cereza-50"
              >
                Ver más en Inventario <ArrowRight className="ml-1 inline size-3.5" />
              </Link>
            )}
          </Seccion>

          {/* ─────────────── Salud del inventario ─────────────── */}
          <Seccion
            titulo="Salud del inventario"
            descripcion="Estado del stock actual."
            className="dashboard-panel xl:order-2 xl:col-span-3"
          >
            {r ? <SaludInventario resumen={r} /> : <Esqueleto className="h-40" />}
          </Seccion>

          {/* ─────────────── Movimiento de stock ─────────────── */}
          <Seccion
            titulo="Entradas y salidas"
            descripcion="Movimientos diarios en unidades."
            className="dashboard-panel dashboard-chart xl:order-1 xl:col-span-5"
            accion={
              <div className="w-full sm:w-auto">
                <Filtros
                  id="rango"
                  etiqueta="Periodo"
                  valor={rango}
                  alCambiar={setRango}
                  opciones={[
                    { valor: "7", texto: "7 días" },
                    { valor: "14", texto: "14 días" },
                    { valor: "30", texto: "30 días" },
                  ]}
                />
              </div>
            }
          >
            {tendencia.datos ? (
              tendencia.datos.datos.some(
                (d) => d.ingresos + d.mermas + d.bajas + d.ajustesPositivos + d.ajustesNegativos > 0,
              ) ? (
                <GraficoMovimientos datos={tendencia.datos.datos.slice(-Number(rango))} />
              ) : (
                <EstadoVacio
                  compacto
                  icono={<TrendingUp />}
                  titulo="Aún no hay movimientos"
                  texto="Cuando registres ingresos o mermas, aquí verás cómo cambia el stock día a día."
                />
              )
            ) : (
              <Esqueleto className="h-64" />
            )}
          </Seccion>

          {/* ─────────────── Actividad reciente ─────────────── */}
          <Seccion
            titulo="Actividad reciente"
            sinRelleno
            className="xl:order-5 xl:col-span-6"
            accion={
              <Link
                href="/inventario/?vista=historial"
                className="flex items-center gap-1 text-sm font-semibold text-cereza-700 hover:underline"
              >
                Historial <ArrowRight className="size-4" />
              </Link>
            }
          >
            {recientes.datos?.datos.length ? (
              <ol className="mt-1 flex flex-col px-4 pb-3 lg:px-5">
                {recientes.datos.datos.slice(0, 4).map((m) => (
                  <Actividad key={m.id} movimiento={m} />
                ))}
              </ol>
            ) : (
              <EstadoVacio
                compacto
                icono={<Clock />}
                titulo="Sin actividad"
                texto="Los registros del equipo aparecerán aquí."
              />
            )}
          </Seccion>

          {accion && (
            <Seccion titulo="Acciones rápidas" className="dashboard-panel xl:order-4 xl:col-span-6">
              <div className="grid gap-3 sm:grid-cols-3">
                {(
                  [
                    {
                      tipo: "ingreso",
                      texto: "Registrar ingreso",
                      detalle: "Llegó producción o compra",
                      icono: ArrowDownToLine,
                      permiso: "inventario.ingresar",
                      estilo: "bg-pistacho-100 text-pistacho-700",
                    },
                    {
                      tipo: "merma",
                      texto: "Registrar merma",
                      detalle: "Algo se perdió o dañó",
                      icono: ArrowUpFromLine,
                      permiso: "inventario.merma",
                      estilo: "bg-cereza-100 text-cereza-700",
                    },
                    {
                      tipo: "ajuste",
                      texto: "Ajustar stock",
                      detalle: "El conteo no coincide",
                      icono: RefreshCcw,
                      permiso: "inventario.ajustar",
                      estilo: "bg-arandano-100 text-arandano-600",
                    },
                  ] as const
                )
                  .filter((o) => puede(o.permiso))
                  .map(({ tipo, texto, detalle, icono: Icono, estilo }) => (
                    <button
                      key={tipo}
                      type="button"
                      onClick={() => accion.abrir({ tipo })}
                      className="presionable group flex flex-col items-start gap-2 rounded-2xl bg-harina/70 p-3 text-left ring-1 ring-chocolate-100 transition-all ring-inset hover:-translate-y-0.5 hover:bg-white hover:shadow-[var(--shadow-panel)]"
                    >
                      <span className={`grid size-10 place-items-center rounded-xl ${estilo}`}>
                        <Icono className="size-5" strokeWidth={2.2} />
                      </span>
                      <span>
                        <span className="block font-semibold">{texto}</span>
                        <span className="block text-sm text-chocolate-500">{detalle}</span>
                      </span>
                    </button>
                  ))}
              </div>
            </Seccion>
          )}
        </div>
      )}
    </>
  );
}

function Cifra({
  titulo,
  valor,
  detalle,
  destacado = false,
  tendencia,
  icono: Icono,
  tono,
}: {
  titulo: string;
  valor: number | undefined;
  detalle: string;
  destacado?: boolean;
  tendencia?: number;
  icono: typeof AlarmClock;
  tono: "cereza" | "pistacho" | "caramelo" | "arandano";
}) {
  const tonos = {
    cereza: "bg-cereza-100 text-cereza-700",
    pistacho: "bg-pistacho-100 text-pistacho-700",
    caramelo: "bg-caramelo-100 text-caramelo-700",
    arandano: "bg-arandano-100 text-arandano-600",
  };

  return (
    <div className="flex min-w-0 items-start gap-2 sm:items-center sm:gap-3">
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-full sm:size-12 ${tonos[tono]}`}
        aria-hidden
      >
        <Icono className="size-[18px] sm:size-5" strokeWidth={2} />
      </span>
      <div className="flex min-w-0 flex-col">
        <dt className="order-2 text-xs leading-tight font-semibold text-chocolate-900 sm:text-[13px]">
          {titulo}
        </dt>
        <dd
          className={`order-1 font-display text-[29px] leading-none font-semibold sm:text-[32px] ${destacado ? "text-cereza-600" : "text-chocolate-900"}`}
        >
          {valor === undefined ? (
            <Esqueleto className="h-8 w-12 opacity-30" />
          ) : (
            <CifraAnimada valor={valor} />
          )}
        </dd>
        <dd className="order-3 mt-0.5 flex items-center gap-1 truncate text-xs text-chocolate-500">
          {tendencia !== undefined && tendencia !== 0 && (
            <span className={tendencia > 0 ? "text-cereza-600" : "text-pistacho-700"}>
              {tendencia > 0 ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
            </span>
          )}
          {detalle}
        </dd>
      </div>
    </div>
  );
}

const VERBO = {
  INGRESO: "ingresó",
  MERMA: "registró merma de",
  AJUSTE: "ajustó",
  BAJA_VENCIMIENTO: "dio de baja",
  VENTA: "vendió",
  ANULACION_VENTA: "anuló la venta de",
} as const;

/** Un movimiento contado como una frase: quién hizo qué, cuánto y por qué. */
function Actividad({ movimiento }: { movimiento: Movimiento }) {
  const { color } = COLOR_MOVIMIENTO[movimiento.tipo];
  const cantidad = Math.abs(movimiento.cantidad);
  const hoy = fechaLima();
  const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(
    new Date(movimiento.creadoEn),
  );

  return (
    <li className="relative flex gap-2.5 border-b border-chocolate-100 py-2 last:border-0">
      <span className="relative mt-1.5 flex flex-col items-center">
        <span className="size-2.5 rounded-full ring-4 ring-superficie" style={{ background: color }} />
      </span>
      <div className="min-w-0 flex-1 text-[13px] leading-snug">
        <p className="text-chocolate-800">
          <span className="font-semibold text-chocolate-900">{movimiento.responsable.split(" ")[0]}</span>{" "}
          {VERBO[movimiento.tipo]}{" "}
          <span className="font-semibold text-chocolate-900">
            {movimiento.tipo === "AJUSTE" ? `${movimiento.cantidad > 0 ? "+" : "−"}${cantidad}` : cantidad}{" "}
            {movimiento.producto}
          </span>
        </p>
        <p className="mt-0.5 truncate text-xs text-chocolate-500">
          {dia === hoy
            ? formatoHora(movimiento.creadoEn)
            : `${formatoFecha(dia)}, ${formatoHora(movimiento.creadoEn)}`}
          {movimiento.motivo && ` · ${movimiento.motivo}`}
        </p>
      </div>
      {movimiento.tipo === "BAJA_VENCIMIENTO" && <Insignia tono="aviso">Baja</Insignia>}
    </li>
  );
}
