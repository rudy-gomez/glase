"use client";

import {
  AtSign,
  Box,
  Clock,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  ScanLine,
  ShoppingBag,
  Sparkles,
  Timer,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { formatoSoles, unidadCorta } from "@/shared/formato";
import { sonarAgregar, sonarExito } from "@/shared/sonidos";
import { Isotipo } from "@/shared/ui/Logo";
import { estiloPara } from "../catalogo/FotoProducto";
import {
  type Carta,
  type PaseMesa,
  type PedidoMesa,
  type ProductoCarta,
  tiendaPublicaApi,
  urlFotoCarta,
  urlImagenTienda,
  urlModeloCarta,
} from "./api";
import { abrirEnAndroid, abrirEnIphone, type SoporteRA, soporteRealidadAumentada } from "./realidadAumentada";

const Visor3D = dynamic(() => import("./Visor3D"), { ssr: false });

type Pedido = Record<string, number>;

/**
 * Tienda virtual pública: glase.app/<enlace>/.
 * Cualquiera ve la carta; solo quien escaneó el QR de su mesa puede pedir durante 15 minutos.
 */
export function PaginaTienda({ slug }: { slug: string }) {
  const [carta, setCarta] = useState<Carta | null>(null);
  const [noExiste, setNoExiste] = useState(false);
  const [pase, setPase] = useState<PaseMesa | null>(null);
  const [mesaInactiva, setMesaInactiva] = useState(false);
  const [categoria, setCategoria] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<ProductoCarta | null>(null);
  const [pedido, setPedido] = useState<Pedido>({});
  const [verPedido, setVerPedido] = useState(false);

  useEffect(() => {
    setMesaInactiva(new URLSearchParams(window.location.search).get("mesa") === "inactiva");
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
  }, [slug]);

  useEffect(() => {
    void refrescarPase();
  }, [refrescarPase]);

  // Con pase: el estado del pedido y el stock se actualizan solos.
  useEffect(() => {
    if (!pase) return;
    const intervalo = setInterval(refrescarPase, 12_000);
    return () => clearInterval(intervalo);
  }, [pase, refrescarPase]);

  const restante = useCuentaRegresiva(pase?.expiraEn ?? null);
  useEffect(() => {
    if (pase && restante === 0) {
      setPase(null);
      setVerPedido(false);
    }
  }, [pase, restante]);

  const puedePedir = Boolean(pase && pase.atencionAbierta && restante > 0);
  const productos = useMemo(() => carta?.productos ?? [], [carta]);
  const porId = useMemo(() => new Map(productos.map((p) => [p.id, p])), [productos]);

  const lineas = Object.entries(pedido)
    .map(([id, cantidad]) => ({ producto: porId.get(id), cantidad }))
    .filter((l): l is { producto: ProductoCarta; cantidad: number } => Boolean(l.producto) && l.cantidad > 0);
  const unidades = lineas.reduce((suma, l) => suma + l.cantidad, 0);
  const total = lineas.reduce((suma, l) => suma + l.cantidad * l.producto.precio, 0);

  const cambiar = (id: string, delta: number) => {
    setPedido((actual) => {
      const maximo = pase?.disponibles[id] ?? 0;
      const cantidad = Math.max(0, Math.min(maximo, (actual[id] ?? 0) + delta));
      if (delta > 0 && cantidad > (actual[id] ?? 0)) sonarAgregar();
      return { ...actual, [id]: cantidad };
    });
  };

  if (noExiste) return <TiendaNoDisponible />;
  if (!carta) return <CargandoTienda />;

  const { tienda } = carta;
  const estiloMarca = { "--marca": tienda.colorMarca } as CSSProperties;
  const visibles = categoria ? productos.filter((p) => p.categoria.id === categoria) : productos;
  const secciones = carta.categorias
    .map((c) => ({ ...c, productos: visibles.filter((p) => p.categoria.id === c.id) }))
    .filter((s) => s.productos.length > 0);
  const pedidoEnCurso =
    pase?.pedido && ["PENDIENTE", "ATENDIDO"].includes(pase.pedido.estado) ? pase.pedido : null;

  return (
    <div style={estiloMarca} className="min-h-dvh bg-harina pb-32 text-chocolate-900">
      <Portada tienda={tienda} />

      <main className="mx-auto max-w-[1120px] px-4 sm:px-6 lg:px-8">
        <Presentacion tienda={tienda} />

        <AnimatePresence initial={false}>
          {pase && (
            <motion.div
              key="mesa"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mt-5"
            >
              <AvisoMesa pase={pase} restante={restante} />
            </motion.div>
          )}
          {!pase && mesaInactiva && (
            <motion.p
              key="inactiva"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="mt-5 rounded-2xl bg-caramelo-100 px-4 py-3 text-sm text-caramelo-700"
            >
              Esta mesa no está recibiendo pedidos. Puedes ver la carta y pedir en el mostrador.
            </motion.p>
          )}
        </AnimatePresence>

        {pedidoEnCurso && <EstadoPedido pedido={pedidoEnCurso} />}

        {/* Categorías */}
        <nav
          aria-label="Categorías"
          className="sticky top-0 z-20 -mx-4 mt-6 border-b border-chocolate-100/80 bg-harina/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
        >
          <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[{ id: null, nombre: "Todo" }, ...carta.categorias].map((c) => {
              const activa = categoria === c.id;
              return (
                <button
                  key={c.id ?? "todo"}
                  type="button"
                  aria-pressed={activa}
                  onClick={() => setCategoria(c.id)}
                  className={`relative shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${activa ? "text-white" : "bg-white text-chocolate-700 ring-1 ring-chocolate-100 hover:bg-chocolate-100/60"}`}
                >
                  {activa && (
                    <motion.span
                      layoutId="categoria-activa"
                      className="absolute inset-0 rounded-full bg-[var(--marca)]"
                      transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
                    />
                  )}
                  <span className="relative">{c.nombre}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {secciones.length === 0 ? (
          <p className="py-20 text-center text-chocolate-500">Pronto verás aquí nuestros productos.</p>
        ) : (
          secciones.map((seccion) => (
            <section key={seccion.id} className="mt-8">
              <h2 className="font-display text-[26px] font-semibold tracking-[-0.02em] lg:text-[30px]">
                {seccion.nombre}
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
                {seccion.productos.map((producto, i) => (
                  <TarjetaProducto
                    key={producto.id}
                    slug={slug}
                    producto={producto}
                    indice={i}
                    puedePedir={puedePedir}
                    disponible={pase?.disponibles[producto.id] ?? 0}
                    cantidad={pedido[producto.id] ?? 0}
                    alAbrir={() => setDetalle(producto)}
                    alCambiar={(delta) => cambiar(producto.id, delta)}
                  />
                ))}
              </div>
            </section>
          ))
        )}
      </main>

      <Pie tienda={tienda} />

      <DetalleProducto
        slug={slug}
        producto={detalle}
        puedePedir={puedePedir}
        disponible={detalle ? (pase?.disponibles[detalle.id] ?? 0) : 0}
        cantidad={detalle ? (pedido[detalle.id] ?? 0) : 0}
        alCambiar={(delta) => detalle && cambiar(detalle.id, delta)}
        alCerrar={() => setDetalle(null)}
      />

      {/* Barra del pedido */}
      <AnimatePresence>
        {puedePedir && unidades > 0 && !verPedido && (
          <motion.div
            initial={{ y: 120 }}
            animate={{ y: 0 }}
            exit={{ y: 120 }}
            transition={{ type: "spring", bounce: 0.25, duration: 0.45 }}
            className="fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            <button
              type="button"
              onClick={() => setVerPedido(true)}
              className="mx-auto flex h-14 w-full max-w-md items-center gap-3 rounded-2xl bg-[var(--marca)] pr-5 pl-3 text-white shadow-[0_18px_40px_-16px_rgb(0_0_0/0.55)] active:scale-[0.98]"
            >
              <span className="grid size-9 place-items-center rounded-xl bg-white/15">
                <ShoppingBag className="size-5" />
              </span>
              <span className="flex-1 text-left text-[15px] font-semibold">
                Ver pedido · {unidades} {unidades === 1 ? "producto" : "productos"}
              </span>
              <span className="cifra text-[15px] font-bold">{formatoSoles(total)}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <HojaPedido
        abierta={verPedido && puedePedir}
        mesa={pase?.mesa.nombre ?? ""}
        lineas={lineas}
        total={total}
        bloqueado={Boolean(pedidoEnCurso && pedidoEnCurso.estado === "PENDIENTE")}
        alCambiar={cambiar}
        alCerrar={() => setVerPedido(false)}
        alEnviar={async (nota) => {
          const enviado = await tiendaPublicaApi.pedir({
            lineas: lineas.map((l) => ({ productoId: l.producto.id, cantidad: l.cantidad })),
            nota: nota || undefined,
          });
          sonarExito();
          setPedido({});
          setVerPedido(false);
          setPase((actual) => (actual ? { ...actual, pedido: enviado } : actual));
          void refrescarPase();
        }}
      />
    </div>
  );
}

/** Segundos que quedan hasta la hora indicada; se actualiza cada segundo. */
function useCuentaRegresiva(hasta: string | null) {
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

// ───────────────────────────── Cabecera ─────────────────────────────

function Portada({ tienda }: { tienda: Carta["tienda"] }) {
  return (
    <header className="relative h-[230px] overflow-hidden sm:h-[300px] lg:h-[360px]">
      {tienda.tienePortada ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={urlImagenTienda(tienda.slug, "portada", tienda.version)}
          alt=""
          fetchPriority="high"
          className="absolute inset-0 size-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 bg-[var(--marca)]">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgb(255_255_255/0.18),transparent_45%),radial-gradient(circle_at_85%_70%,rgb(255_255_255/0.12),transparent_40%)]" />
          <Sparkles className="absolute top-10 right-[12%] size-16 text-white/15" strokeWidth={1.2} />
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-harina" />
    </header>
  );
}

function Presentacion({ tienda }: { tienda: Carta["tienda"] }) {
  const datos = [
    tienda.horario && { icono: Clock, texto: tienda.horario },
    tienda.direccion && { icono: MapPin, texto: tienda.direccion },
  ].filter(Boolean) as { icono: typeof Clock; texto: string }[];

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
      className="relative -mt-16 sm:-mt-20"
    >
      <div className="flex items-end gap-4">
        <div className="grid size-[92px] shrink-0 place-items-center overflow-hidden rounded-[28px] bg-white shadow-[0_16px_36px_-18px_rgb(0_0_0/0.45)] ring-4 ring-harina sm:size-[112px]">
          {tienda.tieneLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={urlImagenTienda(tienda.slug, "logo", tienda.version)}
              alt={`Logo de ${tienda.nombre}`}
              className="size-full object-cover"
            />
          ) : (
            <span className="font-display text-[40px] font-semibold text-[var(--marca)]">
              {tienda.nombre.charAt(0)}
            </span>
          )}
        </div>
      </div>
      <h1 className="mt-4 font-display text-[32px] leading-[1.05] font-semibold tracking-[-0.03em] text-balance sm:text-[44px]">
        {tienda.nombre}
      </h1>
      {tienda.descripcion && (
        <p className="mt-2 max-w-[62ch] text-[15px] leading-6 text-chocolate-600 sm:text-base">
          {tienda.descripcion}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {datos.map(({ icono: Icono, texto }) => (
          <span
            key={texto}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[13px] text-chocolate-700 ring-1 ring-chocolate-100"
          >
            <Icono className="size-3.5 text-[var(--marca)]" />
            {texto}
          </span>
        ))}
        {tienda.instagram && (
          <a
            href={`https://instagram.com/${tienda.instagram}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[13px] font-medium text-chocolate-700 ring-1 ring-chocolate-100 hover:bg-chocolate-100/50"
          >
            <AtSign className="size-3.5 text-[var(--marca)]" />
            {tienda.instagram}
          </a>
        )}
        {tienda.whatsapp && (
          <a
            href={`https://wa.me/${tienda.whatsapp}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#1f9d55] px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-[#188a49]"
          >
            <MessageCircle className="size-3.5" />
            WhatsApp
          </a>
        )}
      </div>
    </motion.section>
  );
}

function AvisoMesa({ pase, restante }: { pase: PaseMesa; restante: number }) {
  const minutos = Math.floor(restante / 60);
  const segundos = String(restante % 60).padStart(2, "0");

  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white p-3 pr-4 shadow-[0_12px_30px_-22px_rgb(0_0_0/0.5)] ring-1 ring-chocolate-100">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--marca)] text-white">
        <ScanLine className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold">
          {pase.mesa.nombre} · {pase.mesa.sucursal}
        </p>
        <p className="text-[13px] text-chocolate-500">
          {pase.atencionAbierta
            ? "Elige tus productos y envía tu pedido."
            : "En este momento no se reciben pedidos. Consulta en el mostrador."}
        </p>
      </div>
      {pase.atencionAbierta && (
        <span
          className={`cifra inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-semibold ${restante < 120 ? "bg-cereza-50 text-cereza-700" : "bg-chocolate-100 text-chocolate-700"}`}
          title="Tiempo para pedir"
        >
          <Timer className="size-3.5" />
          {minutos}:{segundos}
        </span>
      )}
    </div>
  );
}

function EstadoPedido({ pedido }: { pedido: PedidoMesa }) {
  const atendido = pedido.estado === "ATENDIDO";
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`mt-3 rounded-2xl p-4 ${atendido ? "bg-pistacho-100 text-pistacho-700" : "bg-white ring-1 ring-chocolate-100"}`}
    >
      <p className="font-semibold">
        {atendido
          ? "¡Tu pedido ya está en preparación!"
          : "Pedido enviado. Te avisamos aquí cuando lo atiendan."}
      </p>
      <p className={`mt-1 text-sm ${atendido ? "" : "text-chocolate-500"}`}>
        {pedido.lineas.map((l) => `${l.cantidad} × ${l.nombre}`).join(" · ")} — {formatoSoles(pedido.total)}
      </p>
      {!atendido && (
        <p className="mt-2 flex items-center gap-2 text-[13px] text-chocolate-500">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--marca)] opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-[var(--marca)]" />
          </span>
          Esperando a que caja lo reciba
        </p>
      )}
    </motion.div>
  );
}

// ───────────────────────────── Productos ─────────────────────────────

function FotoCarta({
  slug,
  producto,
  className,
}: {
  slug: string;
  producto: ProductoCarta;
  className: string;
}) {
  const [fallo, setFallo] = useState(false);
  const estilo = estiloPara(producto.categoria.nombre);
  const Icono = estilo.icono;

  if (producto.tieneFoto && !fallo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={urlFotoCarta(slug, producto.id)}
        alt={producto.nombre}
        loading="lazy"
        decoding="async"
        onError={() => setFallo(true)}
        className={`object-cover ${className}`}
      />
    );
  }
  return (
    <div className={`grid place-items-center ${estilo.fondo} ${className}`} aria-hidden>
      <Icono className={`size-[34%] ${estilo.color}`} strokeWidth={1.5} />
    </div>
  );
}

function TarjetaProducto({
  slug,
  producto,
  indice,
  puedePedir,
  disponible,
  cantidad,
  alAbrir,
  alCambiar,
}: {
  slug: string;
  producto: ProductoCarta;
  indice: number;
  puedePedir: boolean;
  disponible: number;
  cantidad: number;
  alAbrir: () => void;
  alCambiar: (delta: number) => void;
}) {
  const agotado = puedePedir && disponible <= 0;

  return (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.35, delay: Math.min(indice, 6) * 0.04 }}
      className="group flex flex-col overflow-hidden rounded-[22px] bg-white p-2 shadow-[0_10px_28px_-22px_rgb(60_30_10/0.55)] ring-1 ring-chocolate-100/70"
    >
      <button
        type="button"
        onClick={alAbrir}
        className="relative block text-left"
        aria-label={`Ver ${producto.nombre}`}
      >
        <FotoCarta
          slug={slug}
          producto={producto}
          className={`aspect-[4/3] w-full rounded-[16px] transition-transform duration-500 group-hover:scale-[1.02] ${agotado ? "opacity-60 grayscale" : ""}`}
        />
        {producto.tieneModelo && (
          <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-black/45 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-md">
            <Box className="size-3" /> 3D
          </span>
        )}
      </button>
      <div className="flex flex-1 flex-col px-1.5 pt-2.5 pb-1">
        <button type="button" onClick={alAbrir} className="text-left">
          <h3 className="line-clamp-2 text-[15px] leading-snug font-semibold">{producto.nombre}</h3>
          {producto.descripcion && (
            <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-[1.35] text-chocolate-500">
              {producto.descripcion}
            </p>
          )}
        </button>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2.5">
          <span className="cifra text-[16px] font-bold">{formatoSoles(producto.precio)}</span>
          {puedePedir &&
            (agotado ? (
              <span className="rounded-full bg-chocolate-100 px-2 py-0.5 text-[11px] font-semibold text-chocolate-500">
                Agotado
              </span>
            ) : cantidad > 0 ? (
              <Cantidad cantidad={cantidad} maximo={disponible} alCambiar={alCambiar} compacto />
            ) : (
              <button
                type="button"
                onClick={() => alCambiar(1)}
                aria-label={`Agregar ${producto.nombre}`}
                className="grid size-9 place-items-center rounded-full bg-[var(--marca)] text-white shadow-md active:scale-90"
              >
                <Plus className="size-[18px]" />
              </button>
            ))}
        </div>
      </div>
    </motion.article>
  );
}

