"use client";

import {
  Check,
  ChefHat,
  ChevronLeft,
  ConciergeBell,
  MapPin,
  Plus,
  ScanLine,
  Search,
  Send,
  ShoppingBag,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion, useScroll } from "motion/react";
import { type MouseEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { formatoSoles } from "@/shared/formato";
import { sonarAgregar, sonarExito } from "@/shared/sonidos";
import {
  type Carta,
  type PaseMesa,
  type PedidoMesa,
  type ProductoCarta,
  tiendaPublicaApi,
  urlImagenTienda,
} from "../api";
import {
  Blonda,
  Cantidad,
  Chispas,
  DetalleProducto,
  elegirDestacados,
  FotoCarta,
  Hoja,
  LogoTienda,
  raizTienda,
  SALIDA,
  sitioDe,
} from "./comunes";
import { useCuentaRegresiva } from "./useTiendaPublica";

type Pedido = Record<string, number>;
interface Vuelo {
  id: number;
  producto: ProductoCarta;
  desde: { x: number; y: number };
}

/** Lo que dura el pase del QR (la API usa el mismo valor). */
const MINUTOS_PASE = 15;

/**
 * Carta para pedir desde la mesa: glase.app/<enlace>/carta/.
 * Sin pase solo se mira; con el pase del QR se arma y envía el pedido.
 */
export function CartaMesa({
  carta,
  pase,
  setPase,
  refrescarPase,
}: {
  carta: Carta;
  pase: PaseMesa | null;
  setPase: (actualizar: (actual: PaseMesa | null) => PaseMesa | null) => void;
  refrescarPase: () => Promise<void>;
}) {
  const { tienda, productos } = carta;
  const reducir = useReducedMotion();
  const [mesaInactiva, setMesaInactiva] = useState(false);
  const [detalle, setDetalle] = useState<ProductoCarta | null>(null);
  const [pedido, setPedido] = useState<Pedido>({});
  const [verPedido, setVerPedido] = useState(false);
  const [buscar, setBuscar] = useState("");
  const [vuelos, setVuelos] = useState<Vuelo[]>([]);
  const [enviado, setEnviado] = useState(false);
  const bolsa = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    setMesaInactiva(new URLSearchParams(window.location.search).get("mesa") === "inactiva");
  }, []);

  // Con pase: el estado del pedido y el stock se actualizan solos.
  useEffect(() => {
    if (!pase) return;
    const intervalo = setInterval(() => {
      if (document.visibilityState === "visible") void refrescarPase();
    }, 8_000);
    return () => clearInterval(intervalo);
  }, [pase, refrescarPase]);

  const restante = useCuentaRegresiva(pase?.expiraEn ?? null);
  useEffect(() => {
    if (pase && restante === 0) {
      setPase(() => null);
      setVerPedido(false);
    }
  }, [pase, restante, setPase]);

  const puedePedir = Boolean(pase && pase.atencionAbierta && restante > 0);
  const porId = useMemo(() => new Map(productos.map((p) => [p.id, p])), [productos]);
  const lineas = Object.entries(pedido)
    .map(([id, cantidad]) => ({ producto: porId.get(id), cantidad }))
    .filter((l): l is { producto: ProductoCarta; cantidad: number } => Boolean(l.producto) && l.cantidad > 0);
  const unidades = lineas.reduce((suma, l) => suma + l.cantidad, 0);
  const total = lineas.reduce((suma, l) => suma + l.cantidad * l.producto.precio, 0);

  const cambiar = useCallback(
    (id: string, delta: number) => {
      setPedido((actual) => {
        const maximo = pase?.disponibles[id] ?? 0;
        const cantidad = Math.max(0, Math.min(maximo, (actual[id] ?? 0) + delta));
        if (delta > 0 && cantidad > (actual[id] ?? 0)) sonarAgregar();
        return { ...actual, [id]: cantidad };
      });
    },
    [pase],
  );

  /** La foto vuela hasta la bolsa: confirma el toque sin mirar abajo. */
  function agregarConVuelo(evento: MouseEvent<HTMLElement>, producto: ProductoCarta) {
    cambiar(producto.id, 1);
    if (reducir) return;
    const caja = evento.currentTarget.getBoundingClientRect();
    setVuelos((actuales) => [
      ...actuales.slice(-2),
      { id: Date.now(), producto, desde: { x: caja.left + caja.width / 2, y: caja.top + caja.height / 2 } },
    ]);
  }

  const termino = buscar.trim().toLowerCase();
  const filtrados = termino
    ? productos.filter((p) => `${p.nombre} ${p.descripcion ?? ""}`.toLowerCase().includes(termino))
    : productos;
  const secciones = carta.categorias
    .map((c) => ({ ...c, productos: filtrados.filter((p) => p.categoria.id === c.id) }))
    .filter((s) => s.productos.length > 0);
  const activa = useSeccionActiva(secciones.map((s) => s.id));
  const recomendados = useMemo(
    () => elegirDestacados(carta, 6).filter((p) => p.tieneFoto),
    [carta],
  );

  const ultimo = pase?.pedido ?? null;
  const pendiente = ultimo?.estado === "PENDIENTE";

  const propsFila = (producto: ProductoCarta) => ({
    slug: tienda.slug,
    producto,
    puedePedir,
    disponible: pase?.disponibles[producto.id] ?? 0,
    cantidad: pedido[producto.id] ?? 0,
    alAbrir: () => setDetalle(producto),
    alAgregar: (e: MouseEvent<HTMLElement>) => agregarConVuelo(e, producto),
    alCambiar: (delta: number) => cambiar(producto.id, delta),
  });

  return (
    <div {...raizTienda(tienda)} className="tienda min-h-dvh pb-40">
      <Cabecera
        tienda={tienda}
        pase={pase}
        puedePedir={puedePedir}
        mesaInactiva={mesaInactiva}
        restante={restante}
      />

      <main className="mx-auto max-w-[1080px] px-4 sm:px-6">
        <AnimatePresence>{ultimo && <SeguimientoPedido key={ultimo.id} pedido={ultimo} />}</AnimatePresence>

        {/* Buscar y categorías: siguen arriba al bajar */}
        <BarraCategorias tienda={tienda} secciones={secciones} activa={activa} restante={puedePedir ? restante : null}>
          <label className="relative block">
            <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-[var(--suave)]" />
            <input
              type="search"
              value={buscar}
              onChange={(e) => setBuscar(e.target.value)}
              placeholder="¿Qué se te antoja hoy?"
              className="sombra-tienda h-12 w-full rounded-full bg-white pr-4 pl-11 text-[16px] outline-none placeholder:text-[var(--suave)]/70 focus:ring-2 focus:ring-[var(--marca)]"
            />
          </label>
        </BarraCategorias>

        {!termino && recomendados.length >= 2 && (
          <Recomendados productos={recomendados}>{(p) => <TarjetaRecomendada key={p.id} {...propsFila(p)} />}</Recomendados>
        )}

        {secciones.length === 0 ? (
          <div className="py-20 text-center">
            <span className="sombra-tienda mx-auto grid size-16 place-items-center rounded-full bg-white text-[var(--marca)]">
              <Search className="size-6" />
            </span>
            <p className="mt-4 text-[var(--suave)]">
              {termino
                ? `No encontramos “${buscar.trim()}” en la carta.`
                : "Pronto verás aquí nuestros productos."}
            </p>
          </div>
        ) : (
          secciones.map((seccion) => (
            <section
              key={seccion.id}
              id={`c-${seccion.id}`}
              data-seccion={seccion.id}
              className="scroll-mt-40 pt-10"
            >
              <div className="flex items-baseline gap-3">
                <h2 className="tienda-titulo text-[26px] sm:text-[30px]">{seccion.nombre}</h2>
                <span className="text-[14px] text-[var(--suave)]">{seccion.productos.length}</span>
              </div>
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
                {seccion.productos.map((producto) => (
                  <TarjetaProducto key={producto.id} {...propsFila(producto)} />
                ))}
              </ul>
            </section>
          ))
        )}

        <p className="mt-14 text-center text-[13px] text-[var(--suave)]">
          {tienda.nombre} · Precios en soles, iguales a los del mostrador.
        </p>
      </main>

      <DetalleProducto
        slug={tienda.slug}
        producto={detalle}
        alCerrar={() => setDetalle(null)}
        pedir={
          puedePedir && detalle
            ? {
                disponible: pase?.disponibles[detalle.id] ?? 0,
                cantidad: pedido[detalle.id] ?? 0,
                alCambiar: (delta) => cambiar(detalle.id, delta),
              }
            : undefined
        }
      />

      {/* Fotos que vuelan a la bolsa */}
      {vuelos.map((vuelo) => (
        <VueloABolsa
          key={vuelo.id}
          slug={tienda.slug}
          vuelo={vuelo}
          destino={bolsa}
          alTerminar={() => setVuelos((v) => v.filter((x) => x.id !== vuelo.id))}
        />
      ))}

      {/* Barra del pedido */}
      <AnimatePresence>
        {puedePedir && unidades > 0 && !verPedido && (
          <motion.div
            initial={{ y: 120 }}
            animate={{ y: 0 }}
            exit={{ y: 120 }}
            transition={{ type: "spring", bounce: 0.25, duration: 0.45 }}
            className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          >
            <div className="sombra-tienda-alta mx-auto flex max-w-md items-center gap-3 rounded-[26px] bg-white/90 p-2 pl-2.5 ring-1 ring-black/5 backdrop-blur-xl">
              <span
                ref={bolsa}
                className="relative grid size-12 shrink-0 place-items-center rounded-[18px] bg-[var(--marca-suave)] text-[var(--marca)]"
              >
                <ShoppingBag className="size-5" />
                <motion.span
                  key={unidades}
                  initial={{ scale: 0.4 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", bounce: 0.6, duration: 0.4 }}
                  className="boton-marca cifra absolute -top-1.5 -right-1.5 grid size-[22px] place-items-center rounded-full text-[11px] font-bold"
                >
                  {unidades}
                </motion.span>
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block text-[15px] font-semibold">Tu pedido</span>
                <span className="block text-[13px] text-[var(--suave)]">
                  {unidades} {unidades === 1 ? "producto" : "productos"}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setVerPedido(true)}
                className="boton-marca flex h-12 shrink-0 items-center gap-2 rounded-[18px] px-5 text-[15px] font-semibold active:scale-[0.97]"
              >
                Ver · <span className="cifra">{formatoSoles(total)}</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <HojaPedido
        abierta={verPedido && puedePedir}
        slug={tienda.slug}
        mesa={pase?.mesa.nombre ?? ""}
        lineas={lineas}
        total={total}
        bloqueado={pendiente}
        alCambiar={cambiar}
        alCerrar={() => setVerPedido(false)}
        alEnviar={async (nota) => {
          const nuevo = await tiendaPublicaApi.pedir({
            lineas: lineas.map((l) => ({ productoId: l.producto.id, cantidad: l.cantidad })),
            nota: nota || undefined,
          });
          sonarExito();
          setPedido({});
          setVerPedido(false);
          setEnviado(true);
          setPase((actual) => (actual ? { ...actual, pedido: nuevo } : actual));
          window.scrollTo({ top: 0, behavior: reducir ? "auto" : "smooth" });
          void refrescarPase();
        }}
      />

      <PedidoEnviado visible={enviado} alCerrar={() => setEnviado(false)} />
    </div>
  );
}

/** Categoría visible mientras se baja por la carta. */
function useSeccionActiva(ids: string[]) {
  const [activa, setActiva] = useState<string | null>(null);
  const clave = ids.join(",");
  useEffect(() => {
    const visibles = new Map<string, number>();
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const e of entradas) {
          const id = (e.target as HTMLElement).dataset.seccion!;
          if (e.isIntersecting) visibles.set(id, e.boundingClientRect.top);
          else visibles.delete(id);
        }
        const primera = clave.split(",").find((id) => visibles.has(id));
        if (primera) setActiva(primera);
      },
      { rootMargin: "-160px 0px -55% 0px" },
    );
    document.querySelectorAll("[data-seccion]").forEach((el) => observador.observe(el));
    return () => observador.disconnect();
  }, [clave]);
  return activa ?? ids[0] ?? null;
}

