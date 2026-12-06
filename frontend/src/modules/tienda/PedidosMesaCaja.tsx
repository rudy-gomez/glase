"use client";

import { BellRing, LoaderCircle, ShoppingBasket, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { formatoSoles } from "@/shared/formato";
import { sonarTimbre } from "@/shared/sonidos";
import { useAvisos } from "@/shared/ui/Avisos";
import { type PedidoMesa, tiendaApi } from "./api";

/** Cada cuánto se revisan los pedidos nuevos mientras la caja está abierta. */
const INTERVALO_MS = 10_000;

/**
 * Pedidos que llegan desde las mesas de la sucursal. No son ventas: el cajero
 * los carga al carrito y cobra como siempre, o los descarta. Los que nadie
 * toca vencen solos a los 15 minutos.
 */
export function PedidosMesaCaja({
  sucursalId,
  alCargar,
}: {
  sucursalId: string;
  /** Pasa las líneas al carrito; devuelve false si no se pudo (carrito ocupado). */
  alCargar: (pedido: PedidoMesa) => Promise<boolean>;
}) {
  const avisar = useAvisos();
  const [pedidos, setPedidos] = useState<PedidoMesa[]>([]);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const vistos = useRef<Set<string> | null>(null);

  const revisar = useCallback(async () => {
    const { datos } = await tiendaApi.pendientes(sucursalId).catch(() => ({ datos: null }));
    if (!datos) return;
    // Suena solo por pedidos nuevos, no por los que ya estaban al abrir la pantalla.
    if (vistos.current && datos.some((p) => !vistos.current!.has(p.id))) sonarTimbre();
    vistos.current = new Set(datos.map((p) => p.id));
    setPedidos(datos);
  }, [sucursalId]);

  useEffect(() => {
    vistos.current = null;
    void revisar();
    const intervalo = setInterval(() => {
      if (document.visibilityState === "visible") void revisar();
    }, INTERVALO_MS);
    return () => clearInterval(intervalo);
  }, [revisar]);

  async function cerrar(pedido: PedidoMesa, accion: "cargar" | "descartar") {
    setOcupado(pedido.id);
    try {
      if (accion === "cargar") {
        if (!(await alCargar(pedido))) return;
      } else {
        await tiendaApi.descartar(pedido.id);
        avisar(`Pedido de ${pedido.mesa.nombre} descartado`);
      }
      setPedidos((actuales) => actuales.filter((p) => p.id !== pedido.id));
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo actualizar el pedido.", "error");
      void revisar();
    } finally {
      setOcupado(null);
    }
  }

  return (
    <AnimatePresence initial={false}>
      {pedidos.length > 0 && (
        <motion.section
          key="pedidos"
          aria-label="Pedidos desde las mesas"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          className="overflow-hidden"
        >
          <div className="mb-5 rounded-[var(--radius-panel)] bg-hoja-800 p-3 text-crema shadow-[var(--shadow-panel)] sm:p-4">
            <p className="flex items-center gap-2 px-1 text-sm font-semibold">
              <BellRing className="size-4" />
              {pedidos.length === 1 ? "1 pedido desde una mesa" : `${pedidos.length} pedidos desde las mesas`}
              <span className="font-normal text-crema/70">· Cárgalo al carrito y cobra como siempre</span>
            </p>
            <ul className="sin-barra mt-3 flex gap-3 overflow-x-auto pb-1">
              <AnimatePresence initial={false}>
                {pedidos.map((pedido) => (
                  <motion.li
                    key={pedido.id}
                    layout
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ type: "spring", duration: 0.35, bounce: 0.15 }}
                    className="flex w-[280px] shrink-0 flex-col rounded-2xl bg-superficie p-3 text-chocolate-900"
                  >
                    <TarjetaPedido
                      pedido={pedido}
                      ocupado={ocupado === pedido.id}
                      alCargar={() => cerrar(pedido, "cargar")}
                      alDescartar={() => cerrar(pedido, "descartar")}
                    />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}

function TarjetaPedido({
  pedido,
  ocupado,
  alCargar,
  alDescartar,
}: {
  pedido: PedidoMesa;
  ocupado: boolean;
  alCargar: () => void;
  alDescartar: () => void;
}) {
  const minutos = useMinutosRestantes(pedido.venceEn);
  const unidades = pedido.lineas.reduce((suma, l) => suma + l.cantidad, 0);

  return (
    <>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{pedido.mesa.nombre}</p>
          <p className={`text-xs ${minutos <= 3 ? "font-semibold text-cereza-700" : "text-chocolate-500"}`}>
            {minutos > 0 ? `Vence en ${minutos} min` : "Vence en menos de un minuto"}
          </p>
        </div>
        <button
          type="button"
          onClick={alDescartar}
          disabled={ocupado}
          aria-label={`Descartar el pedido de ${pedido.mesa.nombre}`}
          title="Descartar"
          className="presionable -mt-1 -mr-1 grid size-8 place-items-center rounded-full text-chocolate-500 hover:bg-chocolate-100 hover:text-cereza-700"
        >
          <X className="size-4" />
        </button>
      </div>
      <ul className="mt-2 flex-1 space-y-0.5 text-[13px] text-chocolate-700">
        {pedido.lineas.slice(0, 3).map((linea) => (
          <li key={linea.productoId} className="flex gap-1.5">
            <span className="font-semibold tabular-nums">{linea.cantidad}×</span>
            <span className="truncate">{linea.nombre}</span>
          </li>
        ))}
        {pedido.lineas.length > 3 && (
          <li className="text-chocolate-500">y {pedido.lineas.length - 3} más…</li>
        )}
      </ul>
      {pedido.nota && (
        <p className="mt-2 line-clamp-2 rounded-lg bg-caramelo-100 px-2 py-1 text-xs text-caramelo-700">
          “{pedido.nota}”
        </p>
      )}
      <button
        type="button"
        onClick={alCargar}
        disabled={ocupado}
        className="presionable mt-3 flex h-10 items-center justify-center gap-2 rounded-xl bg-cereza-600 px-3 text-sm font-semibold text-white hover:bg-cereza-700 disabled:opacity-60"
      >
        {ocupado ? <LoaderCircle className="size-4 animate-spin" /> : <ShoppingBasket className="size-4" />}
        Cargar al carrito · {formatoSoles(pedido.total)}
        <span className="sr-only">
          ({unidades} {unidades === 1 ? "unidad" : "unidades"})
        </span>
      </button>
    </>
  );
}

/** Minutos enteros que faltan; se actualiza cada 15 segundos. */
function useMinutosRestantes(hasta: string) {
  const calcular = useCallback(
    () => Math.max(0, Math.floor((new Date(hasta).getTime() - Date.now()) / 60_000)),
    [hasta],
  );
  const [minutos, setMinutos] = useState(calcular);
  useEffect(() => {
    setMinutos(calcular());
    const intervalo = setInterval(() => setMinutos(calcular()), 15_000);
    return () => clearInterval(intervalo);
  }, [calcular]);
  return minutos;
}
