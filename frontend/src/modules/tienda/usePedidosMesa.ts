"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { sonarTimbre } from "@/shared/sonidos";
import { type PedidoMesa, tiendaApi } from "./api";

/** Cada cuánto se revisan los pedidos mientras la pantalla está a la vista. */
const INTERVALO_MS = 8_000;

/**
 * Pedidos activos de la sucursal, actualizados solos. Suena un timbre cuando
 * llega un pedido nuevo (no por los que ya estaban al abrir la pantalla).
 */
export function usePedidosActivos(sucursalId: string | undefined) {
  const [pedidos, setPedidos] = useState<PedidoMesa[] | null>(null);
  const vistos = useRef<Set<string> | null>(null);

  const refrescar = useCallback(async () => {
    const { datos } = await tiendaApi.activos(sucursalId).catch(() => ({ datos: null }));
    if (!datos) return;
    const nuevos = datos.filter((p) => p.estado === "PENDIENTE");
    if (vistos.current && nuevos.some((p) => !vistos.current!.has(p.id))) sonarTimbre();
    vistos.current = new Set(nuevos.map((p) => p.id));
    setPedidos(datos);
  }, [sucursalId]);

  useEffect(() => {
    vistos.current = null;
    void refrescar();
    const intervalo = setInterval(() => {
      if (document.visibilityState === "visible") void refrescar();
    }, INTERVALO_MS);
    return () => clearInterval(intervalo);
  }, [refrescar]);

  return { pedidos, setPedidos, refrescar };
}

/** Cuántos pedidos esperan ser aceptados (para el aviso de Vender). */
export function usePedidosNuevos(sucursalId: string) {
  const { pedidos } = usePedidosActivos(sucursalId);
  return pedidos?.filter((p) => p.estado === "PENDIENTE").length ?? 0;
}