// ───────────────────────────── Cabecera ─────────────────────────────

function Cabecera({
  tienda,
  pase,
  puedePedir,
  mesaInactiva,
  restante,
}: {
  tienda: Carta["tienda"];
  pase: PaseMesa | null;
  puedePedir: boolean;
  mesaInactiva: boolean;
  restante: number;
}) {
  const artesanal = sitioDe(tienda).estilo === "artesanal";
  const [titulo, texto] = pase
    ? puedePedir
      ? [pase.mesa.nombre, "Elige lo que se te antoje y envía tu pedido. Pagas al final, en caja."]
      : [pase.mesa.nombre, "En este momento no recibimos pedidos en mesa. Consulta en el mostrador."]
    : mesaInactiva
      ? ["Esta mesa no toma pedidos", "Puedes ver la carta y pedir en el mostrador."]
      : ["Nuestra carta", "Para pedir desde tu mesa, escanea el código QR que está sobre ella."];

  return (
    <header className="relative">
      <div className="relative h-[210px] overflow-hidden sm:h-[260px]">
        {tienda.tienePortada ? (
          <motion.img
            src={urlImagenTienda(tienda.slug, "portada", tienda.version)}
            alt=""
            initial={{ scale: 1.12 }}
            animate={{ scale: 1 }}
            transition={{ duration: 1.4, ease: SALIDA }}
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,var(--marca-media),var(--marca-suave)_55%,var(--fondo-2))]">
            <Chispas />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/0 to-black/10" />
        <div className="absolute inset-x-0 top-0 mx-auto flex max-w-[1080px] items-center justify-between px-4 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6">
          <a
            href={`/${tienda.slug}/`}
            aria-label={`Ir a ${tienda.nombre}`}
            className="grid size-11 place-items-center rounded-full bg-white/85 text-[#2b1d17] shadow-lg backdrop-blur transition active:scale-95"
          >
            <ChevronLeft className="size-5" />
          </a>
          {pase && puedePedir && <RelojMesa restante={restante} />}
        </div>
        {artesanal && <Blonda className="absolute -bottom-px left-0" />}
      </div>

      <div className="relative mx-auto -mt-16 max-w-[1080px] px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1, ease: SALIDA }}
          className="sombra-tienda-alta relative rounded-[var(--r-lg)] bg-white px-5 pt-12 pb-5 sm:px-7"
        >
          <LogoTienda
            tienda={tienda}
            className="absolute -top-9 left-5 size-[72px] rounded-full text-[30px] shadow-lg ring-4 ring-white sm:left-7"
          />
          <p className="text-[14px] font-medium text-[var(--suave)]">{tienda.nombre}</p>
          <h1 className="tienda-titulo mt-1 text-[clamp(30px,7vw,44px)] leading-[1.02]">{titulo}</h1>
          {pase && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--marca-suave)] px-3 py-1 text-[13px] font-semibold text-[var(--marca-oscura)]">
              <MapPin className="size-3.5" /> {pase.mesa.sucursal}
            </p>
          )}
          <p className="mt-3 max-w-[52ch] text-[15px] leading-relaxed text-[var(--suave)]">{texto}</p>
          {!pase && (
            <div className="mt-4 flex items-center gap-3 rounded-[var(--r-md)] bg-[var(--fondo)] p-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-[var(--marca)] shadow-sm">
                <ScanLine className="size-5" />
              </span>
              <p className="text-[13.5px] leading-snug text-[var(--suave)]">
                Estás viendo la carta. El QR de la mesa te da 15 minutos para enviar tu pedido.
              </p>
            </div>
          )}
        </motion.div>
      </div>
    </header>
  );
}

