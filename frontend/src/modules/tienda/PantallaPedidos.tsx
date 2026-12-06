"use client";

import {
  BellRing,
  Check,
  ChefHat,
  Clock,
  ConciergeBell,
  HandCoins,
  LoaderCircle,
  QrCode,
  Receipt,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import Link from "next/link";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { formatoSoles } from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Encabezado, EstadoVacio } from "@/shared/ui/Elementos";
import { cajaApi } from "../caja/api";
import { Cobro } from "../ventas/PantallaVender";
import { type PedidoMesa, tiendaApi } from "./api";
import { usePedidosActivos } from "./usePedidosMesa";
import { useModuloTienda } from "./useModuloTienda";

type Columna = "PENDIENTE" | "EN_PREPARACION" | "LISTO";
type Vista = Columna | "CUENTAS";

const COLUMNAS: {
  estado: Columna;
  titulo: string;
  /** Nombre corto para las pestañas del celular. */
  corto: string;
  vacio: string;
  icono: ReactNode;
  tono: string;
  punto: string;
}[] = [
  {
    estado: "PENDIENTE",
    titulo: "Nuevos",
    corto: "Nuevos",
    vacio: "Cuando una mesa pida desde su QR, aparecerá aquí.",
    icono: <BellRing className="size-4" />,
    tono: "bg-cereza-50 text-cereza-700",
    punto: "bg-cereza-500",
  },
  {
    estado: "EN_PREPARACION",
    titulo: "En preparación",
    corto: "En preparación",
    vacio: "Acepta un pedido para empezar a prepararlo.",
    icono: <ChefHat className="size-4" />,
    tono: "bg-caramelo-100 text-caramelo-700",
    punto: "bg-caramelo-500",
  },
  {
    estado: "LISTO",
    titulo: "Listos para servir",
    corto: "Listos",
    vacio: "Los pedidos listos esperan aquí hasta que la mesa pague.",
    icono: <ConciergeBell className="size-4" />,
    tono: "bg-pistacho-100 text-pistacho-700",
    punto: "bg-pistacho-500",
  },
];

interface Cuenta {
  mesa: { id: string; nombre: string };
  sucursalId: string;
  pedidos: PedidoMesa[];
  lineas: { nombre: string; cantidad: number }[];
  total: number;
  listos: boolean;
}

/**
 * Pedidos de las mesas: se aceptan, se preparan y se marcan listos. Cada mesa
 * junta su cuenta, que se cobra con una sola venta en la caja de quien cobra.
 */
