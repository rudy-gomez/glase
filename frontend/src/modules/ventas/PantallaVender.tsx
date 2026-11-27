"use client";

import { CheckCircle2, Landmark, Minus, PackageSearch, Plus, ShoppingBasket, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { formatoSoles } from "@/shared/formato";
import { useConsulta, useDiferido } from "@/shared/hooks/useConsulta";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Buscador } from "@/shared/ui/Buscador";
import { Campo } from "@/shared/ui/Campos";
import { Encabezado, EstadoVacio, Esqueleto, Insignia, Seccion } from "@/shared/ui/Elementos";
import { Panel } from "@/shared/ui/Panel";
import { Portal } from "@/shared/ui/Portal";
import { cajaApi, METODOS, type MetodoPago, textoMetodo } from "../caja/api";
import { Escaner } from "../catalogo/Escaner";
import { FotoProducto } from "../catalogo/FotoProducto";
import { type ProductoVenta, type Venta, ventasApi } from "./api";

interface LineaCarrito {
  producto: ProductoVenta;
  cantidad: number;
}

/** Céntimos para sumar sin errores de redondeo en la interfaz. */
const centimos = (soles: number) => Math.round(soles * 100);

/** RF09 y RF10 · Punto de venta: buscar o escanear, armar el carrito y cobrar. */
export function PantallaVender() {
  const avisar = useAvisos();
  const sesion = useConsulta(() => cajaApi.sesionActual(), []);
  const [buscar, setBuscar] = useState("");
  const [version, setVersion] = useState(0);
  const [carrito, setCarrito] = useState<LineaCarrito[]>([]);
  const [escaneando, setEscaneando] = useState(false);
  const [carritoAbierto, setCarritoAbierto] = useState(false);
  const [cobrando, setCobrando] = useState(false);
  const termino = useDiferido(buscar);

  const abierta = Boolean(sesion.datos?.sesion);
  const productos = useConsulta(
    () => (abierta ? ventasApi.productos(termino) : Promise.resolve(null)),
    [abierta, termino, version],
  );

  const total = carrito.reduce((suma, linea) => suma + centimos(linea.producto.precio) * linea.cantidad, 0) / 100;
  const unidades = carrito.reduce((suma, linea) => suma + linea.cantidad, 0);

  const agregar = useCallback(
    (producto: ProductoVenta) => {
      setCarrito((actual) => {
        const linea = actual.find((l) => l.producto.id === producto.id);
        if (linea && linea.cantidad >= producto.disponible) {
          avisar(`Solo hay ${producto.disponible} de ${producto.nombre}.`, "error");
          return actual;
        }
        return linea
          ? actual.map((l) => (l.producto.id === producto.id ? { ...l, cantidad: l.cantidad + 1 } : l))
          : [...actual, { producto, cantidad: 1 }];
      });
    },
    [avisar],
  );

  const cambiar = (productoId: string, cantidad: number) =>
    setCarrito((actual) =>
      cantidad <= 0
        ? actual.filter((l) => l.producto.id !== productoId)
        : actual.map((l) =>
            l.producto.id === productoId ? { ...l, cantidad: Math.min(cantidad, l.producto.disponible) } : l,
          ),
    );

  const porCodigo = useCallback(
    async (codigo: string) => {
      setEscaneando(false);
      const { datos } = await ventasApi.productos(codigo);
      const producto = datos.find((p) => p.codigoBarras === codigo);
      if (!producto) return avisar("Ningún producto tiene ese código.", "error");
      if (producto.disponible === 0) return avisar(`${producto.nombre} está agotado.`, "error");
      setBuscar("");
      agregar(producto);
    },
    [agregar, avisar],
  );

  if (!sesion.datos) return <Esqueleto className="h-96 rounded-[var(--radius-panel)]" />;

  if (!abierta) {
    return (
      <>
        <Encabezado titulo="Vender" />
        <Seccion>
          <EstadoVacio
            icono={<Landmark />}
            titulo="Abre tu caja para vender"
            texto="Cada venta se cobra en una sesión de caja abierta, con su fondo inicial."
            accion={
              <Link href="/caja/">
                <Boton>Ir a Caja</Boton>
              </Link>
            }
          />
        </Seccion>
      </>
    );
  }

  const resumenCarrito = (
    <ResumenCarrito
      carrito={carrito}
      total={total}
      alCambiar={cambiar}
      alVaciar={() => setCarrito([])}
      alCobrar={() => {
        setCarritoAbierto(false);
        setCobrando(true);
      }}
    />
  );

  return (
    <>
      <Encabezado
        titulo="Vender"
        subtitulo={`${sesion.datos.sesion!.caja.nombre} · ${sesion.datos.sesion!.sucursal.nombre}`}
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          <Buscador
            valor={buscar}
            alCambiar={setBuscar}
            placeholder="Buscar por nombre o código"
            alEscanear={() => setEscaneando(true)}
            alIngresarCodigo={porCodigo}
          />

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {!productos.datos
              ? Array.from({ length: 8 }, (_, i) => <Esqueleto key={i} className="h-48 rounded-2xl" />)
              : productos.datos.datos.map((producto) => {
                  const enCarrito = carrito.find((l) => l.producto.id === producto.id)?.cantidad ?? 0;
                  const agotado = producto.disponible === 0;
                  return (
                    <button
                      key={producto.id}
                      type="button"
                      disabled={agotado}
                      onClick={() => agregar(producto)}
                      className={`presionable relative flex flex-col rounded-2xl bg-superficie p-3 text-left shadow-[var(--shadow-panel)] ring-1 ring-inset transition-shadow disabled:opacity-50 ${
                        enCarrito ? "ring-2 ring-cereza-500" : "ring-chocolate-100 hover:ring-chocolate-300"
                      }`}
                    >
                      <FotoProducto
                        productoId={producto.id}
                        tieneFoto={producto.tieneFoto}
                        categoria={producto.categoria}
                        className="aspect-[4/3] w-full"
                      />
                      {enCarrito > 0 && (
                        <span className="cifra absolute top-2 right-2 grid size-7 place-items-center rounded-full bg-cereza-600 text-sm font-bold text-white">
                          {enCarrito}
                        </span>
                      )}
                      <span className="mt-2 line-clamp-2 text-[15px] leading-snug font-semibold">{producto.nombre}</span>
                      <span className="mt-auto flex items-end justify-between gap-2 pt-1">
                        <span className="cifra font-bold">{formatoSoles(producto.precio)}</span>
                        <span className={`text-xs ${agotado ? "text-cereza-700" : "text-chocolate-500"}`}>
                          {agotado ? "Agotado" : `${producto.disponible} disp.`}
                        </span>
                      </span>
                    </button>
                  );
                })}
          </div>

          {/* Espacio para que la barra del carrito no tape los últimos productos en el celular. */}
          {carrito.length > 0 && <div className="h-20 xl:hidden" aria-hidden />}

          {productos.datos?.total === 0 && (
            <EstadoVacio
              compacto
              icono={<PackageSearch />}
              titulo="Sin resultados"
              texto="Prueba con otro nombre o escanea el código."
            />
          )}
        </div>

        {/* Escritorio: el carrito siempre visible a la derecha. */}
        <aside className="hidden xl:block">
          <div className="sticky top-6">{resumenCarrito}</div>
        </aside>
      </div>

      {/* Celular: barra fija con el total que abre el carrito. */}
      {carrito.length > 0 && (
        <Portal>
          <button
            type="button"
            onClick={() => setCarritoAbierto(true)}
            className="presionable fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-30 flex h-14 items-center justify-between rounded-2xl bg-cereza-600 px-5 font-semibold text-white shadow-[var(--shadow-cereza)] lg:right-6 lg:bottom-6 lg:left-auto lg:w-96 xl:hidden"
          >
            <span className="flex items-center gap-2">
              <ShoppingBasket className="size-5" />
              {unidades} {unidades === 1 ? "producto" : "productos"}
            </span>
            <span className="cifra">{formatoSoles(total)}</span>
          </button>
        </Portal>
      )}

      <Panel abierto={carritoAbierto} alCerrar={() => setCarritoAbierto(false)} titulo="Carrito">
        {resumenCarrito}
      </Panel>

      <Cobro
        abierto={cobrando}
        carrito={carrito}
        total={total}
        alCerrar={() => setCobrando(false)}
        alVender={() => {
          setCarrito([]);
          setVersion((v) => v + 1);
        }}
        alFaltarStock={() => setVersion((v) => v + 1)}
      />

      <Escaner abierto={escaneando} alCerrar={() => setEscaneando(false)} alLeer={porCodigo} />
    </>
  );
}

