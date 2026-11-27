"use client";

import { Ban, ReceiptText } from "lucide-react";
import { useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { formatoFechaHora, formatoSoles } from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Campo } from "@/shared/ui/Campos";
import {
  Encabezado,
  EstadoVacio,
  Filtros,
  Insignia,
  ListaEsqueleto,
  Paginacion,
  Pestanas,
  Seccion,
  tabla,
} from "@/shared/ui/Elementos";
import { Panel } from "@/shared/ui/Panel";
import { textoMetodo } from "../caja/api";
import { type Venta, ventasApi } from "./api";

type Estado = "TODAS" | "CONFIRMADA" | "ANULADA";

/** RF10 y RF15 · Historial de ventas con su detalle y anulación con motivo. */
export function PantallaVentas() {
  const { puede } = useSesion();
  const [estado, setEstado] = useState<Estado>("TODAS");
  const [pagina, setPagina] = useState(1);
  const [version, setVersion] = useState(0);
  const [elegida, setElegida] = useState<string | null>(null);

  const ventas = useConsulta(
    () => ventasApi.listar({ estado: estado === "TODAS" ? undefined : estado, pagina }),
    [estado, pagina, version],
  );

  return (
    <>
      <Encabezado titulo="Ventas" subtitulo="Cada venta con su número, cajero, pagos y estado." />

      <div className="mb-4">
        <Filtros
          id="estado-venta"
          etiqueta="Estado"
          valor={estado}
          alCambiar={(valor) => {
            setEstado(valor);
            setPagina(1);
          }}
          opciones={[
            { valor: "TODAS", texto: "Todas" },
            { valor: "CONFIRMADA", texto: "Confirmadas" },
            { valor: "ANULADA", texto: "Anuladas" },
          ]}
        />
      </div>

      <Seccion sinRelleno>
        {!ventas.datos ? (
          <div className="p-6">
            <ListaEsqueleto />
          </div>
        ) : ventas.datos.total === 0 ? (
          <EstadoVacio icono={<ReceiptText />} titulo="Sin ventas" texto="Las ventas que cobres aparecerán aquí." />
        ) : (
          <>
            <div className={tabla.contenedor}>
              <table className={tabla.tabla}>
                <thead className={tabla.encabezado}>
                  <tr>
                    <th>N.º</th>
                    <th>Fecha</th>
                    <th className="hidden md:table-cell">Cajero</th>
                    <th className="hidden md:table-cell">Pago</th>
                    <th className="text-right">Total</th>
                    <th className="text-right">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {ventas.datos.datos.map((venta) => (
                    <tr key={venta.id} className={tabla.fila} onClick={() => setElegida(venta.id)}>
                      <td className="cifra font-semibold">{venta.numero}</td>
                      <td className="cifra text-sm">
                        {formatoFechaHora(venta.creadaEn)}
                        <span className="block text-chocolate-500">{venta.sucursal}</span>
                      </td>
                      <td className="hidden md:table-cell">{venta.cajero}</td>
                      <td className="hidden text-sm md:table-cell">{venta.metodos.map(textoMetodo).join(" + ")}</td>
                      <td className={`cifra text-right font-semibold ${venta.estado === "ANULADA" ? "line-through opacity-50" : ""}`}>
                        {formatoSoles(venta.total)}
                      </td>
                      <td className="text-right">
                        {venta.estado === "ANULADA" ? <Insignia tono="alerta">Anulada</Insignia> : <Insignia tono="exito">Cobrada</Insignia>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Paginacion {...ventas.datos} alCambiar={setPagina} nombre="ventas" />
          </>
        )}
      </Seccion>

      <DetalleVenta
        id={elegida}
        puedeAnular={puede("ventas.anular")}
        alCerrar={() => setElegida(null)}
        alAnular={() => setVersion((v) => v + 1)}
      />
    </>
  );
}

function DetalleVenta({
  id,
  puedeAnular,
  alCerrar,
  alAnular,
}: {
  id: string | null;
  puedeAnular: boolean;
  alCerrar: () => void;
  alAnular: () => void;
}) {
  const avisar = useAvisos();
  const [version, setVersion] = useState(0);
  const venta = useConsulta(() => (id ? ventasApi.detalle(id) : Promise.resolve(null)), [id, version]);
  const [anulando, setAnulando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [destino, setDestino] = useState<"REINGRESO" | "MERMA">("REINGRESO");
  const [error, setError] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  const datos: Venta | null | undefined = venta.datos;

  function cerrar() {
    setAnulando(false);
    setMotivo("");
    setError(undefined);
    alCerrar();
  }

  async function anular() {
    if (!id) return;
    setEnviando(true);
    setError(undefined);
    try {
      await ventasApi.anular(id, { motivo, destino });
      avisar("Venta anulada y cobro devuelto.");
      setAnulando(false);
      setMotivo("");
      setVersion((v) => v + 1);
      alAnular();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : "No se pudo anular la venta.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Panel
      abierto={id !== null}
      alCerrar={cerrar}
      titulo={datos ? `Venta N.º ${datos.numero}` : "Venta"}
      subtitulo={datos && `${formatoFechaHora(datos.creadaEn)} · ${datos.caja} · ${datos.cajero}`}
      pie={
        datos?.estado === "CONFIRMADA" &&
        puedeAnular &&
        (anulando ? (
          <>
            <Boton variante="secundario" onClick={() => setAnulando(false)}>
              Volver
            </Boton>
            <Boton variante="peligro" ancho cargando={enviando} disabled={motivo.trim().length < 3} onClick={anular}>
              Confirmar anulación
            </Boton>
          </>
        ) : (
          <Boton variante="peligro" ancho icono={<Ban className="size-[18px]" />} onClick={() => setAnulando(true)}>
            Anular venta
          </Boton>
        ))
      }
    >
      {!datos ? (
        <ListaEsqueleto filas={4} />
      ) : anulando ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-chocolate-600">
            Se devolverá {formatoSoles(datos.total)} desde tu caja abierta, por el mismo método de pago.
          </p>
          <Campo
            etiqueta="Motivo"
            placeholder="Cliente desistió, error de cobro…"
            value={motivo}
            maxLength={120}
            autoFocus
            onChange={(e) => setMotivo(e.target.value)}
            error={error}
          />
          <div>
            <p className="mb-2 text-sm font-semibold text-chocolate-800">¿Qué pasa con los productos?</p>
            <Pestanas
              id="destino-anulacion"
              valor={destino}
              alCambiar={setDestino}
              opciones={[
                { valor: "REINGRESO", texto: "Vuelven al stock" },
                { valor: "MERMA", texto: "Se descartan" },
              ]}
            />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {datos.anulacion && (
            <div className="rounded-2xl bg-cereza-50 p-4 text-sm text-cereza-800">
              <p className="font-semibold">Anulada por {datos.anulacion.por}</p>
              <p>
                {formatoFechaHora(datos.anulacion.en)} · {datos.anulacion.motivo} ·{" "}
                {datos.anulacion.destino === "REINGRESO" ? "productos devueltos al stock" : "productos descartados"}
              </p>
            </div>
          )}
          <ul className="flex flex-col">
            {datos.lineas.map((linea) => (
              <li key={linea.productoId} className="flex justify-between border-b border-chocolate-100 py-2.5">
                <span>
                  <span className="cifra font-semibold">{linea.cantidad} ×</span> {linea.nombre}
                  <span className="cifra block text-sm text-chocolate-500">{formatoSoles(linea.precioUnitario)} c/u</span>
                </span>
                <span className="cifra font-semibold">{formatoSoles(linea.subtotal)}</span>
              </li>
            ))}
          </ul>
          <dl className="flex flex-col gap-1.5 text-[15px]">
            <div className="flex justify-between text-lg">
              <dt className="font-semibold">Total</dt>
              <dd className="cifra font-bold">{formatoSoles(datos.total)}</dd>
            </div>
            {datos.pagos.map((pago) => (
              <div key={pago.metodo} className="flex justify-between text-chocolate-600">
                <dt>{textoMetodo(pago.metodo)}</dt>
                <dd className="cifra">{formatoSoles(pago.importe)}</dd>
              </div>
            ))}
            {datos.vuelto > 0 && (
              <div className="flex justify-between text-chocolate-600">
                <dt>Vuelto</dt>
                <dd className="cifra">{formatoSoles(datos.vuelto)}</dd>
              </div>
            )}
          </dl>
        </div>
      )}
    </Panel>
  );
}
