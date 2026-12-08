"use client";

import {
  AlarmClock,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  BellRing,
  CircleCheck,
  Clock,
  type LucideIcon,
  Package,
  PackagePlus,
  PackageX,
  RefreshCcw,
  ShoppingBag,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  Trophy,
  Wallet,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { type ReactNode, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cajaApi } from "@/modules/caja/api";
import { FotoProducto } from "@/modules/catalogo/FotoProducto";
import { reportesApi } from "@/modules/reportes/api";
import { ErrorApi } from "@/shared/api/cliente";
import {
  fechaLima,
  formatoDiaSemana,
  formatoFecha,
  formatoFechaLarga,
  formatoHora,
  formatoSoles,
  saludo,
  textoVencimiento,
  variacion,
} from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { useAccionRapida } from "@/shared/layout/accionRapida";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { CifraAnimada, Esqueleto, EstadoVacio, Filtros, Seccion } from "@/shared/ui/Elementos";
import { CajaTooltip, COLOR, ejeTexto } from "@/shared/ui/graficos";
import { inventarioApi, type Movimiento } from "./api";
import { COLOR_MOVIMIENTO } from "./Estados";
import { GraficoMovimientos } from "./GraficoMovimientos";
import { SaludInventario } from "./SaludInventario";

type Rango = "7" | "14" | "30";

/** Algo que necesita una decisión hoy, ordenado de lo más urgente a lo menos. */
interface Pendiente {
  id: string;
  urgencia: number;
  tono: "alerta" | "aviso" | "info";
  etiqueta: string;
  titulo: string;
  detalle: string;
  foto: { productoId: string; tieneFoto: boolean; categoria: string };
  accion?: { texto: string; ejecutar: () => void };
}

const diaCorto = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", timeZone: "UTC" });

/** Entrada escalonada de cada bloque del panel. */
function Bloque({
  children,
  className = "",
  orden = 0,
}: {
  children: ReactNode;
  className?: string;
  orden?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.08 + orden * 0.06, ease: [0.23, 1, 0.32, 1] }}
      className={`min-w-0 ${className}`}
    >
      {children}
    </motion.div>
  );
}

/**
 * Inicio: el centro de control de la sucursal.
 * Arriba, lo que pasa hoy; luego ventas, estado del stock, lo que requiere atención,
 * lo más vendido y la actividad reciente del equipo.
 */
