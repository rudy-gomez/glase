"use client";

import {
  Ban,
  CalendarDays,
  CircleCheck,
  FileText,
  HandCoins,
  Landmark,
  ReceiptText,
  Store,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import { motion } from "motion/react";
import { type ReactNode, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { formatoSoles } from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Campo } from "@/shared/ui/Campos";
import { ListaEsqueleto, Pestanas } from "@/shared/ui/Elementos";
import { Isotipo } from "@/shared/ui/Logo";
import { IconoMetodo } from "@/shared/ui/MetodosPago";
import { Panel } from "@/shared/ui/Panel";
import { VisorDocumento } from "@/shared/ui/VisorDocumento";
import { FotoProducto } from "../catalogo/FotoProducto";
import { textoMetodo } from "../caja/api";
import { type Venta, ventasApi } from "./api";

const fechaHora = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Lima",
});

const comprobante = (numero: number) => `#${String(numero).padStart(4, "0")}`;

/** "Cobrada" en verde o "Anulada" en rojo. */
export function EstadoVenta({ anulada, grande = false }: { anulada: boolean; grande?: boolean }) {
  const tamano = grande ? "px-3 py-1 text-sm" : "px-2.5 py-0.5 text-xs";
  return anulada ? (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-cereza-50 font-semibold whitespace-nowrap text-cereza-700 ring-1 ring-cereza-200 ${tamano}`}
    >
      <Ban className="size-3.5" /> Anulada
    </span>
  ) : (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-pistacho-100 font-semibold whitespace-nowrap text-pistacho-700 ring-1 ring-pistacho-500/25 ${tamano}`}
    >
      <CircleCheck className="size-3.5" /> Cobrada
    </span>
  );
}

