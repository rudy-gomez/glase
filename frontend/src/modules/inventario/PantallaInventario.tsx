"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { useAccionRapida } from "@/shared/layout/accionRapida";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { Boton } from "@/shared/ui/Boton";
import { CifraAnimada, Pestanas } from "@/shared/ui/Elementos";
import { MiniGrafico } from "@/shared/ui/MiniGrafico";
import { Ban, CalendarClock, Package, Plus, TriangleAlert } from "lucide-react";
import { motion } from "motion/react";
import { inventarioApi } from "./api";
import { VistaExistencias } from "./VistaExistencias";
import { VistaHistorial } from "./VistaHistorial";
import { VistaVencimientos } from "./VistaVencimientos";

type Vista = "existencias" | "vencimientos" | "historial";
const VISTAS: Vista[] = ["existencias", "vencimientos", "historial"];

/**
 * Inventario de la ubicación activa, en tres vistas:
 * existencias (qué hay), vencimientos (qué caduca) e historial (qué pasó y quién lo hizo).
 * La vista elegida queda en la dirección, para volver a ella o compartirla.
 */
export function PantallaInventario() {
  const router = useRouter();
  const ruta = usePathname();
  const parametros = useSearchParams();
  const { ubicacion } = useSesion();
  const accion = useAccionRapida();

  const pedida = parametros.get("vista") as Vista | null;
  const vista: Vista = pedida && VISTAS.includes(pedida) ? pedida : "existencias";

  const resumen = useConsulta(ubicacion ? () => inventarioApi.resumen(ubicacion.id) : null, [
    ubicacion?.id,
    accion?.version,
  ]);

  // Movimientos de las últimas dos semanas, para el gráfico pequeño de cada cifra.
  const tendencia = useConsulta(ubicacion ? () => inventarioApi.tendencia(ubicacion.id, 14) : null, [
    ubicacion?.id,
    accion?.version,
  ]);
  const dias = tendencia.datos?.datos ?? [];
  const serie = (f: (d: (typeof dias)[number]) => number) => dias.map(f);

  const r = resumen.datos;
  const indicadores = [
    {
      texto: "Productos totales",
      color: "#2e9a6b",
      grafico: "Ingresos",
      serie: serie((d) => d.ingresos + d.ajustesPositivos),
      valor: r?.productos,
      icono: Package,
      estilo: "bg-pistacho-100 text-pistacho-700",
      vista: "existencias",
    },
    {
      texto: "Bajo mínimo",
      color: "#e08a1e",
      grafico: "Salidas",
      serie: serie((d) => d.mermas + d.bajas + d.ajustesNegativos),
      valor: r?.bajoMinimo,
      icono: TriangleAlert,
      estilo: "bg-caramelo-100 text-caramelo-700",
      vista: "existencias&estado=BAJO_MINIMO",
    },
    {
      texto: "Por vencer",
      color: "#4b58c4",
      grafico: "Bajas por vencer",
      serie: serie((d) => d.bajas),
      valor: r?.porVencer,
      icono: CalendarClock,
      estilo: "bg-arandano-100 text-arandano-600",
      vista: "vencimientos",
    },
    {
      texto: "Sin stock",
      color: "#d26a32",
      grafico: "Mermas",
      serie: serie((d) => d.mermas),
      valor: r?.agotados,
      icono: Ban,
      estilo: "bg-cereza-100 text-cereza-700",
      vista: "existencias&estado=AGOTADO",
    },
  ];

  return (
    <>
      {/* Banda superior con foto de fondo, como en Inicio. */}
      <section className="inicio-cabecera -mx-4 -mt-5 mb-5 sm:-mx-6 lg:-mx-10 lg:-mt-9">
        <div className="px-4 pt-5 pb-5 sm:px-6 lg:px-10 lg:pt-8 lg:pb-7">
          <div className="mx-auto max-w-[1320px]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
              >
                <h1 className="font-display text-[32px] leading-tight font-semibold tracking-[-0.04em] lg:text-[44px]">
                  Inventario
                </h1>
                <p className="mt-0.5 text-sm text-chocolate-600">
                  {ubicacion ? `Stock, lotes y movimientos de ${ubicacion.nombre}.` : ""}
                </p>
              </motion.div>
              {accion && (
                <Boton
                  className="hidden lg:inline-flex"
                  icono={<Plus className="size-[18px]" />}
                  onClick={() => accion.abrir()}
                >
                  Registrar stock
                </Boton>
              )}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5 lg:gap-3 xl:grid-cols-4">
              {indicadores.map((item, i) => (
                <motion.button
                  key={item.texto}
                  type="button"
                  onClick={() => router.replace(`${ruta}?vista=${item.vista}`, { scroll: false })}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: 0.08 + i * 0.06, ease: [0.23, 1, 0.32, 1] }}
                  className="tarjeta presionable flex flex-col gap-2 bg-white/95 p-3 text-left sm:p-4"
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className={`grid size-9 shrink-0 place-items-center rounded-full ${item.estilo}`}>
                      <item.icono className="size-[18px]" />
                    </span>
                    <span className="truncate text-[13px] font-semibold text-chocolate-700">
                      {item.texto}
                    </span>
                  </span>
                  <span className="flex items-end gap-3">
                    <span className="cifra font-display text-[26px] leading-none font-semibold sm:text-[30px]">
                      {item.valor === undefined ? "—" : <CifraAnimada valor={item.valor} />}
                    </span>
                    <span
                      className="ml-auto hidden w-full max-w-40 min-w-0 flex-1 flex-col items-end sm:flex"
                      title={`${item.grafico} de los últimos 14 días`}
                    >
                      <MiniGrafico valores={item.serie} color={item.color} className="h-9 w-full" />
                      <span className="mt-0.5 text-[10.5px] whitespace-nowrap text-chocolate-500">
                        {item.grafico} · 14 d
                      </span>
                    </span>
                  </span>
                </motion.button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <Pestanas
        id="inventario"
        valor={vista}
        alCambiar={(nueva) => router.replace(`${ruta}?vista=${nueva}`, { scroll: false })}
        opciones={[
          { valor: "existencias", texto: "Existencias" },
          {
            valor: "vencimientos",
            texto: "Vencimientos",
            cuenta: resumen.datos ? resumen.datos.vencidos + resumen.datos.porVencer : undefined,
          },
          { valor: "historial", texto: "Historial" },
        ]}
      />

      <motion.div
        key={vista}
        className="mt-5"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
      >
        {vista === "existencias" && <VistaExistencias resumen={resumen.datos} />}
        {vista === "vencimientos" && <VistaVencimientos />}
        {vista === "historial" && <VistaHistorial />}
      </motion.div>
    </>
  );
}