/** Anillo que se vacía con los minutos que quedan para pedir. */
function RelojMesa({ restante, compacto = false }: { restante: number; compacto?: boolean }) {
  const fraccion = restante / (MINUTOS_PASE * 60);
  const urgente = restante < 120;
  const minutos = Math.floor(restante / 60);
  const segundos = String(restante % 60).padStart(2, "0");
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-2 rounded-full py-1 pr-3 pl-1 text-[13px] font-semibold ${compacto ? "" : "shadow-lg backdrop-blur"} ${urgente ? "bg-[#fde8df] text-[#9c3a19]" : compacto ? "bg-[var(--marca-suave)] text-[var(--tinta)]" : "bg-white/85 text-[#2b1d17]"}`}
      title="Tiempo para enviar tu pedido"
    >
      <svg viewBox="0 0 36 36" className="size-7 -rotate-90" aria-hidden>
        <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="4" />
        <circle
          cx="18"
          cy="18"
          r="15"
          fill="none"
          stroke={urgente ? "currentColor" : "var(--marca)"}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${fraccion * 94.25} 94.25`}
          className="transition-[stroke-dasharray] duration-1000 ease-linear"
        />
      </svg>
      <span className="cifra">
        {minutos}:{segundos}
      </span>
    </span>
  );
}