export function PantallaPedidos() {
  const moduloTienda = useModuloTienda();
  const { ubicacion } = useSesion();
  const avisar = useAvisos();
  const sucursalId = ubicacion?.sucursalId ?? undefined;
  const { pedidos, setPedidos, refrescar } = usePedidosActivos(moduloTienda ? sucursalId : undefined);
  const caja = useConsulta(() => cajaApi.sesionActual(), []);
  const [vista, setVista] = useState<Vista>("PENDIENTE");
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [cobrando, setCobrando] = useState<Cuenta | null>(null);

  const porEstado = (estado: Columna) => (pedidos ?? []).filter((p) => p.estado === estado);
  const cuentas = useMemo(() => agruparCuentas(pedidos ?? []), [pedidos]);
  const sesion = caja.datos?.sesion ?? null;

  async function cambiar(pedido: PedidoMesa, accion: "aceptar" | "listo" | "descartar") {
    setOcupado(pedido.id);
    try {
      const actualizado = await tiendaApi[accion](pedido.id);
      setPedidos((actuales) =>
        accion === "descartar"
          ? (actuales ?? []).filter((p) => p.id !== pedido.id)
          : (actuales ?? []).map((p) => (p.id === pedido.id ? { ...p, estado: actualizado.estado } : p)),
      );
      if (accion === "descartar") avisar(`Pedido de ${pedido.mesa.nombre} descartado`);
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo actualizar el pedido.", "error");
      void refrescar();
    } finally {
      setOcupado(null);
    }
  }

  if (moduloTienda === false) {
    return (
      <>
        <Encabezado titulo="Pedidos" />
        <EstadoVacio
          icono={<QrCode />}
          titulo="La tienda virtual no está activa"
          texto="Con la tienda virtual, tus clientes piden desde el QR de su mesa y los pedidos llegan aquí."
        />
      </>
    );
  }

  const contador = (v: Vista) => (v === "CUENTAS" ? cuentas.length : porEstado(v).length);

  return (
    <>
      <Encabezado
        titulo="Pedidos"
        subtitulo={
          ubicacion
            ? `Lo que piden las mesas de ${ubicacion.nombre}. Se actualiza solo y suena al llegar uno nuevo.`
            : "Lo que piden las mesas. Se actualiza solo y suena al llegar uno nuevo."
        }
        acciones={<EstadoCaja sesion={sesion} />}
      />
      <div className="-mt-3 mb-5 lg:hidden">
        <EstadoCaja sesion={sesion} />
      </div>

      {/* En el celular y la tableta: una columna a la vez */}
      <div
        role="tablist"
        aria-label="Estado de los pedidos"
        className="sin-barra -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 xl:hidden"
      >
        {[
          ...COLUMNAS.map((c) => ({ v: c.estado as Vista, t: c.corto })),
          { v: "CUENTAS" as Vista, t: "Cuentas" },
        ].map(({ v, t }) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={vista === v}
            onClick={() => setVista(v)}
            className="relative flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold"
          >
            {vista === v && (
              <motion.span
                layoutId="pestana-pedidos"
                className="absolute inset-0 rounded-full bg-hoja-800"
                transition={{ type: "spring", bounce: 0.18, duration: 0.4 }}
              />
            )}
            <span className={`relative ${vista === v ? "text-crema" : "text-chocolate-700"}`}>{t}</span>
            {contador(v) > 0 && (
              <span
                className={`cifra relative grid min-w-5 place-items-center rounded-full px-1.5 text-xs ${vista === v ? "bg-crema text-hoja-900" : v === "PENDIENTE" ? "bg-cereza-600 text-white" : "bg-chocolate-200 text-chocolate-800"}`}
              >
                {contador(v)}
              </span>
            )}
          </button>
        ))}
      </div>

      {pedidos === null ? (
        <div className="grid place-items-center py-24 text-chocolate-500">
          <LoaderCircle className="size-6 animate-spin" />
        </div>
      ) : (
        <LayoutGroup>
          <div className="grid gap-5 xl:grid-cols-[1fr_1fr_1fr_300px] xl:gap-4 2xl:grid-cols-[1fr_1fr_1fr_340px] 2xl:gap-5">
            {COLUMNAS.map((columna) => (
              <section
                key={columna.estado}
                aria-label={columna.titulo}
                className={`${vista === columna.estado ? "block" : "hidden"} min-w-0 xl:block`}
              >
                <h2 className="mb-3 hidden items-center gap-2 text-[15px] font-semibold xl:flex">
                  <span className={`grid size-7 place-items-center rounded-lg ${columna.tono}`}>
                    {columna.icono}
                  </span>
                  {columna.titulo}
                  <span className="cifra ml-auto text-sm font-normal text-chocolate-500">
                    {porEstado(columna.estado).length}
                  </span>
                </h2>
                <ul className="flex min-h-24 flex-col gap-3 rounded-[var(--radius-panel)] bg-harina-200/60 p-2.5">
                  <AnimatePresence initial={false} mode="popLayout">
                    {porEstado(columna.estado).map((pedido) => (
                      <motion.li
                        key={pedido.id}
                        layout
                        layoutId={pedido.id}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ type: "spring", bounce: 0.15, duration: 0.45 }}
                      >
                        <TarjetaPedido
                          pedido={pedido}
                          punto={columna.punto}
                          ocupado={ocupado === pedido.id}
                          alCambiar={(accion) => cambiar(pedido, accion)}
                        />
                      </motion.li>
                    ))}
                  </AnimatePresence>
                  {porEstado(columna.estado).length === 0 && (
                    <li className="px-4 py-8 text-center text-sm text-chocolate-500">{columna.vacio}</li>
                  )}
                </ul>
              </section>
            ))}

            <section
              aria-label="Cuentas por mesa"
              className={`${vista === "CUENTAS" ? "block" : "hidden"} min-w-0 xl:block`}
            >
              <h2 className="mb-3 hidden items-center gap-2 text-[15px] font-semibold xl:flex">
                <span className="grid size-7 place-items-center rounded-lg bg-hoja-100 text-hoja-800">
                  <Receipt className="size-4" />
                </span>
                Cuentas por mesa
              </h2>
              <div className="flex flex-col gap-3 xl:sticky xl:top-6">
                <AnimatePresence initial={false}>
                  {cuentas.map((cuenta) => (
                    <motion.div
                      key={cuenta.mesa.id}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                    >
                      <TarjetaCuenta
                        cuenta={cuenta}
                        puedeCobrar={sesion?.sucursal.id === cuenta.sucursalId}
                        alCobrar={() => setCobrando(cuenta)}
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
                {cuentas.length === 0 && (
                  <p className="rounded-[var(--radius-panel)] bg-harina-200/60 px-4 py-8 text-center text-sm text-chocolate-500">
                    Al aceptar un pedido, se suma a la cuenta de su mesa.
                  </p>
                )}
              </div>
            </section>
          </div>
        </LayoutGroup>
      )}

      <Cobro
        abierto={cobrando !== null}
        titulo={cobrando ? `Cobrar ${cobrando.mesa.nombre}` : "Cobrar"}
        total={cobrando?.total ?? 0}
        textoListo="Volver a pedidos"
        registrar={async (clave, pagos) =>
          (await tiendaApi.cobrarMesa(cobrando!.mesa.id, clave, pagos)).venta
        }
        alCerrar={() => setCobrando(null)}
        alVender={() => void refrescar()}
        alFaltarStock={() => void refrescar()}
      />
    </>
  );
}