export function PantallaInicio() {
  const { usuario, ubicacion, sucursalId, puede } = useSesion();
  const accion = useAccionRapida();
  const avisar = useAvisos();
  const [rango, setRango] = useState<Rango>("14");
  const [version, setVersion] = useState(0);

  const ubicacionId = ubicacion?.id;
  const consulta = puede("inventario.consultar");
  const esAdmin = usuario?.rol === "ADMIN";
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
  // Quién está atendiendo: las cajas abiertas ahora mismo.
  // Solo las cajas y ventas de la sucursal elegida arriba (en un almacén, todo el negocio).
  const cajas = useConsulta(() => cajaApi.cajas(sucursalId ?? undefined), [sucursalId]);
  // Ventas de las últimas dos semanas (solo el administrador ve reportes).
  const ventas = useConsulta(
    esAdmin
      ? () =>
          reportesApi.resumen({
            desde: fechaLima(-13),
            hasta: fechaLima(),
            sucursalId: sucursalId ?? undefined,
          })
      : null,
    [esAdmin, sucursalId, version, accion?.version],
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

  const hoyVentas = useMemo(() => {
    const dias = ventas.datos?.porDia ?? [];
    const hoy = dias.at(-1);
    const ayer = dias.at(-2);
    if (!hoy) return null;
    return {
      total: hoy.total,
      cantidad: hoy.cantidad,
      cambioTotal: ayer ? variacion(hoy.total, ayer.total) : null,
      cambioCantidad: ayer ? variacion(hoy.cantidad, ayer.cantidad) : null,
    };
  }, [ventas.datos]);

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
        tono: "alerta",
        etiqueta: "Vencido",
        titulo: lote.producto,
        detalle: `${lote.cantidad} und. · ${textoVencimiento(lote.diasParaVencer)}`,
        foto: { productoId: lote.productoId, tieneFoto: true, categoria: "" },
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
        tono: "alerta",
        etiqueta: "Sin stock",
        titulo: fila.producto.nombre,
        detalle: `El mínimo es ${fila.stockMinimo} ${fila.stockMinimo === 1 ? "unidad" : "unidades"}`,
        foto: {
          productoId: fila.producto.id,
          tieneFoto: fila.producto.tieneFoto,
          categoria: fila.producto.categoria,
        },
        accion: reponer(fila.producto.id),
      });
    }

    for (const lote of porVencer.datos?.datos ?? []) {
      lista.push({
        id: `p-${lote.id}`,
        urgencia: lote.diasParaVencer === 0 ? 1.5 : 2,
        tono: "aviso",
        etiqueta: "Por vencer",
        titulo: lote.producto,
        detalle: `${textoVencimiento(lote.diasParaVencer)} · ${lote.cantidad} und.${lote.vencimiento ? ` · ${formatoFecha(lote.vencimiento)}` : ""}`,
        foto: { productoId: lote.productoId, tieneFoto: true, categoria: "" },
      });
    }

    for (const fila of bajoMinimo.datos?.datos ?? []) {
      lista.push({
        id: `b-${fila.producto.id}`,
        urgencia: 3,
        tono: "info",
        etiqueta: "Bajo stock",
        titulo: fila.producto.nombre,
        detalle: `Quedan ${fila.disponible} de ${fila.stockMinimo}`,
        foto: {
          productoId: fila.producto.id,
          tieneFoto: fila.producto.tieneFoto,
          categoria: fila.producto.categoria,
        },
        accion: reponer(fila.producto.id),
      });
    }

    return lista.sort((a, b) => a.urgencia - b.urgencia);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vencidos.datos, sinStock.datos, porVencer.datos, bajoMinimo.datos, accion]);

  const r = resumen.datos;
  const cargandoPendientes = !vencidos.datos || !porVencer.datos || !sinStock.datos || !bajoMinimo.datos;
  const atendiendo = (cajas.datos?.datos ?? []).filter((caja) => caja.sesionAbierta);
  const ultimoDia = tendencia.datos?.datos.at(-1);
  const entradasHoy = ultimoDia ? ultimoDia.ingresos + ultimoDia.ajustesPositivos : undefined;
  const salidasHoy = ultimoDia ? ultimoDia.mermas + ultimoDia.bajas + ultimoDia.ajustesNegativos : undefined;

  const acciones = [
    {
      clave: "venta",
      texto: "Registrar venta",
      icono: ShoppingCart,
      estilo: "bg-cereza-100 text-cereza-700",
      href: "/vender/",
      permiso: "ventas.registrar",
    },
    {
      clave: "ingreso",
      texto: "Registrar ingreso",
      icono: ArrowDownToLine,
      estilo: "bg-pistacho-100 text-pistacho-700",
      permiso: "inventario.ingresar",
    },
    {
      clave: "merma",
      texto: "Registrar merma",
      icono: ArrowUpFromLine,
      estilo: "bg-caramelo-100 text-caramelo-700",
      permiso: "inventario.merma",
    },
    {
      clave: "ajuste",
      texto: "Ajustar stock",
      icono: RefreshCcw,
      estilo: "bg-arandano-100 text-arandano-600",
      permiso: "inventario.ajustar",
    },
    {
      clave: "producto",
      texto: "Nuevo producto",
      icono: PackagePlus,
      estilo: "bg-hoja-100 text-hoja-800",
      href: "/catalogo/",
      permiso: "catalogo.gestionar",
    },
  ] as const;

  return (
    <>
      {/* ─────────────── Banda de hoy ─────────────── */}
      <section className="inicio-cabecera -mx-4 -mt-5 sm:-mx-6 lg:-mx-10 lg:-mt-9">
        <div className="px-4 pt-5 pb-5 sm:px-6 lg:px-10 lg:pt-7 lg:pb-7">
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
              <h1 className="mt-0.5 font-display text-[32px] leading-tight font-semibold tracking-[-0.04em] lg:text-[46px]">
                {saludo()}, {usuario?.nombre.split(" ")[0]}{" "}
                <motion.span
                  className="inline-block text-cereza-600"
                  aria-hidden
                  animate={{ scale: [1, 1.15, 1] }}
                  transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 2.4 }}
                >
                  ♡
                </motion.span>
              </h1>
              <p className="mt-0.5 text-sm text-chocolate-500">
                Así va {ubicacion?.nombre ?? "tu negocio"} hoy.
              </p>
            </motion.div>

            {consulta && (
              <dl className="mt-5 grid grid-cols-2 gap-2.5 lg:gap-3 xl:grid-cols-4">
                {esAdmin ? (
                  <>
                    <Cifra
                      orden={0}
                      titulo="Ventas de hoy"
                      valor={hoyVentas?.total}
                      formato={formatoSoles}
                      tendencia={hoyVentas?.cambioTotal}
                      detalle="vs. ayer"
                      icono={Wallet}
                      tono="cereza"
                    />
                    <Cifra
                      orden={1}
                      titulo="Ventas realizadas"
                      valor={hoyVentas?.cantidad}
                      tendencia={hoyVentas?.cambioCantidad}
                      detalle="vs. ayer"
                      icono={ShoppingBag}
                      tono="pistacho"
                    />
                  </>
                ) : (
                  <>
                    <Cifra
                      orden={0}
                      titulo="Requieren atención"
                      valor={cargandoPendientes ? undefined : pendientes.length}
                      detalle={pendientes.length === 0 ? "Todo en orden" : "Revisa la lista"}
                      icono={BellRing}
                      tono="cereza"
                    />
                    <Cifra
                      orden={1}
                      titulo="Productos con stock"
                      valor={r ? r.normales + r.bajoMinimo : undefined}
                      detalle={r ? `de ${r.productos} del catálogo` : ""}
                      icono={Package}
                      tono="pistacho"
                    />
                  </>
                )}
                <Cifra
                  orden={2}
                  titulo="Productos bajos"
                  valor={r ? r.bajoMinimo + r.agotados : undefined}
                  detalle={r ? `${r.agotados} sin stock` : ""}
                  icono={PackageX}
                  tono="caramelo"
                />
                <Cifra
                  orden={3}
                  titulo="Vencen en 3 días"
                  valor={r?.porVencer}
                  detalle={
                    r?.vencidos ? `y ${r.vencidos} ya vencido${r.vencidos > 1 ? "s" : ""}` : "Nada vencido"
                  }
                  icono={AlarmClock}
                  tono="arandano"
                />
              </dl>
            )}

            {atendiendo.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
                <span className="text-chocolate-500">Atendiendo ahora:</span>
                {atendiendo.map((caja) => (
                  <span
                    key={caja.id}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1 shadow-sm ring-1 ring-chocolate-100 ring-inset"
                  >
                    <span className="size-1.5 animate-pulse rounded-full bg-pistacho-500" />
                    {caja.sesionAbierta!.responsable.split(" ")[0]} · {caja.nombre} · desde{" "}
                    {formatoHora(caja.sesionAbierta!.abiertaEn)}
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
        <div className="dashboard-grid mt-4 grid items-stretch gap-4 xl:grid-cols-12">
          {/* ─────────────── Ventas (admin) o movimientos ─────────────── */}
          <Bloque orden={0} className="xl:col-span-5">
            {esAdmin ? (
              <Seccion
                titulo="Ventas"
                descripcion="Últimos 14 días, todo el negocio."
                className="dashboard-panel h-full"
                accion={
                  <Link
                    href="/reportes/"
                    className="flex items-center gap-1 text-sm font-semibold text-cereza-700 hover:underline"
                  >
                    Reportes <ArrowRight className="size-4" />
                  </Link>
                }
              >
                {ventas.datos ? (
                  <GraficoVentas datos={ventas.datos.porDia} />
                ) : (
                  <Esqueleto className="h-56" />
                )}
              </Seccion>
            ) : (
              <PanelMovimientos
                rango={rango}
                setRango={setRango}
                datos={tendencia.datos?.datos}
                entradas={entradasHoy}
                salidas={salidasHoy}
              />
            )}
          </Bloque>

          {/* ─────────────── Estado del inventario ─────────────── */}
          <Bloque orden={1} className="xl:col-span-3">
            <Seccion
              titulo="Estado del inventario"
              descripcion="Stock actual de esta ubicación."
              className="dashboard-panel h-full"
            >
              {r ? <SaludInventario resumen={r} /> : <Esqueleto className="h-52" />}
            </Seccion>
          </Bloque>

          {/* ─────────────── Requiere atención ─────────────── */}
          <Bloque orden={2} className="xl:col-span-4">
            <Seccion
              titulo="Requiere atención"
              descripcion={
                cargandoPendientes
                  ? "Revisando…"
                  : `${pendientes.length} ${pendientes.length === 1 ? "pendiente" : "pendientes"} hoy`
              }
              className="h-full"
              sinRelleno
              accion={
                <Link
                  href="/inventario/?vista=vencimientos"
                  className="flex items-center gap-1 text-sm font-semibold text-cereza-700 hover:underline"
                >
                  Ver todo <ArrowRight className="size-4" />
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
                <ul className="mt-2 flex flex-col gap-1 px-3 pb-3">
                  {pendientes.slice(0, 4).map((p, i) => (
                    <motion.li
                      key={p.id}
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, delay: 0.25 + i * 0.05 }}
                      className="flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-harina"
                    >
                      <FotoProducto {...p.foto} className="size-12 shadow-sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] leading-snug font-semibold">{p.titulo}</p>
                        <p className="truncate text-xs text-chocolate-500">{p.detalle}</p>
                        {p.accion && (
                          <button
                            type="button"
                            onClick={p.accion.ejecutar}
                            className="mt-0.5 text-xs font-semibold text-cereza-700 hover:underline"
                          >
                            {p.accion.texto} →
                          </button>
                        )}
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          p.tono === "alerta"
                            ? "bg-cereza-100 text-cereza-700"
                            : p.tono === "aviso"
                              ? "bg-caramelo-100 text-caramelo-700"
                              : "bg-arandano-100 text-arandano-600"
                        }`}
                      >
                        {p.etiqueta}
                      </span>
                    </motion.li>
                  ))}
                </ul>
              )}
              {pendientes.length > 4 && (
                <Link
                  href="/inventario/"
                  className="block border-t border-chocolate-100 px-5 py-2.5 text-sm font-semibold text-cereza-700 hover:bg-cereza-50"
                >
                  {pendientes.length - 4} más en Inventario <ArrowRight className="ml-1 inline size-3.5" />
                </Link>
              )}
            </Seccion>
          </Bloque>

          {/* ─────────────── Entradas y salidas / Más vendidos ─────────────── */}
          {esAdmin && (
            <Bloque orden={3} className="xl:col-span-6">
              <PanelMovimientos
                rango={rango}
                setRango={setRango}
                datos={tendencia.datos?.datos}
                entradas={entradasHoy}
                salidas={salidasHoy}
              />
            </Bloque>
          )}
          {esAdmin && (
            <Bloque orden={4} className="xl:col-span-6">
              <Seccion
                titulo="Productos más vendidos"
                descripcion="Últimos 14 días, por unidades."
                className="h-full"
              >
                {!ventas.datos ? (
                  <Esqueleto className="h-48" />
                ) : ventas.datos.productos.length === 0 ? (
                  <EstadoVacio
                    compacto
                    icono={<Trophy />}
                    titulo="Aún sin ventas"
                    texto="Lo más vendido aparecerá aquí."
                  />
                ) : (
                  <MasVendidos productos={ventas.datos.productos.slice(0, 5)} />
                )}
              </Seccion>
            </Bloque>
          )}

          {/* ─────────────── Actividad reciente ─────────────── */}
          <Bloque orden={5} className="xl:col-span-6">
            <Seccion
              titulo="Actividad reciente"
              descripcion="Lo último que registró el equipo."
              sinRelleno
              className="h-full"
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
                <ol className="mt-2 flex flex-col px-4 pb-3 lg:px-5">
                  {recientes.datos.datos.slice(0, 5).map((m, i) => (
                    <Actividad key={m.id} movimiento={m} orden={i} />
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
          </Bloque>

          {/* ─────────────── Acciones rápidas ─────────────── */}
          <Bloque orden={6} className="xl:col-span-6">
            <Seccion
              titulo="Acciones rápidas"
              descripcion="Lo que más haces en el día."
              className="dashboard-panel h-full"
            >
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {acciones
                  .filter((o) => puede(o.permiso) || (o.clave === "producto" && esAdmin))
                  .map((o) => {
                    const contenido = (
                      <>
                        <span
                          className={`grid size-10 place-items-center rounded-xl transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 ${o.estilo}`}
                        >
                          <o.icono className="size-5" strokeWidth={2.1} />
                        </span>
                        <span className="text-sm font-semibold">{o.texto}</span>
                      </>
                    );
                    const clase =
                      "presionable group flex items-center gap-2.5 rounded-2xl bg-harina/70 p-3 text-left ring-1 ring-chocolate-100 transition-all ring-inset hover:-translate-y-0.5 hover:bg-white hover:shadow-[var(--shadow-panel)]";
                    return "href" in o ? (
                      <Link key={o.clave} href={o.href} className={clase}>
                        {contenido}
                      </Link>
                    ) : (
                      accion && (
                        <button
                          key={o.clave}
                          type="button"
                          onClick={() => accion.abrir({ tipo: o.clave })}
                          className={clase}
                        >
                          {contenido}
                        </button>
                      )
                    );
                  })}
              </div>
            </Seccion>
          </Bloque>
        </div>
      )}
    </>
  );
}

// ─────────────────────────────── Piezas ───────────────────────────────

function PanelMovimientos({
  rango,
  setRango,
  datos,
  entradas,
  salidas,
}: {
  rango: Rango;
  setRango: (r: Rango) => void;
  datos: import("./api").TendenciaDia[] | undefined;
  entradas: number | undefined;
  salidas: number | undefined;
}) {
  return (
    <Seccion
      titulo="Entradas y salidas"
      descripcion="Movimientos de stock en unidades."
      className="dashboard-panel dashboard-chart h-full"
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
      <div className="mb-3 grid grid-cols-2 gap-2.5">
        <div className="flex items-center gap-3 rounded-2xl bg-pistacho-100/70 p-3">
          <span className="grid size-9 place-items-center rounded-xl bg-white text-pistacho-700 shadow-sm">
            <ArrowDownToLine className="size-[18px]" />
          </span>
          <div>
            <p className="text-xs text-pistacho-700">Entradas hoy</p>
            <p className="cifra font-display text-2xl leading-none font-bold text-chocolate-900">
              {entradas === undefined ? "—" : <CifraAnimada valor={entradas} />}{" "}
              <span className="text-sm font-normal">und.</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl bg-cereza-100/70 p-3">
          <span className="grid size-9 place-items-center rounded-xl bg-white text-cereza-700 shadow-sm">
            <ArrowUpFromLine className="size-[18px]" />
          </span>
          <div>
            <p className="text-xs text-cereza-700">Salidas hoy</p>
            <p className="cifra font-display text-2xl leading-none font-bold text-chocolate-900">
              {salidas === undefined ? "—" : <CifraAnimada valor={salidas} />}{" "}
              <span className="text-sm font-normal">und.</span>
            </p>
          </div>
        </div>
      </div>
      {datos ? (
        datos.some((d) => d.ingresos + d.mermas + d.bajas + d.ajustesPositivos + d.ajustesNegativos > 0) ? (
          <GraficoMovimientos datos={datos.slice(-Number(rango))} />
        ) : (
          <EstadoVacio
            compacto
            icono={<TrendingUp />}
            titulo="Aún no hay movimientos"
            texto="Cuando registres ingresos o mermas, aquí verás cómo cambia el stock día a día."
          />
        )
      ) : (
        <Esqueleto className="h-56" />
      )}
    </Seccion>
  );
}

function GraficoVentas({ datos }: { datos: { fecha: string; cantidad: number; total: number }[] }) {
  const reducir = useReducedMotion();
  const filas = datos.map((d) => ({ ...d, etiqueta: diaCorto.format(new Date(`${d.fecha}T12:00:00Z`)) }));
  const total = datos.reduce((s, d) => s + d.total, 0);

  return (
    <>
      <p className="-mt-1 mb-2 text-sm text-chocolate-500">
        <span className="cifra font-display text-2xl font-bold text-chocolate-900">
          <CifraAnimada valor={total} formato={formatoSoles} />
        </span>{" "}
        en el periodo
      </p>
      <div className="h-[220px] w-full">
        <ResponsiveContainer>
          <AreaChart data={filas} margin={{ top: 8, right: 6, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="relleno-inicio" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={COLOR.caramelo} stopOpacity={0.35} />
                <stop offset="100%" stopColor={COLOR.caramelo} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={COLOR.rejilla} strokeDasharray="3 4" />
            <XAxis dataKey="etiqueta" tick={ejeTexto} tickLine={false} axisLine={false} minTickGap={18} />
            <YAxis
              tick={ejeTexto}
              tickLine={false}
              axisLine={false}
              width={52}
              tickFormatter={(v) => `S/ ${v}`}
            />
            <Tooltip
              cursor={{ stroke: COLOR.caramelo, strokeDasharray: "3 3" }}
              content={({ active, payload }) => {
                const dia = payload?.[0]?.payload as (typeof filas)[number] | undefined;
                if (!active || !dia) return null;
                return (
                  <CajaTooltip
                    titulo={formatoFechaLarga(dia.fecha)}
                    filas={[
                      { color: COLOR.caramelo, nombre: "Vendido", valor: formatoSoles(dia.total) },
                      { color: COLOR.cereza, nombre: "Ventas", valor: dia.cantidad },
                    ]}
                  />
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="total"
              stroke={COLOR.caramelo}
              strokeWidth={2.5}
              fill="url(#relleno-inicio)"
              dot={{ r: 3, fill: "#fff", stroke: COLOR.caramelo, strokeWidth: 2 }}
              activeDot={{ r: 6, fill: COLOR.caramelo, stroke: "#fff", strokeWidth: 2 }}
              isAnimationActive={!reducir}
              animationDuration={1000}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}

function MasVendidos({
  productos,
}: {
  productos: { productoId: string; nombre: string; unidades: number; total: number }[];
}) {
  const maximo = Math.max(1, ...productos.map((p) => p.unidades));
  return (
    <ol className="flex flex-col gap-3">
      {productos.map((p, i) => (
        <motion.li
          key={p.productoId}
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.3, delay: 0.3 + i * 0.05 }}
          className="flex items-center gap-3"
        >
          <span
            className={`cifra grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${i === 0 ? "bg-caramelo-500 text-white" : "bg-caramelo-100 text-caramelo-700"}`}
          >
            {i + 1}
          </span>
          <FotoProducto productoId={p.productoId} tieneFoto categoria="" className="size-11 shadow-sm" />
          <div className="min-w-0 flex-1">
            <div className="flex justify-between gap-3 text-[14px]">
              <span className="truncate font-medium">{p.nombre}</span>
              <span className="cifra shrink-0 font-semibold">{p.unidades} und.</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-caramelo-100">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-caramelo-500 to-cereza-500"
                initial={{ width: 0 }}
                animate={{ width: `${(p.unidades / maximo) * 100}%` }}
                transition={{ duration: 0.8, delay: 0.35 + i * 0.05, ease: [0.23, 1, 0.32, 1] }}
              />
            </div>
          </div>
        </motion.li>
      ))}
    </ol>
  );
}

function Cifra({
  titulo,
  valor,
  detalle,
  formato,
  tendencia,
  icono: Icono,
  tono,
  orden,
}: {
  titulo: string;
  valor: number | undefined;
  detalle: string;
  formato?: (n: number) => string;
  tendencia?: number | null;
  icono: LucideIcon;
  tono: "cereza" | "pistacho" | "caramelo" | "arandano";
  orden: number;
}) {
  const tonos = {
    cereza: "bg-cereza-100 text-cereza-700",
    pistacho: "bg-pistacho-100 text-pistacho-700",
    caramelo: "bg-caramelo-100 text-caramelo-700",
    arandano: "bg-arandano-100 text-arandano-600",
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.1 + orden * 0.06, ease: [0.23, 1, 0.32, 1] }}
      className="tarjeta flex min-w-0 items-center gap-3 bg-white/95 p-3 sm:p-4"
    >
      <span
        className={`grid size-10 shrink-0 place-items-center rounded-full sm:size-12 ${tonos[tono]}`}
        aria-hidden
      >
        <Icono className="size-[18px] sm:size-5" strokeWidth={2} />
      </span>
      <div className="flex min-w-0 flex-col">
        <dd className="cifra font-display text-[22px] leading-none font-semibold text-chocolate-900 sm:text-[28px]">
          {valor === undefined ? (
            <Esqueleto className="h-7 w-14 opacity-40" />
          ) : (
            <CifraAnimada valor={valor} formato={formato} />
          )}
        </dd>
        <dt className="mt-1 truncate text-xs font-semibold text-chocolate-800 sm:text-[13px]">{titulo}</dt>
        <dd className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-chocolate-500 sm:text-xs">
          {tendencia !== undefined && tendencia !== null && !(tendencia === 0 && valor === 0) && (
            <span
              className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold ${tendencia >= 0 ? "bg-pistacho-100 text-pistacho-700" : "bg-cereza-100 text-cereza-700"}`}
            >
              {tendencia >= 0 ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
              {tendencia > 0 ? "+" : ""}
              {tendencia}%
            </span>
          )}
          {detalle}
        </dd>
      </div>
    </motion.div>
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

const ICONO_MOVIMIENTO = {
  INGRESO: ArrowDownToLine,
  MERMA: ArrowUpFromLine,
  AJUSTE: RefreshCcw,
  BAJA_VENCIMIENTO: AlarmClock,
  VENTA: ShoppingCart,
  ANULACION_VENTA: PackageX,
} as const;

/** Un movimiento contado como una frase: quién hizo qué, cuánto y por qué. */
function Actividad({ movimiento, orden }: { movimiento: Movimiento; orden: number }) {
  const { color } = COLOR_MOVIMIENTO[movimiento.tipo];
  const Icono = ICONO_MOVIMIENTO[movimiento.tipo];
  const cantidad = Math.abs(movimiento.cantidad);
  const hoy = fechaLima();
  const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(
    new Date(movimiento.creadoEn),
  );

  return (
    <motion.li
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: 0.35 + orden * 0.04 }}
      className="flex items-center gap-3 border-b border-chocolate-100 py-2.5 last:border-0"
    >
      <span
        className="grid size-9 shrink-0 place-items-center rounded-xl"
        style={{ background: `color-mix(in srgb, ${color} 14%, white)`, color }}
      >
        <Icono className="size-4" />
      </span>
      <div className="min-w-0 flex-1 text-[13px] leading-snug">
        <p className="truncate text-chocolate-800">
          <span className="font-semibold text-chocolate-900">{movimiento.responsable.split(" ")[0]}</span>{" "}
          {VERBO[movimiento.tipo]}{" "}
          <span className="font-semibold text-chocolate-900">
            {movimiento.tipo === "AJUSTE" ? `${movimiento.cantidad > 0 ? "+" : "−"}${cantidad}` : cantidad}{" "}
            {movimiento.producto}
          </span>
        </p>
        <p className="mt-0.5 truncate text-xs text-chocolate-500">
          {dia === hoy
            ? `Hoy, ${formatoHora(movimiento.creadoEn)}`
            : `${formatoFecha(dia)}, ${formatoHora(movimiento.creadoEn)}`}
          {movimiento.motivo && ` · ${movimiento.motivo}`}
        </p>
      </div>
    </motion.li>
  );
}
