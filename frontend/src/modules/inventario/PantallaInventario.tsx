"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { useAccionRapida } from "@/shared/layout/accionRapida";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { Boton } from "@/shared/ui/Boton";
import { Encabezado, Pestanas } from "@/shared/ui/Elementos";
import { Plus } from "lucide-react";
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

  return (
    <>
      <Encabezado
        titulo="Inventario"
        subtitulo={ubicacion ? `Stock, lotes y movimientos de ${ubicacion.nombre}.` : undefined}
        acciones={
          accion && (
            <Boton icono={<Plus className="size-[18px]" />} onClick={() => accion.abrir()}>
              Registrar stock
            </Boton>
          )
        }
      />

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

      <div className="mt-5">
        {vista === "existencias" && <VistaExistencias resumen={resumen.datos} />}
        {vista === "vencimientos" && <VistaVencimientos />}
        {vista === "historial" && <VistaHistorial />}
      </div>
    </>
  );
}
