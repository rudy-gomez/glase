"use client";

import { ArrowDownToLine, ArrowUpFromLine, RefreshCcw } from "lucide-react";
import { FotoProducto } from "@/modules/catalogo/FotoProducto";
import { formatoFecha } from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { type TipoOperacion, useAccionRapida } from "@/shared/layout/accionRapida";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { Boton } from "@/shared/ui/Boton";
import { Esqueleto } from "@/shared/ui/Elementos";
import { Panel } from "@/shared/ui/Panel";
import { type Existencia, inventarioApi } from "./api";
import { InsigniaExistencia, InsigniaLote } from "./Estados";

/** Detalle de un producto en la ubicación: cifras, lotes y acciones rápidas. */
export function DetalleExistencia({
  existencia,
  alCerrar,
}: {
  existencia: Existencia | null;
  alCerrar: () => void;
}) {
  const { ubicacion, puede } = useSesion();
  const accion = useAccionRapida();

  const lotes = useConsulta(
    existencia && ubicacion
      ? () => inventarioApi.lotes({ ubicacionId: ubicacion.id, productoId: existencia.producto.id })
      : null,
    [existencia?.producto.id, ubicacion?.id, accion?.version],
  );

  const acciones: {
    tipo: TipoOperacion;
    texto: string;
    icono: typeof ArrowDownToLine;
    permitido: boolean;
  }[] = [
    { tipo: "ingreso", texto: "Ingreso", icono: ArrowDownToLine, permitido: puede("inventario.ingresar") },
    { tipo: "merma", texto: "Merma", icono: ArrowUpFromLine, permitido: puede("inventario.merma") },
    { tipo: "ajuste", texto: "Ajuste", icono: RefreshCcw, permitido: puede("inventario.ajustar") },
  ];

  return (
    <Panel
      abierto={existencia !== null}
      alCerrar={alCerrar}
      titulo={existencia?.producto.nombre ?? ""}
      subtitulo={existencia?.producto.categoria}
    >
      {existencia && (
        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-4">
            <FotoProducto
              productoId={existencia.producto.id}
              tieneFoto={existencia.producto.tieneFoto}
              categoria={existencia.producto.categoria}
              className="size-20 rounded-2xl"
            />
            <div className="flex-1">
              <p className="text-sm text-chocolate-500">Disponible para venta</p>
              <p className="cifra font-display text-[40px] leading-none font-semibold">
                {existencia.disponible}
              </p>
              <div className="mt-2">
                <InsigniaExistencia estado={existencia.estado} />
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-3 divide-x divide-chocolate-100 rounded-2xl ring-1 ring-chocolate-100 ring-inset">
            {[
              { titulo: "En total", valor: existencia.existencia },
              { titulo: "Vencido", valor: existencia.vencido },
              { titulo: "Mínimo", valor: existencia.stockMinimo },
            ].map((dato) => (
              <div key={dato.titulo} className="px-3 py-3 text-center">
                <dt className="text-xs text-chocolate-500">{dato.titulo}</dt>
                <dd className="cifra mt-0.5 text-xl font-semibold">{dato.valor}</dd>
              </div>
            ))}
          </dl>

          {accion && (
            <div className="grid grid-cols-3 gap-2">
              {acciones
                .filter((a) => a.permitido)
                .map(({ tipo, texto, icono: Icono }) => (
                  <Boton
                    key={tipo}
                    variante="secundario"
                    onClick={() => {
                      alCerrar();
                      accion.abrir({ tipo, productoId: existencia.producto.id });
                    }}
                    className="!h-16 flex-col !gap-1 text-sm"
                  >
                    <Icono className="size-5 text-cereza-600" />
                    {texto}
                  </Boton>
                ))}
            </div>
          )}

          <section>
            <h3 className="mb-3 text-base font-semibold">Lotes en {ubicacion?.nombre}</h3>
            {lotes.cargando && !lotes.datos ? (
              <Esqueleto className="h-16" />
            ) : lotes.datos?.datos.length ? (
              <ul className="divide-y divide-chocolate-100 rounded-2xl ring-1 ring-chocolate-100 ring-inset">
                {lotes.datos.datos.map((lote) => (
                  <li key={lote.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="flex-1">
                      <p className="cifra font-semibold">
                        {lote.cantidad} {lote.cantidad === 1 ? "unidad" : "unidades"}
                      </p>
                      <p className="text-sm text-chocolate-500">
                        {lote.vencimiento
                          ? `Vence el ${formatoFecha(lote.vencimiento)}`
                          : "Sin fecha de vencimiento"}
                      </p>
                    </div>
                    <InsigniaLote estado={lote.estado} dias={lote.diasParaVencer} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-2xl bg-harina p-4 text-sm text-chocolate-500">
                No hay unidades de este producto aquí.
              </p>
            )}
            <p className="mt-3 text-xs text-chocolate-500">
              Las salidas se descuentan primero del lote que vence antes.
            </p>
          </section>
        </div>
      )}
    </Panel>
  );
}