// ─────────────────────────────── Carrito ───────────────────────────────

function ResumenCarrito({
  carrito,
  total,
  alCambiar,
  alVaciar,
  alCobrar,
}: {
  carrito: LineaCarrito[];
  total: number;
  alCambiar: (productoId: string, cantidad: number) => void;
  alVaciar: () => void;
  alCobrar: () => void;
}) {
  const boton =
    "presionable grid size-9 place-items-center rounded-[10px] bg-chocolate-100 text-chocolate-800 hover:bg-chocolate-200";

  return (
    <Seccion
      titulo="Carrito"
      accion={
        carrito.length > 0 && (
          <Boton variante="fantasma" tamano="sm" icono={<Trash2 className="size-4" />} onClick={alVaciar}>
            Vaciar
          </Boton>
        )
      }
    >
      {carrito.length === 0 ? (
        <EstadoVacio compacto icono={<ShoppingBasket />} titulo="Carrito vacío" texto="Toca un producto para agregarlo." />
      ) : (
        <>
          <ul className="flex flex-col divide-y divide-chocolate-100">
            {carrito.map(({ producto, cantidad }) => (
              <li key={producto.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{producto.nombre}</p>
                  <p className="cifra text-sm text-chocolate-500">
                    {formatoSoles(producto.precio)} × {cantidad} ={" "}
                    {formatoSoles((centimos(producto.precio) * cantidad) / 100)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" aria-label="Quitar uno" className={boton} onClick={() => alCambiar(producto.id, cantidad - 1)}>
                    <Minus className="size-4" />
                  </button>
                  <span className="cifra w-7 text-center font-bold">{cantidad}</span>
                  <button
                    type="button"
                    aria-label="Agregar uno"
                    className={boton}
                    disabled={cantidad >= producto.disponible}
                    onClick={() => alCambiar(producto.id, cantidad + 1)}
                  >
                    <Plus className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-end justify-between border-t border-chocolate-100 pt-4">
            <span className="font-semibold">Total</span>
            <span className="cifra font-display text-3xl font-bold">{formatoSoles(total)}</span>
          </div>
          <Boton ancho tamano="lg" className="mt-4" onClick={alCobrar}>
            Cobrar
          </Boton>
        </>
      )}
    </Seccion>
  );
}

// ─────────────────────────────── Cobro ───────────────────────────────

interface PagoEditable {
  metodo: MetodoPago;
  importe: string;
}

function Cobro({
  abierto,
  carrito,
  total,
  alCerrar,
  alVender,
  alFaltarStock,
}: {
  abierto: boolean;
  carrito: LineaCarrito[];
  total: number;
  alCerrar: () => void;
  alVender: () => void;
  alFaltarStock: () => void;
}) {
  const [pagos, setPagos] = useState<PagoEditable[]>([{ metodo: "EFECTIVO", importe: "" }]);
  const [error, setError] = useState<string>();
  const [enviando, setEnviando] = useState(false);
  const [vendida, setVendida] = useState<Venta | null>(null);
  // Una clave por intento de cobro: si la red falla y se reintenta, no se duplica la venta (CA-06.17).
  const clave = useRef<string>(crypto.randomUUID());

  const pagado = pagos.reduce((suma, pago) => suma + centimos(Number(pago.importe.replace(",", ".")) || 0), 0) / 100;
  const falta = Math.max(0, Math.round((total - pagado) * 100) / 100);
  const vuelto = Math.max(0, Math.round((pagado - total) * 100) / 100);
  const usados = new Set(pagos.map((pago) => pago.metodo));

  // Exacto y los montos con que suele pagar un cliente: redondeo a 10, a 50 y a 100.
  const atajos = useMemo(() => {
    const redondeos = [10, 50, 100].map((paso) => Math.ceil(total / paso) * paso);
    return [...new Set([total, ...redondeos.filter((monto) => monto > total)])].slice(0, 4);
  }, [total]);

  function cerrar() {
    if (vendida) {
      setVendida(null);
      setPagos([{ metodo: "EFECTIVO", importe: "" }]);
      clave.current = crypto.randomUUID();
    }
    setError(undefined);
    alCerrar();
  }

  async function confirmar() {
    setEnviando(true);
    setError(undefined);
    try {
      const venta = await ventasApi.confirmar(clave.current, {
        lineas: carrito.map((linea) => ({ productoId: linea.producto.id, cantidad: linea.cantidad })),
        pagos: pagos
          .map((pago) => ({ metodo: pago.metodo, importe: Number(pago.importe.replace(",", ".")) }))
          .filter((pago) => pago.importe > 0),
      });
      setVendida(venta);
      alVender();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : "No se pudo registrar la venta.");
      if (e instanceof ErrorApi && e.codigo === "STOCK_INSUFICIENTE") {
        // El stock cambió: la próxima confirmación es otra venta, con otra clave.
        clave.current = crypto.randomUUID();
        alFaltarStock();
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Panel
      abierto={abierto}
      alCerrar={cerrar}
      titulo={vendida ? `Venta N.º ${vendida.numero}` : "Cobrar"}
      subtitulo={vendida ? "Registrada, cobrada y descontada del stock." : `Total a cobrar: ${formatoSoles(total)}`}
      pie={
        vendida ? (
          <Boton ancho tamano="lg" onClick={cerrar}>
            Nueva venta
          </Boton>
        ) : (
          <Boton ancho tamano="lg" cargando={enviando} disabled={falta > 0 || total === 0} onClick={confirmar}>
            Confirmar venta
          </Boton>
        )
      }
    >
      {vendida ? (
        <div className="flex flex-col items-center gap-4 py-4 text-center">
          <CheckCircle2 className="size-14 text-pistacho-500" />
          <p className="cifra font-display text-4xl font-bold">{formatoSoles(vendida.total)}</p>
          {vendida.vuelto > 0 && (
            <div className="rounded-2xl bg-caramelo-100 px-6 py-3">
              <p className="text-sm text-caramelo-700">Vuelto</p>
              <p className="cifra text-2xl font-bold text-caramelo-700">{formatoSoles(vendida.vuelto)}</p>
            </div>
          )}
          <ul className="w-full text-left text-sm">
            {vendida.lineas.map((linea) => (
              <li key={linea.productoId} className="flex justify-between border-b border-chocolate-100 py-2">
                <span>
                  {linea.cantidad} × {linea.nombre}
                </span>
                <span className="cifra">{formatoSoles(linea.subtotal)}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-chocolate-500">
            {vendida.pagos.map((pago) => `${textoMetodo(pago.metodo)} ${formatoSoles(pago.importe)}`).join(" · ")}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {pagos.map((pago, indice) => (
            <div key={indice} className="flex flex-col gap-3 rounded-2xl bg-harina p-4">
              <div className="flex flex-wrap gap-2">
                {METODOS.filter((m) => m.valor === pago.metodo || !usados.has(m.valor)).map((metodo) => (
                  <button
                    key={metodo.valor}
                    type="button"
                    onClick={() => setPagos((p) => p.map((x, i) => (i === indice ? { ...x, metodo: metodo.valor } : x)))}
                    className={`presionable rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 ring-inset ${
                      pago.metodo === metodo.valor
                        ? "bg-chocolate-900 text-crema ring-chocolate-900"
                        : "bg-superficie text-chocolate-800 ring-chocolate-200"
                    }`}
                  >
                    {metodo.texto}
                  </button>
                ))}
                {pagos.length > 1 && (
                  <button
                    type="button"
                    aria-label="Quitar pago"
                    onClick={() => setPagos((p) => p.filter((_, i) => i !== indice))}
                    className="ml-auto grid size-8 place-items-center rounded-full text-chocolate-500 hover:bg-chocolate-100"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
              <Campo
                etiqueta={`Importe en ${textoMetodo(pago.metodo).toLowerCase()}`}
                prefijo="S/"
                inputMode="decimal"
                value={pago.importe}
                onChange={(e) =>
                  setPagos((p) => p.map((x, i) => (i === indice ? { ...x, importe: e.target.value } : x)))
                }
              />
              {pago.metodo === "EFECTIVO" && (
                <div className="flex flex-wrap gap-2">
                  {atajos.map((monto, i) => (
                    <Boton
                      key={monto}
                      variante="secundario"
                      tamano="sm"
                      onClick={() => setPagos((p) => p.map((x, j) => (j === indice ? { ...x, importe: monto.toFixed(2) } : x)))}
                    >
                      {i === 0 ? "Exacto" : formatoSoles(monto)}
                    </Boton>
                  ))}
                </div>
              )}
            </div>
          ))}

          {pagos.length < METODOS.length && falta > 0 && (
            <Boton
              variante="fantasma"
              icono={<Plus className="size-4" />}
              onClick={() =>
                setPagos((p) => [
                  ...p,
                  { metodo: METODOS.find((m) => !usados.has(m.valor))!.valor, importe: falta.toFixed(2) },
                ])
              }
            >
              Combinar con otro método
            </Boton>
          )}

          <dl className="flex flex-col gap-2 border-t border-chocolate-100 pt-4 text-[15px]">
            <div className="flex justify-between">
              <dt>Recibido</dt>
              <dd className="cifra font-semibold">{formatoSoles(pagado)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>{falta > 0 ? "Falta" : "Vuelto"}</dt>
              <dd>
                <Insignia tono={falta > 0 ? "alerta" : "exito"}>{formatoSoles(falta > 0 ? falta : vuelto)}</Insignia>
              </dd>
            </div>
          </dl>

          {error && (
            <p className="rounded-xl bg-cereza-50 px-4 py-3 text-sm font-medium text-cereza-700" role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </Panel>
  );
}