export function DetalleVenta({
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
  const [verTicket, setVerTicket] = useState(false);

  // Mientras carga otra venta no se muestra la anterior.
  const datos: Venta | null | undefined = venta.datos && venta.datos.id === id ? venta.datos : undefined;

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

  const pagado = datos ? datos.pagos.reduce((s, p) => s + p.importe, 0) : 0;
  const unidades = datos ? datos.lineas.reduce((s, l) => s + l.cantidad, 0) : 0;

  return (
    <>
      <Panel
        abierto={id !== null}
        alCerrar={cerrar}
        ancho="lg"
        titulo={datos ? `Venta N.º ${datos.numero}` : "Venta"}
        subtitulo={datos && <EstadoVenta anulada={datos.estado === "ANULADA"} />}
        pie={
          datos &&
          (anulando ? (
            <>
              <Boton variante="secundario" onClick={() => setAnulando(false)}>
                Volver
              </Boton>
              <Boton
                variante="peligro"
                ancho
                cargando={enviando}
                disabled={motivo.trim().length < 3}
                onClick={anular}
              >
                Confirmar anulación
              </Boton>
            </>
          ) : (
            <>
              <Boton
                variante="oscuro"
                ancho
                tamano="lg"
                icono={<FileText className="size-5" />}
                onClick={() => setVerTicket(true)}
              >
                Ver comprobante
              </Boton>
              {datos.estado === "CONFIRMADA" && puedeAnular && (
                <Boton
                  variante="peligro"
                  tamano="lg"
                  icono={<Ban className="size-5" />}
                  onClick={() => setAnulando(true)}
                >
                  Anular venta
                </Boton>
              )}
            </>
          ))
        }
      >
        {!datos ? (
          <ListaEsqueleto filas={4} />
        ) : anulando ? (
          <div className="flex flex-col gap-4">
            <div className="flex gap-3 rounded-2xl bg-cereza-50 p-4 text-sm text-cereza-800 ring-1 ring-cereza-200 ring-inset">
              <TriangleAlert className="mt-0.5 size-5 shrink-0" />
              <p>
                Se devolverá <strong className="cifra">{formatoSoles(datos.total)}</strong> desde tu caja
                abierta, por el mismo método de pago. Esto no se puede deshacer.
              </p>
            </div>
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
          <div className="flex flex-col gap-4">
            {datos.anulacion && (
              <div className="flex gap-3 rounded-2xl bg-cereza-50 p-4 text-sm text-cereza-800 ring-1 ring-cereza-200 ring-inset">
                <Ban className="mt-0.5 size-5 shrink-0" />
                <div>
                  <p className="font-semibold">Anulada por {datos.anulacion.por}</p>
                  <p className="cifra">{fechaHora.format(new Date(datos.anulacion.en))}</p>
                  <p className="mt-1">
                    Motivo: {datos.anulacion.motivo} ·{" "}
                    {datos.anulacion.destino === "REINGRESO"
                      ? "productos devueltos al stock"
                      : "productos descartados"}
                  </p>
                </div>
              </div>
            )}

            {/* Datos de la venta */}
            <dl className="grid grid-cols-2 gap-2.5">
              <Dato
                icono={<CalendarDays />}
                titulo="Fecha y hora"
                valor={fechaHora.format(new Date(datos.creadaEn))}
              />
              <Dato icono={<Store />} titulo="Sucursal" valor={datos.sucursal} />
              <Dato icono={<Landmark />} titulo="Caja" valor={datos.caja} />
              <Dato icono={<UserRound />} titulo="Atendió" valor={datos.cajero} resaltado />
            </dl>

            {/* Método y comprobante */}
            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-harina p-3">
              <span className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="flex -space-x-2">
                  {datos.metodos.map((m) => (
                    <IconoMetodo key={m} metodo={m} className="size-10 rounded-xl ring-2 ring-harina" />
                  ))}
                </span>
                <span className="truncate text-[17px] font-semibold">
                  {datos.metodos.map(textoMetodo).join(" + ")}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setVerTicket(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-sm font-semibold shadow-sm ring-1 ring-chocolate-100 transition-colors hover:bg-cereza-50"
              >
                <FileText className="size-4 text-cereza-600" />
                Comprobante <span className="cifra">{comprobante(datos.numero)}</span>
              </button>
            </div>

            {/* Productos */}
            <section>
              <h3 className="mb-2 font-sans text-base font-semibold text-hoja-800">
                Productos <span className="cifra text-chocolate-500">({unidades})</span>
              </h3>
              <ul className="divide-y divide-chocolate-100 rounded-2xl bg-white ring-1 ring-chocolate-100">
                {datos.lineas.map((linea, i) => (
                  <motion.li
                    key={linea.productoId}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 + i * 0.04, duration: 0.25 }}
                    className="flex items-center gap-3 p-3"
                  >
                    <FotoProducto productoId={linea.productoId} tieneFoto categoria="" className="size-14" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">
                        <span className="cifra">{linea.cantidad} ×</span> {linea.nombre}
                      </p>
                      <p className="cifra text-sm text-chocolate-500">
                        {formatoSoles(linea.precioUnitario)} c/u
                      </p>
                    </div>
                    <span className="cifra text-[17px] font-semibold">{formatoSoles(linea.subtotal)}</span>
                  </motion.li>
                ))}
              </ul>
            </section>

            {/* Totales */}
            <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-chocolate-100">
              <div className="flex justify-between px-4 pt-3 pb-2 text-[15px] text-chocolate-600">
                <span>
                  Subtotal · <span className="cifra">{unidades}</span>{" "}
                  {unidades === 1 ? "producto" : "productos"}
                </span>
                <span className="cifra">{formatoSoles(datos.total)}</span>
              </div>
              <div
                className={`flex items-center justify-between px-4 py-3 ${datos.estado === "ANULADA" ? "bg-chocolate-50" : "bg-gradient-to-r from-cereza-50 to-cereza-50/40"}`}
              >
                <span
                  className={`text-xl font-semibold ${datos.estado === "ANULADA" ? "text-chocolate-500" : "text-cereza-700"}`}
                >
                  Total
                </span>
                <span
                  className={`cifra font-display text-[26px] font-bold ${datos.estado === "ANULADA" ? "text-chocolate-400 line-through" : "text-cereza-700"}`}
                >
                  {formatoSoles(datos.total)}
                </span>
              </div>
            </div>

            {/* Pagos recibidos */}
            <div className="flex flex-col gap-2">
              {datos.pagos.map((pago) => (
                <div
                  key={pago.metodo}
                  className="flex items-center gap-3 rounded-2xl bg-pistacho-100/60 px-3.5 py-3 ring-1 ring-pistacho-500/20 ring-inset"
                >
                  <IconoMetodo metodo={pago.metodo} className="size-9 rounded-lg" />
                  <span className="h-7 w-px bg-pistacho-500/25" />
                  <CircleCheck className="size-5 text-pistacho-600" />
                  <span className="flex-1 font-semibold text-pistacho-700">
                    Pago recibido{" "}
                    <span className="font-normal text-chocolate-500">· {textoMetodo(pago.metodo)}</span>
                  </span>
                  <span className="cifra text-lg font-bold text-pistacho-700">
                    {formatoSoles(pago.importe)}
                  </span>
                </div>
              ))}
              {datos.vuelto > 0 && (
                <div className="flex items-center gap-3 rounded-2xl bg-caramelo-100/60 px-3.5 py-3 ring-1 ring-caramelo-500/20 ring-inset">
                  <span className="grid size-9 place-items-center rounded-lg bg-white text-caramelo-700">
                    <HandCoins className="size-5" />
                  </span>
                  <span className="flex-1 font-semibold text-caramelo-700">
                    Vuelto entregado{" "}
                    <span className="cifra font-normal text-chocolate-500">
                      · recibió {formatoSoles(pagado)}
                    </span>
                  </span>
                  <span className="cifra text-lg font-bold text-caramelo-700">
                    {formatoSoles(datos.vuelto)}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </Panel>

      <Comprobante venta={verTicket ? (datos ?? null) : null} alCerrar={() => setVerTicket(false)} />
    </>
  );
}

function Dato({
  icono,
  titulo,
  valor,
  resaltado = false,
}: {
  icono: ReactNode;
  titulo: string;
  valor: string;
  resaltado?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-3 rounded-2xl px-3.5 py-3 ring-1 ring-inset ${
        resaltado ? "bg-cereza-50/70 ring-cereza-100" : "bg-white ring-chocolate-100"
      }`}
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-cereza-50 text-cereza-600 [&>svg]:size-[18px]">
        {icono}
      </span>
      <div className="min-w-0">
        <dt className="text-xs text-chocolate-500">{titulo}</dt>
        <dd className="cifra truncate font-semibold">{valor}</dd>
      </div>
    </div>
  );
}

/** Comprobante tipo ticket para imprimir o guardar como PDF. */
function Comprobante({ venta, alCerrar }: { venta: Venta | null; alCerrar: () => void }) {
  const pagado = venta ? venta.pagos.reduce((s, p) => s + p.importe, 0) : 0;

  return (
    <VisorDocumento
      abierto={venta !== null}
      alCerrar={alCerrar}
      formato="ticket"
      titulo={venta ? `Comprobante ${comprobante(venta.numero)}` : "Comprobante"}
      subtitulo={venta ? `Venta N.º ${venta.numero} · ${venta.sucursal} · ${venta.caja}` : undefined}
      icono={<ReceiptText />}
    >
      {venta && (
        <div className="px-6 pt-7 pb-6">
          <header className="flex flex-col items-center text-center">
            <Isotipo className="size-11" />
            <p className="mt-2 font-display text-xl font-semibold">Glasé</p>
            <p className="text-xs text-chocolate-500">
              {venta.sucursal} · {venta.caja}
            </p>
            <p className="mt-3 rounded-full bg-harina px-3 py-1 text-xs font-semibold tracking-wide uppercase">
              Comprobante de venta <span className="cifra">{comprobante(venta.numero)}</span>
            </p>
            {venta.estado === "ANULADA" && (
              <p className="mt-2 rounded-full bg-cereza-50 px-3 py-1 text-xs font-bold tracking-wide text-cereza-700 uppercase ring-1 ring-cereza-200">
                Venta anulada
              </p>
            )}
          </header>

          <dl className="cifra mt-4 grid grid-cols-2 gap-y-1 border-y border-dashed border-chocolate-200 py-3 text-xs">
            <dt className="text-chocolate-500">Fecha</dt>
            <dd className="text-right">{fechaHora.format(new Date(venta.creadaEn))}</dd>
            <dt className="text-chocolate-500">Atendió</dt>
            <dd className="text-right">{venta.cajero}</dd>
          </dl>

          <table className="cifra mt-3 w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] tracking-wide text-chocolate-500 uppercase">
                <th className="pb-1.5 font-semibold">Producto</th>
                <th className="pb-1.5 text-right font-semibold">Importe</th>
              </tr>
            </thead>
            <tbody>
              {venta.lineas.map((l) => (
                <tr key={l.productoId} className="align-top">
                  <td className="py-1">
                    <span className="font-medium">{l.nombre}</span>
                    <span className="block text-xs text-chocolate-500">
                      {l.cantidad} × {formatoSoles(l.precioUnitario)}
                    </span>
                  </td>
                  <td className="py-1 text-right font-medium">{formatoSoles(l.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-3 flex items-center justify-between border-t border-dashed border-chocolate-200 pt-3">
            <span className="text-base font-semibold">Total</span>
            <span
              className={`cifra font-display text-2xl font-bold ${venta.estado === "ANULADA" ? "line-through" : ""}`}
            >
              {formatoSoles(venta.total)}
            </span>
          </div>

          <dl className="cifra mt-2 flex flex-col gap-1 text-sm">
            {venta.pagos.map((p) => (
              <div key={p.metodo} className="flex items-center justify-between">
                <dt className="flex items-center gap-2 text-chocolate-600">
                  <IconoMetodo metodo={p.metodo} className="size-5 rounded" /> {textoMetodo(p.metodo)}
                </dt>
                <dd>{formatoSoles(p.importe)}</dd>
              </div>
            ))}
            {venta.vuelto > 0 && (
              <>
                <div className="flex justify-between text-chocolate-600">
                  <dt>Recibido</dt>
                  <dd>{formatoSoles(pagado)}</dd>
                </div>
                <div className="flex justify-between font-semibold">
                  <dt>Vuelto</dt>
                  <dd>{formatoSoles(venta.vuelto)}</dd>
                </div>
              </>
            )}
          </dl>

          <footer className="mt-5 border-t border-dashed border-chocolate-200 pt-4 text-center">
            <p className="font-display text-base font-semibold text-cereza-700">¡Gracias por tu compra!</p>
            <p className="mt-0.5 text-[11px] text-chocolate-500">
              Comprobante interno de venta · no es un comprobante electrónico SUNAT.
            </p>
          </footer>
        </div>
      )}
    </VisorDocumento>
  );
}