/** Buscador y categorías. Al bajar se pegan arriba y aparece el nombre de la tienda. */
function BarraCategorias({
  tienda,
  secciones,
  activa,
  restante,
  children,
}: {
  tienda: Carta["tienda"];
  secciones: { id: string; nombre: string }[];
  activa: string | null;
  restante: number | null;
  children: React.ReactNode;
}) {
  const { scrollY } = useScroll();
  const barra = useRef<HTMLDivElement>(null);
  const [pegada, setPegada] = useState(false);
  useEffect(
    () =>
      scrollY.on("change", () => {
        const arriba = barra.current?.getBoundingClientRect().top ?? 1;
        setPegada(arriba <= 0.5);
      }),
    [scrollY],
  );

  return (
    <>
      <div className="mt-6">{children}</div>
      <div
        ref={barra}
        className={`sticky top-0 z-30 -mx-4 mt-4 px-4 py-2.5 transition-[background-color,box-shadow] duration-300 sm:-mx-6 sm:px-6 ${pegada ? "bg-[var(--fondo)]/88 shadow-[0_10px_24px_-18px_rgb(43_29_23/0.45)] backdrop-blur-xl" : ""}`}
      >
        <AnimatePresence initial={false}>
          {pegada && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3, ease: SALIDA }}
              className="overflow-hidden"
            >
              <div className="flex items-center gap-2.5 pb-2.5">
                <LogoTienda tienda={tienda} className="size-8 rounded-full text-[14px]" />
                <p className="tienda-titulo min-w-0 flex-1 truncate text-[17px]">{tienda.nombre}</p>
                {restante !== null && <RelojMesa restante={restante} compacto />}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {secciones.length > 1 && (
          <nav aria-label="Categorías">
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-6 sm:px-6 [&::-webkit-scrollbar]:hidden">
              {secciones.map((s) => (
                <a
                  key={s.id}
                  href={`#c-${s.id}`}
                  ref={(el) => {
                    if (el && activa === s.id && pegada) el.scrollIntoView({ inline: "center", block: "nearest" });
                  }}
                  className="relative shrink-0 rounded-full px-4 py-2 text-[14px] font-semibold"
                >
                  {activa === s.id ? (
                    <motion.span
                      layoutId="carta-categoria"
                      className="boton-marca absolute inset-0 rounded-full"
                      transition={{ type: "spring", bounce: 0.18, duration: 0.4 }}
                    />
                  ) : (
                    <span className="absolute inset-0 rounded-full bg-white shadow-[0_4px_12px_-8px_rgb(43_29_23/0.4)] ring-1 ring-black/[0.04]" />
                  )}
                  <span className={`relative ${activa === s.id ? "text-white" : "text-[var(--suave)]"}`}>
                    {s.nombre}
                  </span>
                </a>
              ))}
            </div>
          </nav>
        )}
      </div>
    </>
  );
}

