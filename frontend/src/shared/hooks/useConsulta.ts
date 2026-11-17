"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface EstadoConsulta<T> {
  datos: T | undefined;
  cargando: boolean;
  error: Error | null;
  /** Vuelve a pedir los datos sin borrar los actuales (sin parpadeo). */
  recargar: () => Promise<void>;
}

/**
 * Pide datos a la API y los vuelve a pedir cuando cambian las dependencias.
 * Descarta respuestas viejas si el usuario escribe rápido en un buscador.
 */
export function useConsulta<T>(
  consultar: (() => Promise<T>) | null,
  dependencias: unknown[],
): EstadoConsulta<T> {
  const [datos, setDatos] = useState<T>();
  const [cargando, setCargando] = useState(consultar !== null);
  const [error, setError] = useState<Error | null>(null);
  const ultima = useRef(0);

  const ejecutar = useCallback(async () => {
    if (!consultar) return;

    const numero = ++ultima.current;
    setCargando(true);

    try {
      const resultado = await consultar();
      if (numero === ultima.current) {
        setDatos(resultado);
        setError(null);
      }
    } catch (e) {
      if (numero === ultima.current) setError(e as Error);
    } finally {
      if (numero === ultima.current) setCargando(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencias);

  useEffect(() => {
    void ejecutar();
  }, [ejecutar]);

  return { datos, cargando, error, recargar: ejecutar };
}

/** Retrasa un valor mientras el usuario sigue escribiendo. */
export function useDiferido<T>(valor: T, ms = 250): T {
  const [diferido, setDiferido] = useState(valor);

  useEffect(() => {
    const espera = setTimeout(() => setDiferido(valor), ms);
    return () => clearTimeout(espera);
  }, [valor, ms]);

  return diferido;
}
