"use client";

import { useCallback, useEffect, useState } from "react";
import { type Carta, type PaseMesa, tiendaPublicaApi } from "../api";

/** Carta pública de la tienda y, si quien la mira escaneó un QR, su pase de mesa. */
export function useTiendaPublica(slug: string) {
  const [carta, setCarta] = useState<Carta | null>(null);
  const [noExiste, setNoExiste] = useState(false);
  const [pase, setPase] = useState<PaseMesa | null>(null);
  const [paseRevisado, setPaseRevisado] = useState(false);

  useEffect(() => {
    tiendaPublicaApi
      .carta(slug)
      .then((datos) => {
        setCarta(datos);
        document.title = datos.tienda.nombre;
      })
      .catch(() => setNoExiste(true));
  }, [slug]);

  // El pase vive en una cookie de la API: aquí solo se consulta su estado.
  const refrescarPase = useCallback(async () => {
    const { pase: actual } = await tiendaPublicaApi.mesa().catch(() => ({ pase: null }));
    setPase(actual && actual.slug === slug ? actual : null);
    setPaseRevisado(true);
  }, [slug]);

  useEffect(() => {
    void refrescarPase();
  }, [refrescarPase]);

  return { carta, noExiste, pase, setPase, paseRevisado, refrescarPase };
}

/** Segundos que quedan hasta la hora indicada; se actualiza cada segundo. */
export function useCuentaRegresiva(hasta: string | null) {
  // Se calcula en cada render (no se guarda): así, al llegar un pase nuevo,
  // el primer render ya trae su tiempo y no se confunde con "vencido".
  const [, setPulso] = useState(0);
  useEffect(() => {
    if (!hasta) return;
    const intervalo = setInterval(() => setPulso((n) => n + 1), 1000);
    return () => clearInterval(intervalo);
  }, [hasta]);
  return hasta ? Math.max(0, Math.round((new Date(hasta).getTime() - Date.now()) / 1000)) : 0;
}
