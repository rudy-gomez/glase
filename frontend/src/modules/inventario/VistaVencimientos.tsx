"use client";

import { CalendarCheck, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { formatoFecha } from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { useAccionRapida } from "@/shared/layout/accionRapida";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Casilla } from "@/shared/ui/Campos";
import { EstadoVacio, Filtros, ListaEsqueleto, Seccion } from "@/shared/ui/Elementos";
import { inventarioApi, type Lote } from "./api";
import { InsigniaLote } from "./Estados";

type Plazo = "3" | "7" | "14";

/** RF18 · Lotes vencidos (para dar de baja) y lotes que vencen pronto, ordenados por fecha. */
export function VistaVencimientos() {
  const { ubicacion, puede } = useSesion();
  const accion = useAccionRapida();
  const avisar = useAvisos();
  const [plazo, setPlazo] = useState<Plazo>("3");
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [dandoDeBaja, setDandoDeBaja] = useState(false);
  const [version, setVersion] = useState(0);

  const ubicacionId = ubicacion?.id;
  const vencidos = useConsulta(
    ubicacionId ? () => inventarioApi.lotes({ ubicacionId, vencimiento: "VENCIDOS" }) : null,
    [ubicacionId, version, accion?.version],
  );
  const porVencer = useConsulta(
    ubicacionId
      ? () => inventarioApi.lotes({ ubicacionId, vencimiento: "POR_VENCER", dias: Number(plazo) })
      : null,
    [ubicacionId, plazo, version, accion?.version],
  );

  const puedeBaja = puede("inventario.merma");
  const listaVencidos = vencidos.datos?.datos ?? [];
  const todos = listaVencidos.length > 0 && seleccion.size === listaVencidos.length;

  function alternar(id: string) {
    const nueva = new Set(seleccion);
    if (nueva.has(id)) nueva.delete(id);
    else nueva.add(id);
    setSeleccion(nueva);
  }

  /** Cada baja es su propia operación en el servidor; se informa cuántas salieron bien. */
  async function darDeBaja(lotes: Lote[]) {
    setDandoDeBaja(true);
    let correctas = 0;
    let error: string | null = null;

    for (const lote of lotes) {
      try {
        await inventarioApi.bajaLote(lote.id, "Producto vencido");
        correctas++;
      } catch (err) {
        error = err instanceof ErrorApi ? err.message : "No se pudo dar de baja.";
      }
    }

    if (correctas > 0) avisar(`${correctas} ${correctas === 1 ? "lote dado" : "lotes dados"} de baja`);
    if (error) avisar(error, "error");

    setSeleccion(new Set());
    setVersion((v) => v + 1);
    setDandoDeBaja(false);
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* ─────────────── Vencidos ─────────────── */}
      <Seccion
        titulo="Vencidos"
        descripcion="Ya no cuentan como disponibles. Dalos de baja para cerrar su historial."
        sinRelleno
        accion={
          puedeBaja &&
          listaVencidos.length > 1 && (
            <Boton
              variante="fantasma"
              tamano="sm"
              onClick={() => setSeleccion(todos ? new Set() : new Set(listaVencidos.map((l) => l.id)))}
            >
              {todos ? "Quitar selección" : "Seleccionar todos"}
            </Boton>
          )
        }
      >
        {!vencidos.datos ? (
          <ListaEsqueleto filas={2} />
        ) : listaVencidos.length === 0 ? (
          <EstadoVacio
            compacto
            icono={<CalendarCheck />}
            titulo="Nada vencido"
            texto="No hay lotes vencidos en esta ubicación."
          />
        ) : (
          <ul className="mt-3 divide-y divide-chocolate-100">
            {listaVencidos.map((lote) => (
              <li key={lote.id} className="flex items-center gap-3 px-5 py-3 lg:px-6">
                {puedeBaja && (
                  <Casilla
                    marcada={seleccion.has(lote.id)}
                    alCambiar={() => alternar(lote.id)}
                    etiqueta={`Seleccionar ${lote.producto}`}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{lote.producto}</p>
                  <p className="cifra text-sm text-chocolate-500">
                    {lote.cantidad} und. · venció el {lote.vencimiento && formatoFecha(lote.vencimiento)}
                  </p>
                </div>
                {puedeBaja && (
                  <Boton
                    variante="peligro"
                    tamano="sm"
                    icono={<Trash2 className="size-4" />}
                    onClick={() => darDeBaja([lote])}
                    disabled={dandoDeBaja}
                  >
                    Baja
                  </Boton>
                )}
              </li>
            ))}
          </ul>
        )}

        <AnimatePresence>
          {seleccion.size > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="flex items-center justify-between gap-3 border-t border-chocolate-100 bg-cereza-50 px-5 py-3 lg:px-6">
                <p className="text-sm font-medium text-cereza-800">
                  {seleccion.size} {seleccion.size === 1 ? "lote seleccionado" : "lotes seleccionados"}
                </p>
                <Boton
                  variante="principal"
                  tamano="sm"
                  cargando={dandoDeBaja}
                  onClick={() => darDeBaja(listaVencidos.filter((l) => seleccion.has(l.id)))}
                >
                  Dar de baja
                </Boton>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Seccion>

      {/* ─────────────── Por vencer ─────────────── */}
      <Seccion
        titulo="Por vencer"
        descripcion="Véndelos primero: así se descuentan solos al registrar salidas."
        sinRelleno
        accion={
          <Filtros
            id="plazo"
            etiqueta="Plazo"
            valor={plazo}
            alCambiar={setPlazo}
            opciones={[
              { valor: "3", texto: "3 días" },
              { valor: "7", texto: "7" },
              { valor: "14", texto: "14" },
            ]}
          />
        }
      >
        {!porVencer.datos ? (
          <ListaEsqueleto filas={3} />
        ) : porVencer.datos.datos.length === 0 ? (
          <EstadoVacio
            compacto
            icono={<CalendarCheck />}
            titulo="Nada por vencer"
            texto={`Ningún lote vence en los próximos ${plazo} días.`}
          />
        ) : (
          <ol className="mt-3 divide-y divide-chocolate-100">
            {porVencer.datos.datos.map((lote) => (
              <li key={lote.id} className="flex items-center gap-3 px-5 py-3 lg:px-6">
                <div className="cifra w-12 shrink-0 text-center">
                  <p className="font-display text-xl leading-none font-semibold">
                    {lote.vencimiento?.slice(8, 10)}
                  </p>
                  <p className="text-[11px] text-chocolate-500 uppercase">
                    {lote.vencimiento && formatoFecha(lote.vencimiento).split(" ")[1]}
                  </p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{lote.producto}</p>
                  <p className="cifra text-sm text-chocolate-500">{lote.cantidad} und.</p>
                </div>
                <InsigniaLote estado={lote.estado} dias={lote.diasParaVencer} />
              </li>
            ))}
          </ol>
        )}
      </Seccion>
    </div>
  );
}