function Cantidad({
  cantidad,
  maximo,
  alCambiar,
  compacto = false,
}: {
  cantidad: number;
  maximo: number;
  alCambiar: (delta: number) => void;
  compacto?: boolean;
}) {
  const boton = `grid place-items-center rounded-full transition active:scale-90 disabled:opacity-35 ${compacto ? "size-8" : "size-11"}`;
  return (
    <div className="flex items-center gap-1 rounded-full bg-chocolate-100/70 p-0.5">
      <button
        type="button"
        onClick={() => alCambiar(-1)}
        aria-label="Quitar uno"
        className={`${boton} bg-white`}
      >
        <Minus className="size-4" />
      </button>
      <span className={`cifra text-center font-bold ${compacto ? "w-5 text-sm" : "w-8 text-lg"}`}>
        {cantidad}
      </span>
      <button
        type="button"
        onClick={() => alCambiar(1)}
        disabled={cantidad >= maximo}
        aria-label="Agregar uno"
        className={`${boton} bg-[var(--marca)] text-white`}
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

// ───────────────────────────── Hojas ─────────────────────────────

/** Hoja que sube desde abajo en el celular y es una ventana centrada en escritorio. */
function Hoja({
  abierta,
  alCerrar,
  children,
  etiqueta,
}: {
  abierta: boolean;
  alCerrar: () => void;
  children: React.ReactNode;
  etiqueta: string;
}) {
  useEffect(() => {
    if (!abierta) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const conEscape = (e: KeyboardEvent) => e.key === "Escape" && alCerrar();
    window.addEventListener("keydown", conEscape);
    return () => {
      document.body.style.overflow = anterior;
      window.removeEventListener("keydown", conEscape);
    };
  }, [abierta, alCerrar]);

  return (
    <AnimatePresence>
      {abierta && (
        <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-6">
          <motion.div
            className="absolute inset-0 bg-chocolate-950/45 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={alCerrar}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={etiqueta}
            initial={{ y: "100%", opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0.6 }}
            transition={{ type: "spring", bounce: 0.12, duration: 0.45 }}
            className="relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-harina sm:max-w-[560px] sm:rounded-[28px]"
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function DetalleProducto({
  slug,
  producto,
  puedePedir,
  disponible,
  cantidad,
  alCambiar,
  alCerrar,
}: {
  slug: string;
  producto: ProductoCarta | null;
  puedePedir: boolean;
  disponible: number;
  cantidad: number;
  alCambiar: (delta: number) => void;
  alCerrar: () => void;
}) {
  const [en3d, setEn3d] = useState(false);
  const [soporte, setSoporte] = useState<SoporteRA>(null);
  const [abriendoRA, setAbriendoRA] = useState(false);
  const ultimo = useRef(producto);
  if (producto) ultimo.current = producto;
  const visible = producto ?? ultimo.current;

  useEffect(() => setSoporte(soporteRealidadAumentada()), []);
  useEffect(() => setEn3d(false), [producto?.id]);

  async function verEnMesa() {
    if (!visible) return;
    const url = urlModeloCarta(slug, visible.id);
    if (soporte === "android") {
      abrirEnAndroid(url, visible.nombre);
      return;
    }
    setAbriendoRA(true);
    try {
      await abrirEnIphone(url);
    } finally {
      setAbriendoRA(false);
    }
  }

  return (
    <Hoja abierta={producto !== null} alCerrar={alCerrar} etiqueta={visible?.nombre ?? "Producto"}>
      {visible && (
        <>
          <div className="relative aspect-[4/3] w-full shrink-0 bg-chocolate-100 sm:aspect-[16/11]">
            {en3d && visible.tieneModelo ? (
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,#ffffff,#ece6dc)] text-[var(--marca)]">
                <Visor3D url={urlModeloCarta(slug, visible.id)} />
              </div>
            ) : (
              <FotoCarta slug={slug} producto={visible} className="absolute inset-0 size-full" />
            )}
            <button
              type="button"
              onClick={alCerrar}
              aria-label="Cerrar"
              className="absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-white/85 text-chocolate-800 shadow backdrop-blur"
            >
              <X className="size-5" />
            </button>
            {visible.tieneModelo && (
              <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1 rounded-full bg-white/85 p-1 shadow backdrop-blur">
                {[
                  { valor: false, texto: "Foto" },
                  { valor: true, texto: "3D" },
                ].map((opcion) => (
                  <button
                    key={opcion.texto}
                    type="button"
                    aria-pressed={en3d === opcion.valor}
                    onClick={() => setEn3d(opcion.valor)}
                    className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${en3d === opcion.valor ? "bg-[var(--marca)] text-white" : "text-chocolate-700"}`}
                  >
                    {opcion.texto}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="overflow-y-auto px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <p className="text-[13px] font-semibold tracking-wide text-[var(--marca)] uppercase">
              {visible.categoria.nombre}
            </p>
            <h2 className="mt-1 font-display text-[28px] leading-tight font-semibold tracking-[-0.02em]">
              {visible.nombre}
            </h2>
            <p className="cifra mt-1 text-xl font-bold">
              {formatoSoles(visible.precio)}
              <span className="ml-1 text-sm font-normal text-chocolate-500">
                / {unidadCorta(visible.unidad, visible.unidadNombre)}
              </span>
            </p>
            {visible.descripcion && (
              <p className="mt-3 text-[15px] leading-6 text-chocolate-600">{visible.descripcion}</p>
            )}

            {visible.tieneModelo && soporte && (
              <button
                type="button"
                onClick={verEnMesa}
                disabled={abriendoRA}
                className="mt-5 flex w-full items-center gap-3 rounded-2xl bg-chocolate-900 p-3 pr-4 text-left text-white transition active:scale-[0.99] disabled:opacity-70"
              >
                <span className="grid size-11 place-items-center rounded-xl bg-white/10">
                  <Box className="size-5" />
                </span>
                <span className="flex-1">
                  <span className="block font-semibold">{abriendoRA ? "Preparando…" : "Ver en tu mesa"}</span>
                  <span className="block text-[13px] text-white/70">
                    Apunta la cámara y míralo en tamaño real
                  </span>
                </span>
              </button>
            )}

            {puedePedir && (
              <div className="mt-5 flex items-center justify-between gap-3 border-t border-chocolate-100 pt-4">
                {disponible <= 0 ? (
                  <p className="text-sm font-semibold text-chocolate-500">Agotado por hoy</p>
                ) : cantidad > 0 ? (
                  <>
                    <span className="text-sm text-chocolate-600">En tu pedido</span>
                    <Cantidad cantidad={cantidad} maximo={disponible} alCambiar={alCambiar} />
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => alCambiar(1)}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[var(--marca)] font-semibold text-white active:scale-[0.99]"
                  >
                    <Plus className="size-5" /> Agregar al pedido
                  </button>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </Hoja>
  );
}

function HojaPedido({
  abierta,
  mesa,
  lineas,
  total,
  bloqueado,
  alCambiar,
  alCerrar,
  alEnviar,
}: {
  abierta: boolean;
  mesa: string;
  lineas: { producto: ProductoCarta; cantidad: number }[];
  total: number;
  bloqueado: boolean;
  alCambiar: (id: string, delta: number) => void;
  alCerrar: () => void;
  alEnviar: (nota: string) => Promise<void>;
}) {
  const [nota, setNota] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enviar() {
    setEnviando(true);
    setError(null);
    try {
      await alEnviar(nota.trim());
      setNota("");
    } catch (err) {
      setError(err instanceof ErrorApi ? err.message : "No se pudo enviar el pedido. Intenta de nuevo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Hoja abierta={abierta} alCerrar={alCerrar} etiqueta="Tu pedido">
      <div className="flex items-center justify-between border-b border-chocolate-100 px-5 py-4">
        <div>
          <h2 className="font-display text-[24px] font-semibold">Tu pedido</h2>
          <p className="text-sm text-chocolate-500">{mesa}</p>
        </div>
        <button
          type="button"
          onClick={alCerrar}
          aria-label="Cerrar"
          className="grid size-10 place-items-center rounded-full bg-white ring-1 ring-chocolate-100"
        >
          <X className="size-5" />
        </button>
      </div>
      <ul className="divide-y divide-chocolate-100 overflow-y-auto px-5">
        {lineas.map(({ producto, cantidad }) => (
          <li key={producto.id} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{producto.nombre}</p>
              <p className="cifra text-sm text-chocolate-500">{formatoSoles(producto.precio * cantidad)}</p>
            </div>
            <Cantidad
              cantidad={cantidad}
              maximo={Infinity}
              alCambiar={(delta) => alCambiar(producto.id, delta)}
              compacto
            />
          </li>
        ))}
      </ul>
      <div className="border-t border-chocolate-100 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <label className="block">
          <span className="text-sm font-semibold text-chocolate-800">Nota para la tienda (opcional)</span>
          <input
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            maxLength={140}
            placeholder="Ej. sin velas, para llevar"
            className="mt-1.5 h-11 w-full rounded-xl bg-white px-3 text-[15px] ring-1 ring-chocolate-200 outline-none focus:ring-2 focus:ring-[var(--marca)]"
          />
        </label>
        {error && <p className="mt-3 rounded-xl bg-cereza-50 px-3 py-2 text-sm text-cereza-700">{error}</p>}
        {bloqueado && (
          <p className="mt-3 rounded-xl bg-caramelo-100 px-3 py-2 text-sm text-caramelo-700">
            Ya enviaste un pedido. Podrás enviar otro cuando caja lo reciba.
          </p>
        )}
        <button
          type="button"
          onClick={enviar}
          disabled={enviando || bloqueado || lineas.length === 0}
          className="mt-4 flex h-13 w-full items-center justify-between rounded-2xl bg-[var(--marca)] px-5 py-3.5 font-semibold text-white disabled:opacity-60"
        >
          <span>{enviando ? "Enviando…" : "Enviar pedido"}</span>
          <span className="cifra">{formatoSoles(total)}</span>
        </button>
        <p className="mt-2 text-center text-xs text-chocolate-500">Pagas en caja cuando te lo entreguen.</p>
      </div>
    </Hoja>
  );
}

// ───────────────────────────── Estados ─────────────────────────────

function Pie({ tienda }: { tienda: Carta["tienda"] }) {
  return (
    <footer className="mx-auto mt-16 flex max-w-[1120px] flex-wrap items-center justify-between gap-3 border-t border-chocolate-100 px-4 py-6 text-[13px] text-chocolate-500 sm:px-6 lg:px-8">
      <p>
        © {new Date().getFullYear()} {tienda.nombre}
      </p>
      <a href="/" className="inline-flex items-center gap-1.5 hover:text-chocolate-800">
        <Isotipo className="size-5" /> Hecho con Glasé
      </a>
    </footer>
  );
}

function CargandoTienda() {
  return (
    <div className="min-h-dvh bg-harina">
      <div className="h-[230px] animate-pulse bg-chocolate-100 sm:h-[300px]" />
      <div className="mx-auto -mt-12 max-w-[1120px] px-4 sm:px-6">
        <div className="size-[92px] animate-pulse rounded-[28px] bg-chocolate-200 ring-4 ring-harina" />
        <div className="mt-4 h-9 w-64 animate-pulse rounded-xl bg-chocolate-100" />
        <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="aspect-[3/4] animate-pulse rounded-[22px] bg-chocolate-100" />
          ))}
        </div>
      </div>
    </div>
  );
}

function TiendaNoDisponible() {
  return (
    <div className="grid min-h-dvh place-items-center bg-harina px-6 text-center">
      <div>
        <Isotipo className="mx-auto size-14" />
        <h1 className="mt-5 font-display text-[30px] font-semibold">Esta tienda no está disponible</h1>
        <p className="mt-2 text-chocolate-500">Revisa el enlace o vuelve a escanear el código de tu mesa.</p>
        <a
          href="/"
          className="mt-6 inline-flex rounded-full bg-hoja-800 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Ir a Glasé
        </a>
      </div>
    </div>
  );
}