// ───────────────────────────── Seguimiento ─────────────────────────────

const ETAPAS = [
  { titulo: "Enviado", Icono: Send },
  { titulo: "Preparando", Icono: ChefHat },
  { titulo: "Listo", Icono: ConciergeBell },
  { titulo: "Pagado", Icono: Wallet },
];

function etapaDe(estado: PedidoMesa["estado"]) {
  switch (estado) {
    case "PENDIENTE":
      return 0;
    case "EN_PREPARACION":
      return 1;
    case "LISTO":
      return 2;
    case "COBRADO":
      return 3;
    default:
      return -1;
  }
}

const MENSAJES: Record<PedidoMesa["estado"], string> = {
  PENDIENTE: "Lo recibimos. En un momento lo confirmamos.",
  EN_PREPARACION: "Ya lo estamos preparando.",
  LISTO: "¡Está listo! Te lo llevamos a la mesa.",
  COBRADO: "Pagado. ¡Gracias por tu visita!",
  DESCARTADO: "No pudimos atender este pedido. Consulta en el mostrador.",
  VENCIDO: "No alcanzamos a confirmar tu pedido a tiempo. Consulta en el mostrador.",
};

function SeguimientoPedido({ pedido }: { pedido: PedidoMesa }) {
  const etapa = etapaDe(pedido.estado);
  const fallido = etapa < 0;
  const avance = fallido ? 0 : etapa / (ETAPAS.length - 1);

  return (
    <motion.section
      layout
      initial={{ opacity: 0, scale: 0.96, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ type: "spring", bounce: 0.25, duration: 0.55 }}
      className="sombra-tienda relative mt-5 overflow-hidden rounded-[var(--r-lg)] bg-white p-5 sm:p-6"
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="tienda-titulo text-[21px]">Tu pedido</h2>
          <p className={`mt-0.5 text-[14.5px] ${fallido ? "text-[#9c3a19]" : "text-[var(--suave)]"}`}>
            {MENSAJES[pedido.estado]}
          </p>
        </div>
        <span className="cifra shrink-0 rounded-full bg-[var(--marca-suave)] px-3 py-1 text-[16px] font-bold text-[var(--marca-oscura)]">
          {formatoSoles(pedido.total)}
        </span>
      </div>

      {!fallido && (
        <div className="relative mt-6">
          <span className="absolute top-5 right-[12.5%] left-[12.5%] h-1 -translate-y-1/2 rounded-full bg-black/[0.06]">
            <motion.span
              className="boton-marca block h-full rounded-full"
              initial={false}
              animate={{ width: `${avance * 100}%` }}
              transition={{ duration: 0.8, ease: SALIDA }}
            />
          </span>
          <ol className="relative grid grid-cols-4">
            {ETAPAS.map(({ titulo, Icono }, i) => {
              const hecho = i < etapa;
              const actual = i === etapa;
              return (
                <li key={titulo} className="flex flex-col items-center text-center">
                  <span
                    className={`relative grid size-10 place-items-center rounded-full transition-colors duration-500 ${hecho || actual ? "boton-marca" : "bg-[var(--fondo-2)] text-[var(--suave)]"}`}
                  >
                    {actual && (
                      <span className="absolute -inset-1 animate-ping rounded-full bg-[var(--marca)] opacity-20 motion-reduce:hidden" />
                    )}
                    {hecho ? <Check className="size-[18px]" /> : <Icono className="size-[18px]" />}
                  </span>
                  <span
                    className={`mt-2 text-[12px] leading-tight font-semibold ${actual ? "text-[var(--tinta)]" : "text-[var(--suave)]"}`}
                  >
                    {titulo}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      <ul className="mt-5 flex flex-wrap gap-1.5 border-t border-dashed border-black/10 pt-4">
        {pedido.lineas.map((l) => (
          <li
            key={l.productoId}
            className="rounded-full bg-[var(--fondo)] px-3 py-1 text-[13px] text-[var(--suave)]"
          >
            <span className="cifra font-semibold text-[var(--tinta)]">{l.cantidad}×</span> {l.nombre}
          </li>
        ))}
      </ul>
    </motion.section>
  );
}

// ───────────────────────────── Productos ─────────────────────────────

interface PropsProducto {
  slug: string;
  producto: ProductoCarta;
  puedePedir: boolean;
  disponible: number;
  cantidad: number;
  alAbrir: () => void;
  alAgregar: (e: MouseEvent<HTMLElement>) => void;
  alCambiar: (delta: number) => void;
}

/** Agregar o, si ya está en el pedido, cambiar la cantidad. */
function Agregar({ producto, puedePedir, disponible, cantidad, alAgregar, alCambiar }: PropsProducto) {
  if (!puedePedir || disponible <= 0) return null;
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      {cantidad > 0 ? (
        <motion.div
          key="cantidad"
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.6, opacity: 0 }}
        >
          <Cantidad cantidad={cantidad} maximo={disponible} alCambiar={alCambiar} compacto />
        </motion.div>
      ) : (
        <motion.button
          key="agregar"
          type="button"
          onClick={alAgregar}
          aria-label={`Agregar ${producto.nombre}`}
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.6, opacity: 0 }}
          whileTap={{ scale: 0.86 }}
          className="boton-marca grid size-9 place-items-center rounded-full"
        >
          <Plus className="size-[18px]" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}

function TarjetaProducto(props: PropsProducto) {
  const { slug, producto, puedePedir, disponible, cantidad, alAbrir } = props;
  const agotado = puedePedir && disponible <= 0;

  return (
    <li
      className={`sombra-tienda flex flex-col rounded-[var(--r-lg)] bg-white p-1.5 transition-shadow duration-300 ${cantidad > 0 ? "ring-2 ring-[var(--marca-media)]" : ""}`}
    >
      <button
        type="button"
        onClick={alAbrir}
        aria-label={`Ver ${producto.nombre}`}
        className="group relative block aspect-square overflow-hidden rounded-[calc(var(--r-lg)-6px)]"
      >
        <FotoCarta
          slug={slug}
          producto={producto}
          className={`size-full transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.06] ${agotado ? "opacity-55 grayscale" : ""}`}
        />
        {producto.tieneModelo && (
          <span className="absolute top-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-bold shadow-sm backdrop-blur">
            3D
          </span>
        )}
        {agotado && (
          <span className="absolute inset-x-2 bottom-2 rounded-full bg-white/90 py-1 text-center text-[12px] font-semibold text-[var(--suave)] backdrop-blur">
            Agotado por hoy
          </span>
        )}
      </button>
      <div className="flex flex-1 flex-col px-2 pt-2.5 pb-1.5">
        <button type="button" onClick={alAbrir} className="text-left">
          <h3 className="line-clamp-2 text-[15px] leading-snug font-semibold">{producto.nombre}</h3>
          {producto.descripcion && (
            <p className="mt-0.5 line-clamp-1 hidden text-[13px] text-[var(--suave)] sm:block">
              {producto.descripcion}
            </p>
          )}
        </button>
        <div className="mt-auto flex min-h-10 items-center justify-between gap-2 pt-2">
          <span className="cifra text-[15.5px] font-bold">{formatoSoles(producto.precio)}</span>
          <Agregar {...props} />
        </div>
      </div>
    </li>
  );
}

function Recomendados({
  productos,
  children,
}: {
  productos: ProductoCarta[];
  children: (p: ProductoCarta) => React.ReactNode;
}) {
  return (
    <section className="pt-8">
      <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[var(--suave)]">
        <Sparkles className="size-4 text-[var(--marca)]" /> Recomendados de la casa
      </h2>
      <ul className="-mx-4 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pt-1 pb-4 [scrollbar-width:none] sm:-mx-6 sm:px-6 [&::-webkit-scrollbar]:hidden">
        {productos.map((p) => children(p))}
      </ul>
    </section>
  );
}

function TarjetaRecomendada(props: PropsProducto) {
  const { slug, producto, alAbrir } = props;
  return (
    <li className="sombra-tienda w-[250px] shrink-0 snap-start rounded-[var(--r-lg)] bg-white p-1.5 sm:w-[290px]">
      <button
        type="button"
        onClick={alAbrir}
        aria-label={`Ver ${producto.nombre}`}
        className="group relative block aspect-[4/3] w-full overflow-hidden rounded-[calc(var(--r-lg)-6px)]"
      >
        <FotoCarta
          slug={slug}
          producto={producto}
          className="size-full transition-transform duration-700 group-hover:scale-[1.05]"
        />
        <span className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/45 to-transparent" />
        <span className="tienda-titulo absolute right-3 bottom-2.5 left-3 line-clamp-2 text-left text-[19px] leading-tight text-white">
          {producto.nombre}
        </span>
      </button>
      <div className="flex min-h-12 items-center justify-between gap-2 px-2.5 pt-1.5 pb-1">
        <span className="cifra text-[16px] font-bold">{formatoSoles(producto.precio)}</span>
        <Agregar {...props} />
      </div>
    </li>
  );
}

function VueloABolsa({
  slug,
  vuelo,
  destino,
  alTerminar,
}: {
  slug: string;
  vuelo: Vuelo;
  destino: React.RefObject<HTMLSpanElement | null>;
  alTerminar: () => void;
}) {
  // La bolsa aparece con el primer producto: si aún no está, se apunta abajo a la izquierda.
  const caja = destino.current?.getBoundingClientRect();
  const hasta = caja
    ? { x: caja.left + caja.width / 2, y: caja.top + caja.height / 2 }
    : { x: Math.max(48, window.innerWidth / 2 - 170), y: window.innerHeight - 44 };

  return (
    <motion.div
      className="pointer-events-none fixed top-0 left-0 z-50 size-12 overflow-hidden rounded-full shadow-lg ring-2 ring-white"
      initial={{ x: vuelo.desde.x - 24, y: vuelo.desde.y - 24, scale: 1, opacity: 1 }}
      animate={{
        x: [vuelo.desde.x - 24, (vuelo.desde.x + hasta.x) / 2 - 24, hasta.x - 24],
        y: [vuelo.desde.y - 24, Math.min(vuelo.desde.y, hasta.y) - 80, hasta.y - 24],
        scale: [1, 0.9, 0.35],
        opacity: [1, 1, 0.4],
      }}
      transition={{ duration: 0.7, ease: [0.32, 0.72, 0, 1] }}
      onAnimationComplete={alTerminar}
    >
      <FotoCarta slug={slug} producto={vuelo.producto} className="size-full" />
    </motion.div>
  );
}

// ───────────────────────────── Hoja del pedido ─────────────────────────────

const NOTAS_RAPIDAS = ["Con velas", "Para llevar", "Cortado en porciones", "Sin azúcar"];

function HojaPedido({
  abierta,
  slug,
  mesa,
  lineas,
  total,
  bloqueado,
  alCambiar,
  alCerrar,
  alEnviar,
}: {
  abierta: boolean;
  slug: string;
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
  const unidades = lineas.reduce((suma, l) => suma + l.cantidad, 0);

  function alternarNota(texto: string) {
    setNota((actual) => {
      const partes = actual
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
      const siguiente = partes.includes(texto) ? partes.filter((p) => p !== texto) : [...partes, texto];
      return siguiente.join(", ").slice(0, 140);
    });
  }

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
      <div className="flex items-center justify-between px-5 pt-7 pb-3 sm:px-7">
        <div>
          <h2 className="tienda-titulo text-[28px] leading-none">Tu pedido</h2>
          <p className="mt-1.5 text-[14px] text-[var(--suave)]">
            Para {mesa} · {unidades} {unidades === 1 ? "producto" : "productos"}
          </p>
        </div>
        <button
          type="button"
          onClick={alCerrar}
          aria-label="Cerrar"
          className="sombra-tienda grid size-10 place-items-center rounded-full bg-white"
        >
          <X className="size-5" />
        </button>
      </div>
      <ul className="space-y-2 overflow-y-auto px-5 py-2 sm:px-7">
        <AnimatePresence initial={false}>
          {lineas.map(({ producto, cantidad }) => (
            <motion.li
              key={producto.id}
              layout
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: SALIDA }}
            >
              <div className="sombra-tienda flex items-center gap-3 rounded-[var(--r-md)] bg-white p-2 pr-2.5">
                <FotoCarta slug={slug} producto={producto} className="size-14 shrink-0 rounded-[12px]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{producto.nombre}</p>
                  <p className="cifra text-[14px] text-[var(--suave)]">{formatoSoles(producto.precio * cantidad)}</p>
                </div>
                <Cantidad
                  cantidad={cantidad}
                  maximo={Infinity}
                  alCambiar={(delta) => alCambiar(producto.id, delta)}
                  compacto
                />
              </div>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <div className="mt-2 px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-7">
        <p className="text-[14px] font-semibold">¿Algo que debamos saber?</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {NOTAS_RAPIDAS.map((texto) => {
            const activa = nota.split(",").map((p) => p.trim()).includes(texto);
            return (
              <button
                key={texto}
                type="button"
                aria-pressed={activa}
                onClick={() => alternarNota(texto)}
                className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition ${activa ? "bg-[var(--marca-suave)] text-[var(--marca-oscura)] ring-1 ring-[var(--marca-media)]" : "bg-white text-[var(--suave)] ring-1 ring-black/10"}`}
              >
                {activa && <Check className="mr-1 inline size-3.5" />}
                {texto}
              </button>
            );
          })}
        </div>
        <input
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          maxLength={140}
          placeholder="O escribe una nota para la cocina"
          aria-label="Nota para la cocina"
          className="mt-2.5 h-12 w-full rounded-2xl bg-white px-4 text-[16px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-[var(--marca)]"
        />
        {error && (
          <p className="mt-3 rounded-2xl bg-[#fde8df] px-4 py-2.5 text-[14px] text-[#9c3a19]">{error}</p>
        )}
        {bloqueado && (
          <p className="mt-3 rounded-2xl bg-[var(--marca-suave)] px-4 py-2.5 text-[14px]">
            Ya enviaste un pedido. Podrás enviar otro cuando lo confirmemos.
          </p>
        )}
        <div className="mt-4 flex items-baseline justify-between border-t border-dashed border-black/10 pt-4">
          <span className="text-[15px] text-[var(--suave)]">Total</span>
          <span className="cifra text-[24px] font-bold">{formatoSoles(total)}</span>
        </div>
        <button
          type="button"
          onClick={enviar}
          disabled={enviando || bloqueado || lineas.length === 0}
          className="boton-marca mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-[20px] text-[16px] font-semibold transition active:scale-[0.99] disabled:opacity-55"
        >
          <Send className="size-[18px]" /> {enviando ? "Enviando…" : "Enviar pedido"}
        </button>
        <p className="mt-2.5 text-center text-[13px] text-[var(--suave)]">Pagas en caja al final, como siempre.</p>
      </div>
    </Hoja>
  );
}

/** Confirmación al enviar: un momento de alegría y vuelve sola a la carta. */
function PedidoEnviado({ visible, alCerrar }: { visible: boolean; alCerrar: () => void }) {
  // La carta se vuelve a pintar cada segundo (reloj): el cierre no debe reiniciarse.
  const cerrar = useRef(alCerrar);
  cerrar.current = alCerrar;
  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => cerrar.current(), 2600);
    return () => clearTimeout(t);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center bg-[#1a0f0a]/30 p-6 backdrop-blur-[3px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={alCerrar}
        >
          <motion.div
            role="status"
            initial={{ scale: 0.85, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.92, opacity: 0 }}
            transition={{ type: "spring", bounce: 0.35, duration: 0.6 }}
            className="sombra-tienda-alta relative w-full max-w-[340px] overflow-hidden rounded-[30px] bg-white px-6 pt-10 pb-8 text-center text-[var(--tinta)]"
          >
            <Chispas />
            <span className="boton-marca relative mx-auto grid size-20 place-items-center rounded-full">
              <svg viewBox="0 0 24 24" className="size-10" aria-hidden>
                <motion.path
                  d="M5 12.5l4.5 4.5L19 7.5"
                  fill="none"
                  stroke="white"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.5, delay: 0.2, ease: "easeOut" }}
                />
              </svg>
            </span>
            <h2 className="tienda-titulo relative mt-5 text-[26px]">¡Pedido enviado!</h2>
            <p className="relative mt-2 text-[15px] text-[var(--suave)]">
              Aquí verás cuando lo estemos preparando.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
