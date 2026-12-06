"use client";

import {
  CheckCircle2,
  Clock,
  CreditCard,
  LayoutGrid,
  HandCoins,
  Landmark,
  MapPin,
  Minus,
  PackageSearch,
  Plus,
  ShoppingBasket,
  ShoppingCart,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { type MouseEvent, type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { formatoSoles } from "@/shared/formato";
import { sonarAgregar, sonarExito } from "@/shared/sonidos";
import { CheckExito } from "@/shared/ui/CheckExito";
import { useConsulta, useDiferido } from "@/shared/hooks/useConsulta";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Buscador } from "@/shared/ui/Buscador";
import { Campo } from "@/shared/ui/Campos";
import { Encabezado, EstadoVacio, Esqueleto, Insignia, Seccion } from "@/shared/ui/Elementos";
import { Panel } from "@/shared/ui/Panel";
import { Portal } from "@/shared/ui/Portal";
import { cajaApi, METODOS, type MetodoPago, textoMetodo } from "../caja/api";
import { Escaner } from "../catalogo/Escaner";
import { estiloPara, FotoProducto } from "../catalogo/FotoProducto";
import { IconoMetodo } from "@/shared/ui/MetodosPago";
import { type PedidoMesa, tiendaApi } from "../tienda/api";
import { PedidosMesaCaja } from "../tienda/PedidosMesaCaja";
import { useModuloTienda } from "../tienda/useModuloTienda";
import { type ProductoVenta, type Venta, ventasApi } from "./api";

interface LineaCarrito {
  producto: ProductoVenta;
  cantidad: number;
}

interface Vuelo {
  id: string;
  producto: ProductoVenta;
  desde: { x: number; y: number };
  hasta: { x: number; y: number };
}

/** Tamaño de la miniatura que vuela al carrito. */
const MINIATURA = 64;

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
  const [categoria, setCategoria] = useState("");
  const [vuelo, setVuelo] = useState<Vuelo | null>(null);
  const [llegadas, setLlegadas] = useState(0);
  const reducirMovimiento = useReducedMotion();
  // Destinos del vuelo al carrito: el ícono del carrito (escritorio) o la barra inferior (celular).
  const destinoEscritorio = useRef<HTMLSpanElement>(null);
  const destinoCelular = useRef<HTMLButtonElement>(null);
  const termino = useDiferido(buscar);
  const moduloTienda = useModuloTienda();
  const { ubicacion, ubicaciones, elegirUbicacion } = useSesion();

  const abierta = Boolean(sesion.datos?.sesion);
  const productos = useConsulta(
    () => (abierta ? ventasApi.productos(termino) : Promise.resolve(null)),
    [abierta, termino, version],
  );

  const categorias = useMemo(
    () => [...new Set((productos.datos?.datos ?? []).map((p) => p.categoria))].sort(),
    [productos.datos],
  );
  const visibles = (productos.datos?.datos ?? []).filter((p) => !categoria || p.categoria === categoria);

  /** La foto del producto vuela hasta el carrito: confirma el toque sin mirar la otra columna. */
  function volarAlCarrito(evento: MouseEvent<HTMLElement>, producto: ProductoVenta) {
    if (reducirMovimiento) return;
    const foto = evento.currentTarget.querySelector("[data-foto]");
    const destino = [destinoEscritorio.current, destinoCelular.current].find(
      (el) => el && el.getBoundingClientRect().width > 0,
    );
    if (!foto || !destino) return;
    const desde = foto.getBoundingClientRect();
    const hasta = destino.getBoundingClientRect();
    // Una sola miniatura a la vez: un toque nuevo reemplaza al vuelo anterior.
    setVuelo({
      id: crypto.randomUUID(),
      producto,
      desde: {
        x: desde.left + desde.width / 2 - MINIATURA / 2,
        y: desde.top + desde.height / 2 - MINIATURA / 2,
      },
      hasta: {
        x: hasta.left + hasta.width / 2 - MINIATURA / 2,
        y: hasta.top + hasta.height / 2 - MINIATURA / 2,
      },
    });
  }

  const total =
    carrito.reduce((suma, linea) => suma + centimos(linea.producto.precio) * linea.cantidad, 0) / 100;
  const unidades = carrito.reduce((suma, linea) => suma + linea.cantidad, 0);

  // El aviso se decide fuera de setCarrito: avisar dentro del actualizador cambia otro componente al renderizar.
  const carritoActual = useRef(carrito);
  carritoActual.current = carrito;

  /** Agrega una unidad; devuelve false si ya no hay stock para más. */
  const agregar = useCallback(
    (producto: ProductoVenta) => {
      const linea = carritoActual.current.find((l) => l.producto.id === producto.id);
      if (linea && linea.cantidad >= producto.disponible) {
        avisar(`Solo hay ${producto.disponible} de ${producto.nombre}.`, "error");
        return false;
      }
      setCarrito((actual) =>
        actual.some((l) => l.producto.id === producto.id)
          ? actual.map((l) => (l.producto.id === producto.id ? { ...l, cantidad: l.cantidad + 1 } : l))
          : [...actual, { producto, cantidad: 1 }],
      );
      sonarAgregar();
      return true;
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

  /**
   * Pedido desde una mesa: se marca como atendido y sus productos pasan al
   * carrito, con el stock real de este momento. Luego se cobra como cualquier venta.
   */
  const cargarPedido = useCallback(
    async (pedido: PedidoMesa) => {
      if (carritoActual.current.length > 0) {
        avisar("Cobra o vacía el carrito actual antes de cargar otro pedido.", "error");
        return false;
      }
      const encontrados = await Promise.all(
        pedido.lineas.map(async (linea) => {
          const { datos } = await ventasApi.productos(linea.nombre);
          return { linea, producto: datos.find((p) => p.id === linea.productoId) };
        }),
      );
      await tiendaApi.atender(pedido.id);

      const lineas = encontrados
        .filter((e): e is { linea: typeof e.linea; producto: ProductoVenta } => Boolean(e.producto))
        .map(({ linea, producto }) => ({ producto, cantidad: Math.min(linea.cantidad, producto.disponible) }))
        .filter((l) => l.cantidad > 0);
      const incompleto =
        lineas.length < pedido.lineas.length ||
        lineas.some((l) => l.cantidad < pedido.lineas.find((p) => p.productoId === l.producto.id)!.cantidad);

      setCarrito(lineas);
      sonarAgregar();
      // En el celular el carrito va en una hoja; en escritorio ya está a la vista.
      if (!window.matchMedia("(min-width: 1280px)").matches) setCarritoAbierto(true);
      avisar(
        incompleto
          ? `Pedido de ${pedido.mesa.nombre} cargado. Ya no alcanza el stock de algún producto: revisa el carrito.`
          : `Pedido de ${pedido.mesa.nombre} cargado al carrito`,
        incompleto ? "error" : "exito",
      );
      return true;
    },
    [avisar],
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
      destino={destinoEscritorio}
      llegadas={llegadas}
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

  // Cada usuario tiene una sola caja abierta: Vender opera en su sucursal, aunque el selector muestre otra.
  const sucursalCaja = sesion.datos.sesion!.sucursal;
  const ubicacionCaja = ubicaciones.find((u) => u.sucursalId === sucursalCaja.id);

  return (
    <>
      {/* Banda superior con foto de fondo, como en Inicio e Inventario. */}
      <section className="inicio-cabecera -mx-4 -mt-5 mb-6 sm:-mx-6 lg:-mx-10 lg:-mt-9">
        <motion.div
          className="mx-auto max-w-[1320px] px-4 pt-6 pb-7 sm:px-6 lg:px-10 lg:pt-9 lg:pb-10"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <div className="flex items-center gap-3">
            <Sparkles className="size-7 text-cereza-500 lg:size-8" strokeWidth={1.8} />
            <h1 className="font-display text-[32px] leading-tight font-semibold tracking-[-0.04em] lg:text-[44px]">
              Vender
            </h1>
          </div>
          <p className="mt-1 text-sm text-chocolate-600 lg:text-[15px]">
            Registra tus ventas de forma rápida y sencilla.
          </p>
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-xs font-medium text-chocolate-700 shadow-sm ring-1 ring-white backdrop-blur-sm">
            <span className="size-2 rounded-full bg-pistacho-500" />
            {sesion.datos.sesion!.caja.nombre} · {sesion.datos.sesion!.sucursal.nombre}
          </p>
          {ubicacion?.sucursalId && ubicacion.sucursalId !== sucursalCaja.id && (
            <div className="mt-3 flex max-w-xl flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl bg-white/90 px-4 py-3 text-sm text-chocolate-700 shadow-sm ring-1 ring-white backdrop-blur-sm">
              <MapPin className="size-4 shrink-0 text-cereza-500" />
              <p className="min-w-0 flex-1">
                Estás en <strong>{ubicacion.nombre}</strong>, pero tu caja está abierta en{" "}
                <strong>{sucursalCaja.nombre}</strong>. Aquí vendes y recibes pedidos de esa sucursal.
              </p>
              {ubicacionCaja && (
                <Boton variante="secundario" tamano="sm" onClick={() => elegirUbicacion(ubicacionCaja.id)}>
                  Cambiar a {sucursalCaja.nombre}
                </Boton>
              )}
            </div>
          )}
        </motion.div>
      </section>

      {moduloTienda && (
        <PedidosMesaCaja sucursalId={sesion.datos.sesion!.sucursal.id} alCargar={cargarPedido} />
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          <Buscador
            valor={buscar}
            alCambiar={setBuscar}
            placeholder="Buscar por nombre o código"
            alEscanear={() => setEscaneando(true)}
            alIngresarCodigo={porCodigo}
          />

          {categorias.length > 1 && (
            <div className="sin-barra -mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1">
              {[{ valor: "", texto: "Todos" }, ...categorias.map((c) => ({ valor: c, texto: c }))].map(
                (opcion) => {
                  const activa = categoria === opcion.valor;
                  const Icono = opcion.valor ? estiloPara(opcion.valor).icono : LayoutGrid;
                  return (
                    <button
                      key={opcion.valor || "todos"}
                      type="button"
                      onClick={() => setCategoria(opcion.valor)}
                      aria-pressed={activa}
                      className={`presionable relative flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${
                        activa
                          ? "text-white"
                          : "bg-white text-chocolate-800 shadow-[0_4px_14px_-8px_rgb(120_70_40/0.35)] ring-1 ring-chocolate-100 ring-inset hover:bg-cereza-50"
                      }`}
                    >
                      {activa && (
                        <motion.span
                          layoutId="categoria-activa"
                          className="absolute inset-0 rounded-full bg-hoja-800 shadow-[0_8px_18px_-8px_rgb(27_70_54/0.6)]"
                          transition={{ type: "spring", duration: 0.4, bounce: 0.18 }}
                        />
                      )}
                      <Icono className="relative size-4" />
                      <span className="relative">{opcion.texto}</span>
                    </button>
                  );
                },
              )}
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {!productos.datos
              ? Array.from({ length: 8 }, (_, i) => <Esqueleto key={i} className="h-56 rounded-2xl" />)
              : visibles.map((producto, i) => {
                  const enCarrito = carrito.find((l) => l.producto.id === producto.id)?.cantidad ?? 0;
                  const agotado = producto.disponible === 0;
                  return (
                    <motion.button
                      key={producto.id}
                      type="button"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: Math.min(i, 12) * 0.025, ease: [0.23, 1, 0.32, 1] }}
                      disabled={agotado}
                      onClick={(e) => {
                        if (agregar(producto)) volarAlCarrito(e, producto);
                      }}
                      className={`presionable group relative flex flex-col rounded-[20px] bg-superficie p-2.5 text-left shadow-[0_10px_30px_-20px_rgb(120_70_40/0.45)] ring-1 ring-inset transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-[0_22px_40px_-24px_rgb(120_70_40/0.5)] disabled:cursor-not-allowed disabled:hover:translate-y-0 ${
                        enCarrito ? "ring-2 ring-hoja-700" : "ring-chocolate-100"
                      }`}
                    >
                      <div data-foto className="relative overflow-hidden rounded-2xl bg-cereza-50">
                        <FotoProducto
                          productoId={producto.id}
                          tieneFoto={producto.tieneFoto}
                          categoria={producto.categoria}
                          className={`aspect-[4/3] w-full transition-transform duration-500 group-hover:scale-[1.04] ${agotado ? "grayscale-[0.6]" : ""}`}
                        />
                        {!agotado && (
                          <span
                            className={`absolute right-2 bottom-2 grid size-8 place-items-center rounded-full shadow-md transition-all duration-200 ${
                              enCarrito
                                ? "bg-hoja-800 text-white"
                                : "translate-y-1 bg-white/95 text-hoja-800 opacity-0 group-hover:translate-y-0 group-hover:opacity-100"
                            }`}
                            aria-hidden
                          >
                            <Plus className="size-4" strokeWidth={2.6} />
                          </span>
                        )}
                      </div>
                      <AnimatePresence>
                        {enCarrito > 0 && (
                          <motion.span
                            key={enCarrito}
                            initial={{ scale: 0.4, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.4, opacity: 0 }}
                            transition={{ type: "spring", duration: 0.35, bounce: 0.45 }}
                            className="cifra absolute top-1 right-1 grid size-7 place-items-center rounded-full bg-hoja-800 text-sm font-bold text-white shadow-md ring-2 ring-white"
                          >
                            {enCarrito}
                          </motion.span>
                        )}
                      </AnimatePresence>
                      <span className="mt-2.5 line-clamp-2 px-1 text-[15px] leading-snug font-semibold">
                        {producto.nombre}
                      </span>
                      <span className="mt-auto flex items-end justify-between gap-2 px-1 pt-1.5 pb-0.5">
                        <span className="cifra text-[17px] font-bold">{formatoSoles(producto.precio)}</span>
                        {agotado ? (
                          <Insignia tono="alerta">{producto.vencido > 0 ? "Vencido" : "Agotado"}</Insignia>
                        ) : (
                          <span
                            className={`text-xs ${producto.disponible <= 5 ? "font-semibold text-caramelo-700" : "text-chocolate-500"}`}
                          >
                            {producto.disponible} disp.
                          </span>
                        )}
                      </span>
                    </motion.button>
                  );
                })}
          </div>

          {/* Espacio para que la barra del carrito no tape los últimos productos en el celular. */}
          {carrito.length > 0 && <div className="h-20 xl:hidden" aria-hidden />}

          {productos.datos && visibles.length === 0 && (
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
            ref={destinoCelular}
            type="button"
            onClick={() => setCarritoAbierto(true)}
            className="presionable fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-30 flex h-14 items-center justify-between rounded-2xl bg-hoja-800 px-5 font-semibold text-white shadow-[0_16px_32px_-14px_rgb(27_70_54/0.7)] lg:right-6 lg:bottom-6 lg:left-auto lg:w-96 xl:hidden"
          >
            <span className="flex items-center gap-2">
              <ShoppingBasket className="size-5" />
              {unidades} {unidades === 1 ? "producto" : "productos"}
            </span>
            <span className="cifra">{formatoSoles(total)}</span>
          </button>
        </Portal>
      )}

      <Portal>
        {vuelo && (
          // Dos capas: la externa avanza en horizontal y la interna sube y cae.
          // Juntas dibujan una parábola suave, como un objeto lanzado al carrito.
          <motion.div
            key={vuelo.id}
            aria-hidden
            className="pointer-events-none fixed top-0 left-0 z-[60] will-change-transform"
            initial={{ x: vuelo.desde.x }}
            animate={{ x: vuelo.hasta.x }}
            transition={{ duration: 0.7, ease: [0.25, 0.1, 0.25, 1] }}
            onAnimationComplete={() => {
              setVuelo((v) => (v?.id === vuelo.id ? null : v));
              setLlegadas((n) => n + 1);
            }}
          >
            <motion.div
              className="overflow-hidden rounded-full shadow-[0_14px_30px_-10px_rgb(60_40_20/0.5)] ring-[3px] ring-white will-change-transform"
              style={{ width: MINIATURA, height: MINIATURA }}
              initial={{ y: vuelo.desde.y, scale: 1 }}
              animate={{ y: vuelo.hasta.y, scale: 0.42 }}
              transition={{
                y: { duration: 0.7, ease: [0.5, -0.55, 0.75, 1] },
                scale: { duration: 0.7, ease: [0.4, 0, 0.8, 0.6] },
              }}
            >
              <FotoProducto
                productoId={vuelo.producto.id}
                tieneFoto={vuelo.producto.tieneFoto}
                categoria={vuelo.producto.categoria}
                className="size-full rounded-none"
              />
            </motion.div>
          </motion.div>
        )}
      </Portal>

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
  destino,
  llegadas = 0,
  carrito,
  total,
  alCambiar,
  alVaciar,
  alCobrar,
}: {
  destino?: RefObject<HTMLSpanElement | null>;
  llegadas?: number;
  carrito: LineaCarrito[];
  total: number;
  alCambiar: (productoId: string, cantidad: number) => void;
  alVaciar: () => void;
  alCobrar: () => void;
}) {
  const boton =
    "presionable grid size-8 place-items-center rounded-[10px] bg-white text-chocolate-800 shadow-sm ring-1 ring-chocolate-200 ring-inset hover:bg-harina disabled:opacity-40";
  const unidades = carrito.reduce((s, l) => s + l.cantidad, 0);

  return (
    <Seccion>
      <header className="flex items-center gap-3">
        <span
          ref={destino}
          className="relative grid size-11 place-items-center rounded-2xl bg-hoja-100 text-hoja-800"
        >
          {/* Rebota cuando la foto aterriza en el carrito. */}
          <motion.span
            key={llegadas}
            initial={{ scale: 1 }}
            animate={llegadas ? { scale: [1, 1.22, 0.94, 1], rotate: [0, -8, 4, 0] } : {}}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="grid place-items-center"
          >
            <ShoppingCart className="size-5" />
          </motion.span>
          <AnimatePresence>
            {unidades > 0 && (
              <motion.span
                key={unidades}
                initial={{ scale: 0.3 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", duration: 0.4, bounce: 0.5 }}
                className="cifra absolute -top-1.5 -right-1.5 grid min-w-5 place-items-center rounded-full bg-cereza-600 px-1 text-[11px] font-bold text-white ring-2 ring-white"
              >
                {unidades}
              </motion.span>
            )}
          </AnimatePresence>
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg leading-tight font-semibold">Carrito</h2>
          <p className="text-sm text-chocolate-500">
            {carrito.length === 0
              ? "Aún sin productos"
              : `${carrito.length} ${carrito.length === 1 ? "producto" : "productos"} · ${unidades} und.`}
          </p>
        </div>
        {carrito.length > 0 && (
          <Boton variante="fantasma" tamano="sm" icono={<Trash2 className="size-4" />} onClick={alVaciar}>
            Vaciar
          </Boton>
        )}
      </header>

      {carrito.length === 0 ? (
        <div className="mt-4 flex flex-col items-center rounded-2xl border border-dashed border-chocolate-200 bg-harina/60 px-6 py-8 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-white text-cereza-600 shadow-sm">
            <ShoppingBasket className="size-6" />
          </span>
          <p className="mt-3 font-semibold">Tu carrito está vacío</p>
          <p className="mt-1 text-sm text-chocolate-500">
            Toca un producto para agregarlo o escanea su código.
          </p>
        </div>
      ) : (
        <>
          <ul className="mt-4 flex max-h-[46vh] flex-col gap-2 overflow-y-auto pr-1">
            <AnimatePresence initial={false}>
              {carrito.map(({ producto, cantidad }) => (
                <motion.li
                  key={producto.id}
                  layout
                  initial={{ opacity: 0, x: 24, scale: 0.96 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -24, height: 0, marginTop: 0, paddingTop: 0, paddingBottom: 0 }}
                  transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                  className="flex items-center gap-3 rounded-2xl bg-harina/70 p-2 ring-1 ring-chocolate-100 ring-inset"
                >
                  <FotoProducto
                    productoId={producto.id}
                    tieneFoto={producto.tieneFoto}
                    categoria={producto.categoria}
                    className="size-14"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold">{producto.nombre}</p>
                    <p className="cifra text-sm text-chocolate-500">
                      {formatoSoles(producto.precio)} × {cantidad}
                    </p>
                    <p className="cifra text-sm font-semibold text-hoja-800">
                      {formatoSoles((centimos(producto.precio) * cantidad) / 100)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Quitar uno"
                      className={boton}
                      onClick={() => alCambiar(producto.id, cantidad - 1)}
                    >
                      <Minus className="size-4" />
                    </button>
                    <span className="cifra w-6 text-center font-bold">{cantidad}</span>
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
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <dl className="mt-4 flex flex-col gap-1.5 border-t border-dashed border-chocolate-200 pt-4 text-sm">
            <div className="flex justify-between text-chocolate-500">
              <dt>Unidades</dt>
              <dd className="cifra">{unidades}</dd>
            </div>
            <div className="flex items-end justify-between">
              <dt className="text-base font-semibold">Total</dt>
              <dd className="cifra font-display text-3xl font-bold">{formatoSoles(total)}</dd>
            </div>
          </dl>
          <Boton
            ancho
            tamano="lg"
            variante="oscuro"
            className="mt-4 shadow-[0_14px_28px_-14px_rgb(27_70_54/0.7)]"
            icono={<CreditCard className="size-5" />}
            onClick={alCobrar}
          >
            Cobrar {formatoSoles(total)}
          </Boton>
          <div className="mt-3 flex items-center justify-center gap-1.5 text-xs text-chocolate-500">
            Aceptas
            {(["EFECTIVO", "YAPE", "PLIN", "TARJETA"] as const).map((m) => (
              <IconoMetodo key={m} metodo={m} className="size-6 rounded-md" />
            ))}
          </div>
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

  const pagado =
    pagos.reduce((suma, pago) => suma + centimos(Number(pago.importe.replace(",", ".")) || 0), 0) / 100;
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
      sonarExito();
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
    <>
      <VentaExitosa venta={abierto ? vendida : null} alCerrar={cerrar} />
      <Panel
        abierto={abierto && !vendida}
        alCerrar={cerrar}
        titulo="Cobrar"
        subtitulo={`Total a cobrar: ${formatoSoles(total)}`}
        pie={
          <Boton
            ancho
            tamano="lg"
            variante="oscuro"
            cargando={enviando}
            disabled={falta > 0 || total === 0}
            onClick={confirmar}
          >
            Confirmar venta
          </Boton>
        }
      >
        <div className="flex flex-col gap-5">
          {pagos.map((pago, indice) => (
            <div key={indice} className="flex flex-col gap-3 rounded-2xl bg-harina p-4">
              <div className="flex flex-wrap gap-2">
                {METODOS.filter((m) => m.valor === pago.metodo || !usados.has(m.valor)).map((metodo) => (
                  <button
                    key={metodo.valor}
                    type="button"
                    onClick={() =>
                      setPagos((p) => p.map((x, i) => (i === indice ? { ...x, metodo: metodo.valor } : x)))
                    }
                    className={`presionable flex items-center gap-2 rounded-full py-1 pr-3.5 pl-1 text-sm font-semibold ring-1 ring-inset transition-colors ${
                      pago.metodo === metodo.valor
                        ? "bg-hoja-100 text-hoja-900 ring-2 ring-hoja-700"
                        : "bg-superficie text-chocolate-800 ring-chocolate-200 hover:bg-harina"
                    }`}
                  >
                    <IconoMetodo metodo={metodo.valor} className="size-7 rounded-full" />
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
                onChange={(e) => {
                  // Solo números con un separador decimal y hasta 2 decimales.
                  const limpio = e.target.value.replace(/[^\d.,]/g, "").replace(",", ".");
                  if (!/^\d{0,6}(\.\d{0,2})?$/.test(limpio)) return;
                  setPagos((p) => p.map((x, i) => (i === indice ? { ...x, importe: limpio } : x)));
                }}
              />
              {pago.metodo === "EFECTIVO" && (
                <div className="flex flex-wrap gap-2">
                  {atajos.map((monto, i) => (
                    <Boton
                      key={monto}
                      variante="secundario"
                      tamano="sm"
                      onClick={() =>
                        setPagos((p) =>
                          p.map((x, j) => (j === indice ? { ...x, importe: monto.toFixed(2) } : x)),
                        )
                      }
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

          <ResumenPago total={total} pagado={pagado} falta={falta} vuelto={vuelto} />

          {error && (
            <p className="rounded-xl bg-cereza-50 px-4 py-3 text-sm font-medium text-cereza-700" role="alert">
              {error}
            </p>
          )}
        </div>
      </Panel>
    </>
  );
}

/**
 * Resumen del cobro: barra de avance de lo recibido y un recuadro destacado
 * que cambia entre "Falta cobrar", "Pago exacto" y "Vuelto a entregar".
 */
function ResumenPago({
  total,
  pagado,
  falta,
  vuelto,
}: {
  total: number;
  pagado: number;
  falta: number;
  vuelto: number;
}) {
  const avance = total > 0 ? Math.min(1, pagado / total) : 0;
  const estado = falta > 0 ? "falta" : vuelto > 0 ? "vuelto" : "exacto";
  const estilos = {
    falta: {
      caja: "bg-cereza-50 ring-cereza-100 text-cereza-700",
      icono: <Clock className="size-5" />,
      fondoIcono: "bg-white text-cereza-600",
      texto: "Falta cobrar",
      monto: falta,
    },
    vuelto: {
      caja: "bg-pistacho-100/70 ring-pistacho-500/20 text-pistacho-700",
      icono: <HandCoins className="size-5" />,
      fondoIcono: "bg-white text-pistacho-600",
      texto: "Vuelto a entregar",
      monto: vuelto,
    },
    exacto: {
      caja: "bg-pistacho-100/70 ring-pistacho-500/20 text-pistacho-700",
      icono: <CheckCircle2 className="size-5" />,
      fondoIcono: "bg-white text-pistacho-600",
      texto: "Pago exacto",
      monto: 0,
    },
  }[estado];

  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-[var(--shadow-panel)] ring-1 ring-chocolate-100">
      <dl className="flex flex-col gap-1.5 text-[15px]">
        <div className="flex justify-between text-chocolate-600">
          <dt>Total a cobrar</dt>
          <dd className="cifra font-semibold text-chocolate-900">{formatoSoles(total)}</dd>
        </div>
        <div className="flex justify-between text-chocolate-600">
          <dt>Recibido</dt>
          <dd className="cifra font-semibold text-chocolate-900">{formatoSoles(pagado)}</dd>
        </div>
      </dl>

      <div className="h-2 overflow-hidden rounded-full bg-chocolate-100">
        <motion.div
          className={`h-full rounded-full ${falta > 0 ? "bg-cereza-500" : "bg-pistacho-500"}`}
          initial={false}
          animate={{ width: `${avance * 100}%` }}
          transition={{ type: "spring", duration: 0.5, bounce: 0.1 }}
        />
      </div>

      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={estado}
          className={`flex items-center gap-3 rounded-xl px-4 py-3 ring-1 ring-inset ${estilos.caja}`}
          initial={{ opacity: 0, scale: 0.96, y: 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: -6 }}
          transition={{ type: "spring", duration: 0.35, bounce: 0.2 }}
        >
          <span
            className={`grid size-10 shrink-0 place-items-center rounded-full shadow-sm ${estilos.fondoIcono}`}
          >
            {estilos.icono}
          </span>
          <span className="flex-1 text-sm font-semibold">{estilos.texto}</span>
          {estado !== "exacto" && (
            <span className="cifra font-display text-[28px] leading-none font-bold">
              {formatoSoles(estilos.monto)}
            </span>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/** Ventana central de venta confirmada: check animado, total, vuelto y detalle. */
function VentaExitosa({ venta, alCerrar }: { venta: Venta | null; alCerrar: () => void }) {
  useEffect(() => {
    if (!venta) return;
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && alCerrar();
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [venta, alCerrar]);

  return (
    <Portal>
      <AnimatePresence>
        {venta && (
          <motion.div
            key="venta-exitosa"
            className="fixed inset-0 z-50 grid place-items-center p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
          >
            <div className="absolute inset-0 bg-chocolate-950/35 backdrop-blur-[3px]" onClick={alCerrar} />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="titulo-venta-exitosa"
              className="relative w-full max-w-[400px] overflow-hidden rounded-[28px] bg-white px-6 pt-2 pb-6 text-center shadow-[0_40px_90px_-30px_rgb(60_30_10/0.55),0_0_0_1px_rgb(255_255_255/0.7)]"
              initial={{ opacity: 0, scale: 0.9, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8, transition: { duration: 0.18 } }}
              transition={{ type: "spring", duration: 0.5, bounce: 0.25 }}
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(ellipse_at_top,rgb(46_154_107/0.14),transparent_70%)]" />
              <div className="relative -mb-4 flex justify-center">
                <CheckExito tamano={84} />
              </div>
              <motion.div
                className="relative"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.45, duration: 0.35 }}
              >
                <h2 id="titulo-venta-exitosa" className="text-2xl font-semibold">
                  ¡Venta registrada!
                </h2>
                <p className="mt-1 text-sm text-chocolate-500">
                  Venta N.º {venta.numero} · cobrada y descontada del stock
                </p>
                <p className="cifra mt-4 font-display text-[42px] leading-none font-bold">
                  {formatoSoles(venta.total)}
                </p>
                {venta.vuelto > 0 && (
                  <div className="mx-auto mt-4 w-fit rounded-2xl bg-caramelo-100 px-6 py-2.5">
                    <p className="text-xs font-semibold text-caramelo-700">Vuelto</p>
                    <p className="cifra text-2xl font-bold text-caramelo-700">{formatoSoles(venta.vuelto)}</p>
                  </div>
                )}
                <ul className="mt-5 max-h-40 overflow-y-auto rounded-2xl bg-harina px-4 py-1 text-left text-sm">
                  {venta.lineas.map((linea) => (
                    <li
                      key={linea.productoId}
                      className="flex justify-between gap-3 border-b border-chocolate-100 py-2 last:border-0"
                    >
                      <span className="min-w-0 truncate">
                        {linea.cantidad} × {linea.nombre}
                      </span>
                      <span className="cifra font-medium">{formatoSoles(linea.subtotal)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm text-chocolate-600">
                  {venta.pagos.map((pago) => (
                    <span key={pago.metodo} className="inline-flex items-center gap-1.5">
                      <IconoMetodo metodo={pago.metodo} className="size-6 rounded-md" />
                      {formatoSoles(pago.importe)}
                    </span>
                  ))}
                </div>
                <Boton ancho tamano="lg" variante="oscuro" className="mt-6" autoFocus onClick={alCerrar}>
                  Nueva venta
                </Boton>
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Portal>
  );
}