/** Junta los pedidos aceptados por mesa. */
function agruparCuentas(pedidos: PedidoMesa[]): Cuenta[] {
  const porMesa = new Map<string, Cuenta>();
  for (const pedido of pedidos) {
    if (pedido.estado !== "EN_PREPARACION" && pedido.estado !== "LISTO") continue;
    const cuenta = porMesa.get(pedido.mesa.id) ?? {
      mesa: pedido.mesa,
      sucursalId: pedido.sucursalId,
      pedidos: [],
      lineas: [],
      total: 0,
      listos: true,
    };
    cuenta.pedidos.push(pedido);
    cuenta.total = Math.round((cuenta.total + pedido.total) * 100) / 100;
    cuenta.listos &&= pedido.estado === "LISTO";
    for (const linea of pedido.lineas) {
      const igual = cuenta.lineas.find((l) => l.nombre === linea.nombre);
      if (igual) igual.cantidad += linea.cantidad;
      else cuenta.lineas.push({ nombre: linea.nombre, cantidad: linea.cantidad });
    }
    porMesa.set(pedido.mesa.id, cuenta);
  }
  return [...porMesa.values()].sort((a, b) =>
    a.mesa.nombre.localeCompare(b.mesa.nombre, "es", { numeric: true }),
  );
}

// ───────────────────────────── Piezas ─────────────────────────────

function EstadoCaja({
  sesion,
}: {
  sesion: { caja: { nombre: string }; sucursal: { nombre: string } } | null;
}) {
  return sesion ? (
    <span className="inline-flex items-center gap-2 rounded-full bg-superficie px-3 py-1.5 text-sm font-medium text-chocolate-700 ring-1 ring-chocolate-200">
      <span className="size-2 rounded-full bg-pistacho-500" />
      Cobras en {sesion.caja.nombre} · {sesion.sucursal.nombre}
    </span>
  ) : (
    <Link
      href="/caja/"
      className="inline-flex items-center gap-2 rounded-full bg-caramelo-100 px-3 py-1.5 text-sm font-semibold text-caramelo-700"
    >
      <HandCoins className="size-4" /> Abre tu caja para cobrar
    </Link>
  );
}

