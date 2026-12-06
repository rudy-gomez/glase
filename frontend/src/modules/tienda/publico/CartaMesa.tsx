"use client";

import {
  Check,
  ChefHat,
  ChevronLeft,
  ConciergeBell,
  Plus,
  ScanLine,
  Search,
  Send,
  ShoppingBag,
  Wallet,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type MouseEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { formatoSoles } from "@/shared/formato";
import { sonarAgregar, sonarExito } from "@/shared/sonidos";
import { type Carta, type PaseMesa, type PedidoMesa, type ProductoCarta, tiendaPublicaApi } from "../api";
import { Cantidad, DetalleProducto, estiloMarca, FotoCarta, Hoja, LogoTienda } from "./comunes";
import { useCuentaRegresiva } from "./useTiendaPublica";

type Pedido = Record<string, number>;
interface Vuelo {
  id: number;
  producto: ProductoCarta;
  desde: { x: number; y: number };
}

const SALIDA = [0.23, 1, 0.32, 1] as const;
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

  const ultimo = pase?.pedido ?? null;
  const pendiente = ultimo?.estado === "PENDIENTE";

  return (
    <div style={estiloMarca(tienda.colorMarca)} className="min-h-dvh bg-[#fffcf7] pb-36 text-[#2b1d17]">
      {/* Cabecera */}
      <header className="sticky top-0 z-30 bg-[#fffcf7]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1040px] items-center gap-3 px-4 sm:px-6">
          <a
            href={`/${tienda.slug}/`}
            aria-label={`Ir a ${tienda.nombre}`}
            className="-ml-1 grid size-10 shrink-0 place-items-center rounded-full transition hover:bg-black/5"
          >
            <ChevronLeft className="size-5" />
          </a>
          <LogoTienda tienda={tienda} className="size-9 rounded-[12px] text-[15px]" />
          <p className="min-w-0 flex-1 truncate font-display text-[18px] font-semibold tracking-[-0.02em]">
            {tienda.nombre}
          </p>
          {pase && puedePedir && <RelojMesa mesa={pase.mesa.nombre} restante={restante} />}
        </div>

        {/* Categorías: siguen al desplazarse */}
        {secciones.length > 1 && (
          <nav aria-label="Categorías" className="border-b border-black/5">
            <div className="mx-auto flex max-w-[1040px] gap-1.5 overflow-x-auto px-4 pb-2.5 [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden">
              {secciones.map((s) => (
                <a
                  key={s.id}
                  href={`#c-${s.id}`}
                  ref={(el) => {
                    if (el && activa === s.id) el.scrollIntoView({ inline: "center", block: "nearest" });
                  }}
                  className="relative shrink-0 rounded-full px-4 py-2 text-[14px] font-semibold"
                >
                  {activa === s.id && (
                    <motion.span
                      layoutId="carta-categoria"
                      className="absolute inset-0 rounded-full bg-[#2b1d17]"
                      transition={{ type: "spring", bounce: 0.18, duration: 0.4 }}
                    />
                  )}
                  <span className={`relative ${activa === s.id ? "text-white" : "text-[#6f5f56]"}`}>
                    {s.nombre}
                  </span>
                </a>
              ))}
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-[1040px] px-4 sm:px-6">
        <Bienvenida tienda={tienda} pase={pase} puedePedir={puedePedir} mesaInactiva={mesaInactiva} />

        <AnimatePresence>{ultimo && <SeguimientoPedido key={ultimo.id} pedido={ultimo} />}</AnimatePresence>

        <label className="relative mt-6 block">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-[#6f5f56]" />
          <input
            type="search"
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
            placeholder="Buscar en la carta"
            className="h-12 w-full rounded-full bg-white pr-4 pl-11 text-[16px] ring-1 ring-black/10 outline-none placeholder:text-[#9a8a80] focus:ring-2 focus:ring-[var(--marca)]"
          />
        </label>

        {secciones.length === 0 ? (
          <p className="py-20 text-center text-[#6f5f56]">
            {termino
              ? `No encontramos “${buscar.trim()}” en la carta.`
              : "Pronto verás aquí nuestros productos."}
          </p>
        ) : (
          secciones.map((seccion) => (
            <section
              key={seccion.id}
              id={`c-${seccion.id}`}
              data-seccion={seccion.id}
              className="scroll-mt-32 pt-9"
            >
              <h2 className="font-display text-[26px] font-semibold tracking-[-0.025em] sm:text-[30px]">
                {seccion.nombre}
              </h2>
              <ul className="mt-4 grid gap-3 md:grid-cols-2">
                {seccion.productos.map((producto) => (
                  <FilaProducto
                    key={producto.id}
                    slug={tienda.slug}
                    producto={producto}
                    puedePedir={puedePedir}
                    disponible={pase?.disponibles[producto.id] ?? 0}
                    cantidad={pedido[producto.id] ?? 0}
                    alAbrir={() => setDetalle(producto)}
                    alAgregar={(e) => agregarConVuelo(e, producto)}
                    alCambiar={(delta) => cambiar(producto.id, delta)}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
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
            className="fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            <button
              type="button"
              onClick={() => setVerPedido(true)}
              className="mx-auto flex h-16 w-full max-w-md items-center gap-3 rounded-[22px] bg-[#2b1d17] pr-5 pl-2.5 text-white shadow-[0_24px_50px_-18px_rgb(26_15_10/0.7)] active:scale-[0.98]"
            >
              <span
                ref={bolsa}
                className="relative grid size-11 place-items-center rounded-2xl bg-[var(--marca)]"
              >
                <ShoppingBag className="size-5" />
                <motion.span
                  key={unidades}
                  initial={{ scale: 0.4 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", bounce: 0.6, duration: 0.4 }}
                  className="cifra absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-white text-[11px] font-bold text-[#2b1d17]"
                >
                  {unidades}
                </motion.span>
              </span>
              <span className="flex-1 text-left text-[16px] font-semibold">Ver mi pedido</span>
              <span className="cifra text-[16px] font-bold">{formatoSoles(total)}</span>
            </button>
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
          const enviado = await tiendaPublicaApi.pedir({
            lineas: lineas.map((l) => ({ productoId: l.producto.id, cantidad: l.cantidad })),
            nota: nota || undefined,
          });
          sonarExito();
          setPedido({});
          setVerPedido(false);
          setPase((actual) => (actual ? { ...actual, pedido: enviado } : actual));
          window.scrollTo({ top: 0, behavior: reducir ? "auto" : "smooth" });
          void refrescarPase();
        }}
      />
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
      { rootMargin: "-130px 0px -55% 0px" },
    );
    document.querySelectorAll("[data-seccion]").forEach((el) => observador.observe(el));
    return () => observador.disconnect();
  }, [clave]);
  return activa ?? ids[0] ?? null;
}

// ───────────────────────────── Mesa ─────────────────────────────

/** Anillo que se vacía con los minutos que quedan para pedir. */
function RelojMesa({ mesa, restante }: { mesa: string; restante: number }) {
  const fraccion = restante / (MINUTOS_PASE * 60);
  const urgente = restante < 120;
  const minutos = Math.floor(restante / 60);
  const segundos = String(restante % 60).padStart(2, "0");
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-2 rounded-full py-1 pr-3 pl-1 text-[13px] font-semibold ${urgente ? "bg-[#fde8df] text-[#9c3a19]" : "bg-[var(--marca-suave)]"}`}
      title="Tiempo para enviar tu pedido"
    >
      <svg viewBox="0 0 36 36" className="size-7 -rotate-90" aria-hidden>
        <circle
          cx="18"
          cy="18"
          r="15"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.15"
          strokeWidth="4"
        />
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
      <span className="hidden sm:inline">{mesa} ·</span>
      <span className="cifra">
        {minutos}:{segundos}
      </span>
    </span>
  );
}

function Bienvenida({
  tienda,
  pase,
  puedePedir,
  mesaInactiva,
}: {
  tienda: Carta["tienda"];
  pase: PaseMesa | null;
  puedePedir: boolean;
  mesaInactiva: boolean;
}) {
  const [titulo, texto] = pase
    ? puedePedir
      ? [
          `${pase.mesa.nombre}`,
          `Estás en ${pase.mesa.sucursal}. Elige tus productos y envía tu pedido desde aquí.`,
        ]
      : [
          `${pase.mesa.nombre}`,
          "En este momento no estamos recibiendo pedidos en mesa. Consulta en el mostrador.",
        ]
    : mesaInactiva
      ? ["Esta mesa no toma pedidos", "Puedes ver la carta y pedir en el mostrador."]
      : ["Nuestra carta", "Para pedir desde tu mesa, escanea el código QR que está sobre ella."];

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: SALIDA }}
      className="relative mt-4 overflow-hidden rounded-[30px] bg-[var(--marca)] px-6 py-7 text-white sm:px-8 sm:py-9"
    >
      <svg viewBox="0 0 200 200" className="absolute -top-16 -right-10 size-56 text-white/10" aria-hidden>
        <path
          d="M40 100 C 40 40, 160 40, 160 100 S 40 160, 40 100 M70 100 C 70 70, 130 70, 130 100 S 70 130, 70 100"
          fill="none"
          stroke="currentColor"
          strokeWidth="10"
          strokeLinecap="round"
        />
      </svg>
      <p className="flex items-center gap-2 text-[14px] text-white/80">
        {pase ? <ConciergeBell className="size-4" /> : <ScanLine className="size-4" />}
        {pase ? tienda.nombre : "Solo para mirar"}
      </p>
      <h1 className="mt-2 font-display text-[clamp(32px,6vw,48px)] leading-[1] font-semibold tracking-[-0.035em]">
        {titulo}
      </h1>
      <p className="mt-3 max-w-[46ch] text-[15.5px] leading-relaxed text-white/85">{texto}</p>
    </motion.section>
  );
}

// ───────────────────────────── Seguimiento ─────────────────────────────

const ETAPAS = [
  { titulo: "Enviado", Icono: Send },
  { titulo: "En preparación", Icono: ChefHat },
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

  return (
    <motion.section
      layout
      initial={{ opacity: 0, scale: 0.96, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ type: "spring", bounce: 0.25, duration: 0.55 }}
      className="mt-4 rounded-[28px] bg-white p-5 shadow-[0_18px_44px_-30px_rgb(43_29_23/0.6)] ring-1 ring-black/5 sm:p-6"
      aria-live="polite"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-semibold">Tu pedido</h2>
          <p className={`mt-0.5 text-[14.5px] ${fallido ? "text-[#9c3a19]" : "text-[#6f5f56]"}`}>
            {MENSAJES[pedido.estado]}
          </p>
        </div>
        <span className="cifra shrink-0 text-[18px] font-bold">{formatoSoles(pedido.total)}</span>
      </div>

      {!fallido && (
        <ol className="mt-5 grid grid-cols-4 gap-1">
          {ETAPAS.map(({ titulo, Icono }, i) => {
            const hecho = i < etapa;
            const actual = i === etapa;
            return (
              <li key={titulo} className="relative flex flex-col items-center text-center">
                {i > 0 && (
                  <span className="absolute top-5 right-1/2 h-[3px] w-full -translate-y-1/2 rounded-full bg-black/5">
                    <motion.span
                      className="block h-full rounded-full bg-[var(--marca)]"
                      initial={false}
                      animate={{ width: i <= etapa ? "100%" : "0%" }}
                      transition={{ duration: 0.6, ease: SALIDA }}
                    />
                  </span>
                )}
                <span
                  className={`relative grid size-10 place-items-center rounded-full transition-colors duration-500 ${hecho || actual ? "bg-[var(--marca)] text-white" : "bg-[#f3ede6] text-[#a89a90]"}`}
                >
                  {actual && (
                    <span className="absolute inset-0 animate-ping rounded-full bg-[var(--marca)] opacity-25 motion-reduce:hidden" />
                  )}
                  {hecho ? <Check className="size-[18px]" /> : <Icono className="size-[18px]" />}
                </span>
                <span
                  className={`mt-2 text-[12px] leading-tight font-semibold ${actual ? "" : "text-[#8a7a70]"}`}
                >
                  {titulo}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      <p className="mt-4 border-t border-black/5 pt-3 text-[13.5px] text-[#6f5f56]">
        {pedido.lineas.map((l) => `${l.cantidad} × ${l.nombre}`).join(", ")}
      </p>
    </motion.section>
  );
}

// ───────────────────────────── Productos ─────────────────────────────

function FilaProducto({
  slug,
  producto,
  puedePedir,
  disponible,
  cantidad,
  alAbrir,
  alAgregar,
  alCambiar,
}: {
  slug: string;
  producto: ProductoCarta;
  puedePedir: boolean;
  disponible: number;
  cantidad: number;
  alAbrir: () => void;
  alAgregar: (e: MouseEvent<HTMLElement>) => void;
  alCambiar: (delta: number) => void;
}) {
  const agotado = puedePedir && disponible <= 0;

  return (
    <li
      className={`flex gap-4 rounded-[26px] bg-white p-3 ring-1 transition-[box-shadow] ${cantidad > 0 ? "ring-2 ring-[var(--marca)]" : "ring-black/5"}`}
    >
      <button type="button" onClick={alAbrir} className="min-w-0 flex-1 py-1 pl-1 text-left">
        <h3 className="text-[16.5px] leading-snug font-semibold">{producto.nombre}</h3>
        {producto.descripcion && (
          <p className="mt-1 line-clamp-2 text-[14px] leading-[1.45] text-[#6f5f56]">
            {producto.descripcion}
          </p>
        )}
        <p className="cifra mt-2 text-[16px] font-bold">{formatoSoles(producto.precio)}</p>
        {agotado && (
          <span className="mt-1.5 inline-block rounded-full bg-[#f3ede6] px-2 py-0.5 text-[12px] font-semibold text-[#8a7a70]">
            Agotado por hoy
          </span>
        )}
      </button>

      <div className="relative shrink-0">
        <button type="button" onClick={alAbrir} aria-label={`Ver ${producto.nombre}`} className="block">
          <FotoCarta
            slug={slug}
            producto={producto}
            className={`size-[112px] rounded-[20px] sm:size-[124px] ${agotado ? "opacity-50 grayscale" : ""}`}
          />
          {producto.tieneModelo && (
            <span className="absolute top-2 left-2 rounded-full bg-white/90 px-1.5 py-0.5 text-[10px] font-bold">
              3D
            </span>
          )}
        </button>
        {puedePedir && !agotado && (
          <div className="absolute -bottom-2 left-1/2 -translate-x-1/2">
            <AnimatePresence mode="popLayout" initial={false}>
              {cantidad > 0 ? (
                <motion.div
                  key="cantidad"
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.6, opacity: 0 }}
                  className="rounded-full bg-white shadow-md"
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
                  whileTap={{ scale: 0.88 }}
                  className="grid size-10 place-items-center rounded-full bg-[var(--marca)] text-white shadow-[0_8px_18px_-8px_var(--marca)] ring-4 ring-white"
                >
                  <Plus className="size-5" />
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        )}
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
  // La bolsa aparece con el primer producto: si aún no está, se apunta abajo al centro.
  const caja = destino.current?.getBoundingClientRect();
  const hasta = caja
    ? { x: caja.left + caja.width / 2, y: caja.top + caja.height / 2 }
    : { x: window.innerWidth / 2 - 150, y: window.innerHeight - 50 };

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
      <div className="flex items-center justify-between px-5 pt-6 pb-3 sm:px-6">
        <div>
          <h2 className="font-display text-[26px] font-semibold tracking-[-0.02em]">Tu pedido</h2>
          <p className="text-[14px] text-[#6f5f56]">Para {mesa}</p>
        </div>
        <button
          type="button"
          onClick={alCerrar}
          aria-label="Cerrar"
          className="grid size-10 place-items-center rounded-full bg-white ring-1 ring-black/10"
        >
          <X className="size-5" />
        </button>
      </div>
      <ul className="space-y-2 overflow-y-auto px-5 py-2 sm:px-6">
        {lineas.map(({ producto, cantidad }) => (
          <li
            key={producto.id}
            className="flex items-center gap-3 rounded-[20px] bg-white p-2 pr-3 ring-1 ring-black/5"
          >
            <FotoCarta slug={slug} producto={producto} className="size-14 shrink-0 rounded-[14px]" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{producto.nombre}</p>
              <p className="cifra text-[14px] text-[#6f5f56]">{formatoSoles(producto.precio * cantidad)}</p>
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
      <div className="mt-2 border-t border-black/5 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6">
        <label className="block">
          <span className="text-[14px] font-semibold">Nota para la cocina (opcional)</span>
          <input
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            maxLength={140}
            placeholder="Ej. sin azúcar, con velas"
            className="mt-1.5 h-12 w-full rounded-2xl bg-white px-4 text-[16px] ring-1 ring-black/10 outline-none focus:ring-2 focus:ring-[var(--marca)]"
          />
        </label>
        {error && (
          <p className="mt-3 rounded-2xl bg-[#fde8df] px-4 py-2.5 text-[14px] text-[#9c3a19]">{error}</p>
        )}
        {bloqueado && (
          <p className="mt-3 rounded-2xl bg-[var(--marca-suave)] px-4 py-2.5 text-[14px]">
            Ya enviaste un pedido. Podrás enviar otro cuando lo confirmemos.
          </p>
        )}
        <button
          type="button"
          onClick={enviar}
          disabled={enviando || bloqueado || lineas.length === 0}
          className="mt-4 flex h-14 w-full items-center justify-between rounded-[20px] bg-[var(--marca)] px-5 text-[16px] font-semibold text-white transition active:scale-[0.99] disabled:opacity-55"
        >
          <span className="flex items-center gap-2">
            <Send className="size-[18px]" /> {enviando ? "Enviando…" : "Enviar pedido"}
          </span>
          <span className="cifra">{formatoSoles(total)}</span>
        </button>
        <p className="mt-2.5 text-center text-[13px] text-[#6f5f56]">Pagas en caja al final, como siempre.</p>
      </div>
    </Hoja>
  );
}