function TarjetaPedido({
  pedido,
  punto,
  ocupado,
  alCambiar,
}: {
  pedido: PedidoMesa;
  punto: string;
  ocupado: boolean;
  alCambiar: (accion: "aceptar" | "listo" | "descartar") => void;
}) {
  const ahora = useAhora();
  const minutos = Math.floor((ahora - new Date(pedido.creadoEn).getTime()) / 60_000);
  const venceEn = Math.max(0, Math.ceil((new Date(pedido.venceEn).getTime() - ahora) / 60_000));
  const nuevo = pedido.estado === "PENDIENTE";
  const [confirmarDescarte, setConfirmarDescarte] = useState(false);

  return (
    <article className="rounded-2xl bg-superficie p-4 shadow-[0_1px_2px_rgb(28_46_38/0.05),0_10px_24px_-18px_rgb(28_52_41/0.35)] ring-1 ring-chocolate-200/60">
      <div className="flex items-start gap-3">
        <span className="relative mt-2 flex size-2.5 shrink-0">
          {nuevo && (
            <span
              className={`absolute inset-0 animate-ping rounded-full opacity-60 motion-reduce:hidden ${punto}`}
            />
          )}
          <span className={`relative size-2.5 rounded-full ${punto}`} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="truncate font-display text-[20px] leading-tight font-semibold">
              {pedido.mesa.nombre}
            </h3>
            <span className="cifra shrink-0 text-[15px] font-bold">{formatoSoles(pedido.total)}</span>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-chocolate-500">
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" />
              {haceCuanto(minutos)}
            </span>
            {nuevo && (
              <span
                className={`rounded-full px-2 py-0.5 font-semibold ${venceEn <= 3 ? "bg-cereza-50 text-cereza-700" : "bg-chocolate-100 text-chocolate-600"}`}
              >
                Vence en {venceEn} min
              </span>
            )}
          </p>
        </div>
      </div>

      <ul className="mt-3 space-y-1 border-t border-dashed border-chocolate-200 pt-3 text-[14.5px]">
        {pedido.lineas.map((linea) => (
          <li key={linea.productoId} className="flex gap-2">
            <span className="cifra w-7 shrink-0 font-bold text-chocolate-900">{linea.cantidad}×</span>
            <span className="min-w-0 text-chocolate-800">{linea.nombre}</span>
          </li>
        ))}
      </ul>
      {pedido.nota && (
        <p className="mt-3 rounded-xl bg-caramelo-100 px-3 py-2 text-[13.5px] text-caramelo-700">
          “{pedido.nota}”
        </p>
      )}

      <div className="mt-4 flex items-center gap-2">
        {confirmarDescarte ? (
          <>
            <span className="flex-1 text-[13px] text-chocolate-600">¿Descartar este pedido?</span>
            <Boton tamano="sm" variante="fantasma" onClick={() => setConfirmarDescarte(false)}>
              No
            </Boton>
            <Boton tamano="sm" variante="peligro" disabled={ocupado} onClick={() => alCambiar("descartar")}>
              Sí, descartar
            </Boton>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setConfirmarDescarte(true)}
              disabled={ocupado}
              aria-label={
                nuevo
                  ? `Rechazar el pedido de ${pedido.mesa.nombre}`
                  : `Descartar el pedido de ${pedido.mesa.nombre}`
              }
              title={nuevo ? "Rechazar" : "Descartar"}
              className="presionable grid size-9 shrink-0 place-items-center rounded-[10px] text-chocolate-500 ring-1 ring-chocolate-200 ring-inset hover:bg-cereza-50 hover:text-cereza-700"
            >
              {nuevo ? <X className="size-4" /> : <Trash2 className="size-4" />}
            </button>
            {pedido.estado === "PENDIENTE" && (
              <Boton tamano="sm" className="flex-1" cargando={ocupado} onClick={() => alCambiar("aceptar")}>
                <Check className="size-4" /> Aceptar
              </Boton>
            )}
            {pedido.estado === "EN_PREPARACION" && (
              <Boton
                tamano="sm"
                variante="oscuro"
                className="flex-1"
                cargando={ocupado}
                onClick={() => alCambiar("listo")}
              >
                <ConciergeBell className="size-4" /> Listo para servir
              </Boton>
            )}
            {pedido.estado === "LISTO" && (
              <span className="flex flex-1 items-center justify-center gap-1.5 text-[13px] font-semibold text-pistacho-700">
                <Check className="size-4" /> Servido · por cobrar
              </span>
            )}
          </>
        )}
      </div>
    </article>
  );
}

function TarjetaCuenta({
  cuenta,
  puedeCobrar,
  alCobrar,
}: {
  cuenta: Cuenta;
  puedeCobrar: boolean;
  alCobrar: () => void;
}) {
  return (
    <article className="overflow-hidden rounded-[var(--radius-panel)] bg-hoja-800 text-crema shadow-[var(--shadow-panel)]">
      <div className="p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-display text-[22px] font-semibold">{cuenta.mesa.nombre}</h3>
          <span className="text-[13px] text-crema/70">
            {cuenta.pedidos.length} {cuenta.pedidos.length === 1 ? "pedido" : "pedidos"}
            {cuenta.listos ? " · todo servido" : ""}
          </span>
        </div>
        <ul className="mt-2 space-y-0.5 text-[14px] text-crema/85">
          {cuenta.lineas.map((linea) => (
            <li key={linea.nombre} className="flex gap-2">
              <span className="cifra w-7 shrink-0 font-semibold">{linea.cantidad}×</span>
              <span className="truncate">{linea.nombre}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="bg-black/15 p-3">
        <button
          type="button"
          onClick={alCobrar}
          disabled={!puedeCobrar}
          className="presionable flex h-12 w-full items-center justify-between rounded-xl bg-crema px-4 font-semibold text-hoja-900 transition-opacity disabled:opacity-50"
        >
          <span className="flex items-center gap-2">
            <HandCoins className="size-[18px]" /> Cobrar
          </span>
          <span className="cifra text-[17px]">{formatoSoles(cuenta.total)}</span>
        </button>
        {!puedeCobrar && (
          <p className="mt-2 px-1 text-[12.5px] text-crema/70">
            Abre tu caja en la sucursal de esta mesa para cobrar.
          </p>
        )}
      </div>
    </article>
  );
}

function haceCuanto(minutos: number) {
  if (minutos < 1) return "Recién llegado";
  if (minutos < 60) return `Hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  return horas < 24 ? `Hace ${horas} h` : "Hace más de un día";
}

/** Hora actual, refrescada cada 20 segundos (para "hace N min"). */
function useAhora() {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const intervalo = setInterval(() => setAhora(Date.now()), 20_000);
    return () => clearInterval(intervalo);
  }, []);
  return ahora;
}
