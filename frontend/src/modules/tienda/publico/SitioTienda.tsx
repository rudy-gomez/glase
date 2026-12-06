"use client";

import {
  ArrowUpRight,
  AtSign,
  Box,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  MessageCircle,
  Navigation,
  ScanLine,
  UtensilsCrossed,
} from "lucide-react";
import {
  motion,
  type MotionValue,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { formatoSoles } from "@/shared/formato";
import { Isotipo } from "@/shared/ui/Logo";
import { type Carta, type ProductoCarta, urlImagenTienda, urlModeloCarta } from "../api";
import { conFoto, DetalleProducto, estiloMarca, FotoCarta, LogoTienda, Visor3D } from "./comunes";

const TINTA = "text-[#2b1d17]";
const SUAVE = "text-[#6f5f56]";
const SALIDA = [0.23, 1, 0.32, 1] as const;

/**
 * Sitio de la pastelería: glase.app/<enlace>/. Es su página propia, con su
 * color, sus productos y sus datos. Para pedir se entra a la carta con el QR de la mesa.
 */
export function SitioTienda({ carta }: { carta: Carta }) {
  const { tienda, productos } = carta;
  const [detalle, setDetalle] = useState<ProductoCarta | null>(null);
  const urlCarta = `/${tienda.slug}/carta/`;
  const favoritos = useMemo(() => conFoto(productos).slice(0, 10), [productos]);
  const con3d = productos.find((p) => p.tieneModelo) ?? null;

  return (
    <div style={estiloMarca(tienda.colorMarca)} className={`min-h-dvh overflow-x-clip bg-[#fffcf7] ${TINTA}`}>
      <Navegacion tienda={tienda} urlCarta={urlCarta} />
      <Portada carta={carta} urlCarta={urlCarta} alAbrir={setDetalle} />
      {favoritos.length >= 3 && <Favoritos slug={tienda.slug} productos={favoritos} alAbrir={setDetalle} />}
      <LaCarta carta={carta} urlCarta={urlCarta} alAbrir={setDetalle} />
      {con3d && <Ver3D slug={tienda.slug} producto={con3d} alAbrir={() => setDetalle(con3d)} />}
      <ComoPedir />
      <Visitanos tienda={tienda} />
      <Pie tienda={tienda} />
      <BotonCartaMovil urlCarta={urlCarta} />
      <DetalleProducto slug={tienda.slug} producto={detalle} alCerrar={() => setDetalle(null)} />
    </div>
  );
}

// ───────────────────────────── Navegación ─────────────────────────────

function Navegacion({ tienda, urlCarta }: { tienda: Carta["tienda"]; urlCarta: string }) {
  const { scrollY } = useScroll();
  const [solida, setSolida] = useState(false);
  useEffect(() => scrollY.on("change", (y) => setSolida(y > 24)), [scrollY]);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-[background-color,box-shadow,backdrop-filter] duration-300 ${solida ? "bg-[#fffcf7]/85 shadow-[0_1px_0_rgb(43_29_23/0.06)] backdrop-blur-xl" : ""}`}
    >
      <nav className="mx-auto flex h-[68px] max-w-[1240px] items-center gap-6 px-5 sm:px-8">
        <a href="#inicio" className="flex min-w-0 items-center gap-2.5">
          <LogoTienda tienda={tienda} className="size-10 rounded-[14px] text-[18px]" />
          <span className="truncate font-display text-[19px] font-semibold tracking-[-0.02em]">
            {tienda.nombre}
          </span>
        </a>
        <div className="ml-auto hidden items-center gap-8 text-[15px] font-medium md:flex">
          {[
            { href: "#favoritos", texto: "Favoritos" },
            { href: "#carta", texto: "La carta" },
            { href: "#visitanos", texto: "Visítanos" },
          ].map((enlace) => (
            <a
              key={enlace.href}
              href={enlace.href}
              className={`${SUAVE} transition-colors hover:text-[#2b1d17]`}
            >
              {enlace.texto}
            </a>
          ))}
        </div>
        <a
          href={urlCarta}
          className="ml-auto inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[var(--marca)] px-4 text-sm font-semibold text-white transition active:scale-[0.97] md:ml-0"
        >
          <UtensilsCrossed className="size-4" /> Ver la carta
        </a>
      </nav>
    </header>
  );
}

// ───────────────────────────── Portada ─────────────────────────────

/** Puntero normalizado (-1 a 1) dentro de la portada, suavizado. */
function usePuntero() {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const suaveX = useSpring(x, { stiffness: 60, damping: 18 });
  const suaveY = useSpring(y, { stiffness: 60, damping: 18 });
  const mover = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    const caja = e.currentTarget.getBoundingClientRect();
    x.set(((e.clientX - caja.left) / caja.width) * 2 - 1);
    y.set(((e.clientY - caja.top) / caja.height) * 2 - 1);
  };
  return { x: suaveX, y: suaveY, mover };
}

function Portada({
  carta,
  urlCarta,
  alAbrir,
}: {
  carta: Carta;
  urlCarta: string;
  alAbrir: (p: ProductoCarta) => void;
}) {
  const { tienda, productos } = carta;
  const reducir = useReducedMotion();
  const puntero = usePuntero();
  const fotos = conFoto(productos);
  const flotantes = (fotos.length >= 3 ? fotos : productos).slice(0, 3);
  const urlMapa = tienda.direccion
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(tienda.direccion)}`
    : null;

  return (
    <section
      id="inicio"
      onPointerMove={reducir ? undefined : puntero.mover}
      className="relative mx-auto grid max-w-[1240px] items-center gap-10 px-5 pt-[104px] pb-16 sm:px-8 lg:min-h-[min(100svh,900px)] lg:grid-cols-[1.05fr_1fr] lg:gap-6 lg:pt-[92px] lg:pb-10"
    >
      {/* Texto */}
      <div className="relative z-10 max-w-[620px]">
        {tienda.horario && (
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: SALIDA }}
            className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[13px] font-medium shadow-[0_6px_20px_-12px_rgb(43_29_23/0.35)] ring-1 ring-black/5"
          >
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--marca)] opacity-50 motion-reduce:hidden" />
              <span className="relative inline-flex size-2 rounded-full bg-[var(--marca)]" />
            </span>
            {tienda.horario}
          </motion.p>
        )}

        <h1 className="mt-6 font-display text-[clamp(46px,7.4vw,98px)] leading-[0.94] font-semibold tracking-[-0.045em] text-balance">
          {tienda.nombre.split(" ").map((palabra, i) => (
            <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-top">
              <motion.span
                className="inline-block"
                initial={{ y: "105%" }}
                animate={{ y: 0 }}
                transition={{ duration: 0.8, delay: 0.08 + i * 0.07, ease: SALIDA }}
              >
                {palabra}
                {" "}
              </motion.span>
            </span>
          ))}
        </h1>
        <Glaseado />

        {tienda.descripcion && (
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.45, ease: SALIDA }}
            className={`mt-6 max-w-[46ch] text-[17px] leading-[1.6] sm:text-[19px] ${SUAVE}`}
          >
            {tienda.descripcion}
          </motion.p>
        )}

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.55, ease: SALIDA }}
          className="mt-9 flex flex-wrap items-center gap-3"
        >
          <a
            href={urlCarta}
            className="group inline-flex h-[60px] items-center gap-4 rounded-full bg-[var(--marca)] pr-2 pl-7 text-[17px] font-semibold text-white shadow-[0_20px_40px_-18px_var(--marca)] transition active:scale-[0.98]"
          >
            Ver la carta
            <span className="grid size-11 place-items-center rounded-full bg-white text-[var(--marca)] transition-transform duration-300 group-hover:rotate-45">
              <ArrowUpRight className="size-5" />
            </span>
          </a>
          {urlMapa ? (
            <a
              href={urlMapa}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-[60px] items-center gap-2 rounded-full bg-white px-7 text-[17px] font-semibold shadow-[0_10px_30px_-20px_rgb(43_29_23/0.5)] ring-1 ring-black/10 transition hover:ring-black/20"
            >
              <Navigation className="size-[18px] text-[var(--marca)]" /> Cómo llegar
            </a>
          ) : (
            tienda.whatsapp && (
              <a
                href={`https://wa.me/${tienda.whatsapp}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-[60px] items-center gap-2 rounded-full bg-white px-7 text-[17px] font-semibold ring-1 ring-black/10"
              >
                <MessageCircle className="size-[18px] text-[#1f9d55]" /> Escríbenos
              </a>
            )
          )}
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.75 }}
          className={`mt-7 flex items-center gap-3 text-[15px] ${SUAVE}`}
        >
          <span className="grid size-10 place-items-center rounded-full bg-[var(--marca-suave)] text-[var(--marca)]">
            <ScanLine className="size-[18px]" />
          </span>
          ¿Estás en el local? Escanea el QR de tu mesa y pide desde tu celular.
        </motion.p>
      </div>

      {/* Vitrina: el celular con la carta y los productos flotando */}
      <div className="relative mx-auto h-[500px] w-full max-w-[560px] sm:h-[600px] lg:h-[680px]">
        <Recorrido />
        <motion.div
          initial={{ opacity: 0, y: 60, rotate: 4 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          transition={{ duration: 1, delay: 0.2, ease: SALIDA }}
          className="absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2"
        >
          <Flotar retraso={0} reducir={reducir}>
            <Celular carta={carta} />
          </Flotar>
        </motion.div>
        {flotantes.map((producto, i) => (
          <TarjetaFlotante
            key={producto.id}
            slug={tienda.slug}
            producto={producto}
            posicion={i}
            puntero={puntero}
            reducir={reducir}
            alAbrir={() => alAbrir(producto)}
          />
        ))}
      </div>
    </section>
  );
}

/** Trazo de glasé bajo el nombre: se dibuja una vez al cargar. */
function Glaseado() {
  return (
    <svg viewBox="0 0 320 24" className="mt-3 h-5 w-[min(320px,70%)] text-[var(--marca)]" aria-hidden>
      <motion.path
        d="M3 14 C 28 2, 44 22, 70 12 S 112 2, 138 12 S 182 22, 206 11 S 252 2, 278 12 S 306 18, 317 9"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.1, delay: 0.5, ease: "easeInOut" }}
      />
    </svg>
  );
}

/** Camino punteado que termina en la ubicación de la tienda. */
function Recorrido() {
  return (
    <svg viewBox="0 0 560 680" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
      <motion.path
        d="M30 650 C 140 600, 120 470, 250 470 S 420 360, 400 230 S 470 90, 505 60"
        fill="none"
        stroke="var(--marca)"
        strokeOpacity="0.55"
        strokeWidth="3"
        strokeDasharray="1 11"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.8, delay: 0.6, ease: "easeInOut" }}
      />
      <motion.g
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", bounce: 0.5, duration: 0.7, delay: 2.1 }}
      >
        <ellipse cx="505" cy="62" rx="16" ry="5" fill="var(--marca)" opacity="0.18" />
        <path
          d="M505 58c-10-12-16-20-16-28a16 16 0 1 1 32 0c0 8-6 16-16 28z"
          fill="var(--marca)"
          fillOpacity="0.85"
        />
        <circle cx="505" cy="30" r="6" fill="#fffcf7" />
      </motion.g>
    </svg>
  );
}

function Flotar({
  retraso,
  reducir,
  children,
}: {
  retraso: number;
  reducir: boolean | null;
  children: React.ReactNode;
}) {
  if (reducir) return <>{children}</>;
  return (
    <motion.div
      animate={{ y: [0, -10, 0] }}
      transition={{ duration: 6, repeat: Infinity, ease: "easeInOut", delay: retraso }}
    >
      {children}
    </motion.div>
  );
}

const POSICIONES = [
  { clase: "top-[4%] left-[0%] w-[38%] sm:w-[36%]", giro: -8, prof: 18 },
  { clase: "top-[24%] right-[-2%] w-[34%] sm:w-[32%]", giro: 7, prof: 26 },
  { clase: "bottom-[6%] left-[4%] w-[33%] sm:w-[31%]", giro: -4, prof: 12 },
];

function TarjetaFlotante({
  slug,
  producto,
  posicion,
  puntero,
  reducir,
  alAbrir,
}: {
  slug: string;
  producto: ProductoCarta;
  posicion: number;
  puntero: { x: MotionValue<number>; y: MotionValue<number> };
  reducir: boolean | null;
  alAbrir: () => void;
}) {
  const { clase, giro, prof } = POSICIONES[posicion];
  const x = useTransform(puntero.x, [-1, 1], [-prof, prof]);
  const y = useTransform(puntero.y, [-1, 1], [-prof, prof]);

  return (
    <motion.div
      style={reducir ? undefined : { x, y }}
      className={`absolute ${posicion === 1 ? "z-20" : "z-0"} ${clase}`}
    >
      <motion.button
        type="button"
        onClick={alAbrir}
        aria-label={`Ver ${producto.nombre}`}
        initial={{ opacity: 0, scale: 0.6, rotate: 0 }}
        animate={{ opacity: 1, scale: 1, rotate: giro }}
        whileHover={{ scale: 1.04, rotate: giro / 2 }}
        transition={{ type: "spring", bounce: 0.35, duration: 0.9, delay: 0.7 + posicion * 0.15 }}
        className="block w-full"
      >
        <Flotar retraso={posicion * 1.3 + 0.8} reducir={reducir}>
          <span className="block overflow-hidden rounded-[26px] bg-white p-1.5 shadow-[0_30px_60px_-24px_rgb(43_29_23/0.45)]">
            <FotoCarta
              slug={slug}
              producto={producto}
              prioridad
              className="aspect-[4/5] w-full rounded-[21px]"
            />
          </span>
        </Flotar>
      </motion.button>
    </motion.div>
  );
}

/** Teléfono de muestra con la carta real de la tienda. */
function Celular({ carta }: { carta: Carta }) {
  const { tienda, productos, categorias } = carta;
  const portada = tienda.tienePortada ? urlImagenTienda(tienda.slug, "portada", tienda.version) : null;
  const lista = (conFoto(productos).length >= 3 ? conFoto(productos) : productos).slice(3, 6);
  const muestra = lista.length >= 2 ? lista : productos.slice(0, 3);

  return (
    <div className="w-[236px] rounded-[44px] bg-[#1a0f0a] p-[9px] shadow-[0_50px_90px_-30px_rgb(43_29_23/0.6)] sm:w-[270px] lg:w-[290px]">
      <div className="relative overflow-hidden rounded-[36px] bg-[#fffcf7]">
        <div className="absolute top-2 left-1/2 z-10 h-[22px] w-[86px] -translate-x-1/2 rounded-full bg-[#1a0f0a]" />
        <div className="relative h-[150px] bg-[var(--marca)] sm:h-[170px]">
          {portada && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={portada} alt="" className="absolute inset-0 size-full object-cover" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/5 to-transparent" />
          <div className="absolute right-3 bottom-3 left-3 flex items-center gap-2 text-white">
            <LogoTienda tienda={tienda} className="size-8 rounded-[10px] text-[14px]" />
            <span className="line-clamp-2 min-w-0 font-display text-[14px] leading-tight font-semibold">
              {tienda.nombre}
            </span>
          </div>
        </div>
        <div className="flex gap-1.5 overflow-hidden px-3 pt-3">
          {categorias.slice(0, 3).map((c, i) => (
            <span
              key={c.id}
              className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${i === 0 ? "bg-[var(--marca)] text-white" : "bg-[var(--marca-suave)] text-[#2b1d17]"}`}
            >
              {c.nombre}
            </span>
          ))}
        </div>
        <ul className="space-y-2 px-3 pt-3 pb-4">
          {muestra.map((p) => (
            <li
              key={p.id}
              className="flex items-center gap-2.5 rounded-2xl bg-white p-1.5 ring-1 ring-black/5"
            >
              <FotoCarta slug={tienda.slug} producto={p} className="size-12 shrink-0 rounded-xl" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11.5px] font-semibold">{p.nombre}</span>
                <span className="cifra block text-[11px] font-bold text-[var(--marca)]">
                  {formatoSoles(p.precio)}
                </span>
              </span>
              <span className="mr-1 grid size-6 place-items-center rounded-full bg-[var(--marca)] text-[13px] leading-none font-bold text-white">
                +
              </span>
            </li>
          ))}
        </ul>
        <div className="mx-3 mb-4 rounded-full bg-[var(--marca)] py-2 text-center text-[11px] font-semibold text-white">
          Enviar pedido
        </div>
      </div>
    </div>
  );
}

// ───────────────────────────── Favoritos ─────────────────────────────

function Favoritos({
  slug,
  productos,
  alAbrir,
}: {
  slug: string;
  productos: ProductoCarta[];
  alAbrir: (p: ProductoCarta) => void;
}) {
  const carril = useRef<HTMLDivElement>(null);
  const mover = (sentido: number) =>
    carril.current?.scrollBy({ left: sentido * carril.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <section id="favoritos" className="scroll-mt-20 py-16 sm:py-24">
      <div className="mx-auto flex max-w-[1240px] items-end justify-between gap-6 px-5 sm:px-8">
        <div>
          <h2 className="font-display text-[clamp(34px,4.6vw,56px)] leading-[1] font-semibold tracking-[-0.035em]">
            Nuestros favoritos
          </h2>
          <p className={`mt-3 max-w-[44ch] text-[17px] ${SUAVE}`}>
            Lo que más sale de la vitrina. Toca uno para verlo de cerca.
          </p>
        </div>
        <div className="hidden gap-2 sm:flex">
          {[
            { sentido: -1, Icono: ChevronLeft, texto: "Anteriores" },
            { sentido: 1, Icono: ChevronRight, texto: "Siguientes" },
          ].map(({ sentido, Icono, texto }) => (
            <button
              key={texto}
              type="button"
              aria-label={texto}
              onClick={() => mover(sentido)}
              className="grid size-12 place-items-center rounded-full bg-white ring-1 ring-black/10 transition hover:bg-[var(--marca)] hover:text-white hover:ring-[var(--marca)]"
            >
              <Icono className="size-5" />
            </button>
          ))}
        </div>
      </div>

      <div
        ref={carril}
        className="mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-5 pb-6 [scrollbar-width:none] sm:gap-6 sm:px-8 lg:px-[max(2rem,calc((100vw-1240px)/2+2rem))] [&::-webkit-scrollbar]:hidden"
      >
        {productos.map((producto, i) => (
          <button
            key={producto.id}
            type="button"
            onClick={() => alAbrir(producto)}
            className={`group relative w-[72vw] max-w-[300px] shrink-0 snap-start overflow-hidden rounded-[32px] text-left sm:w-[300px] ${i % 2 ? "sm:mt-10" : ""}`}
          >
            <FotoCarta
              slug={slug}
              producto={producto}
              className="aspect-[4/5] w-full transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.06]"
            />
            <span className="absolute inset-0 bg-gradient-to-t from-[#1a0f0a]/80 via-[#1a0f0a]/5 to-transparent" />
            {producto.tieneModelo && (
              <span className="absolute top-4 left-4 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[12px] font-semibold backdrop-blur">
                <Box className="size-3.5 text-[var(--marca)]" /> 3D
              </span>
            )}
            <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-5 text-white">
              <span className="min-w-0">
                <span className="block text-[13px] text-white/75">{producto.categoria.nombre}</span>
                <span className="mt-0.5 block font-display text-[22px] leading-tight font-semibold">
                  {producto.nombre}
                </span>
              </span>
              <span className="cifra shrink-0 rounded-full bg-white px-3 py-1.5 text-[15px] font-bold text-[#2b1d17]">
                {formatoSoles(producto.precio)}
              </span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

// ───────────────────────────── La carta ─────────────────────────────

function LaCarta({
  carta,
  urlCarta,
  alAbrir,
}: {
  carta: Carta;
  urlCarta: string;
  alAbrir: (p: ProductoCarta) => void;
}) {
  const { tienda, categorias, productos } = carta;
  const conProductos = categorias.filter((c) => productos.some((p) => p.categoria.id === c.id));
  const [activa, setActiva] = useState(conProductos[0]?.id ?? null);
  const visibles = productos.filter((p) => p.categoria.id === activa);

  return (
    <section
      id="carta"
      className="scroll-mt-16 rounded-t-[44px] bg-[var(--marca-suave)] py-16 sm:rounded-t-[64px] sm:py-24"
    >
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 className="font-display text-[clamp(34px,4.6vw,56px)] leading-[1] font-semibold tracking-[-0.035em]">
              La carta
            </h2>
            <p className={`mt-3 max-w-[48ch] text-[17px] ${SUAVE}`}>
              {productos.length} productos para hoy. Los precios son los mismos que en el mostrador.
            </p>
          </div>
          <a
            href={urlCarta}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-[#2b1d17] px-5 text-[15px] font-semibold text-white transition active:scale-[0.97]"
          >
            Abrir la carta completa <ArrowUpRight className="size-4" />
          </a>
        </div>

        <div className="-mx-5 mt-9 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
          {conProductos.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={activa === c.id}
              onClick={() => setActiva(c.id)}
              className="relative shrink-0 rounded-full px-5 py-2.5 text-[15px] font-semibold"
            >
              {activa === c.id ? (
                <motion.span
                  layoutId="sitio-categoria"
                  className="absolute inset-0 rounded-full bg-[var(--marca)]"
                  transition={{ type: "spring", bounce: 0.2, duration: 0.45 }}
                />
              ) : (
                <span className="absolute inset-0 rounded-full bg-white/70 ring-1 ring-black/5" />
              )}
              <span className={`relative ${activa === c.id ? "text-white" : ""}`}>{c.nombre}</span>
            </button>
          ))}
        </div>

        <motion.ul
          key={activa}
          initial="oculto"
          animate="visible"
          variants={{ visible: { transition: { staggerChildren: 0.04 } } }}
          className="mt-8 grid gap-3 sm:grid-cols-2 sm:gap-4"
        >
          {visibles.map((producto) => (
            <motion.li
              key={producto.id}
              variants={{ oculto: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0 } }}
              transition={{ duration: 0.4, ease: SALIDA }}
            >
              <button
                type="button"
                onClick={() => alAbrir(producto)}
                className="group flex w-full items-center gap-4 rounded-[26px] bg-white p-2.5 pr-5 text-left shadow-[0_14px_34px_-28px_rgb(43_29_23/0.6)] transition hover:shadow-[0_20px_40px_-24px_rgb(43_29_23/0.5)]"
              >
                <span className="relative shrink-0 overflow-hidden rounded-[20px]">
                  <FotoCarta
                    slug={tienda.slug}
                    producto={producto}
                    className="size-[92px] transition-transform duration-500 group-hover:scale-[1.07] sm:size-[104px]"
                  />
                  {producto.tieneModelo && (
                    <span className="absolute top-1.5 left-1.5 rounded-full bg-white/90 px-1.5 py-0.5 text-[10px] font-bold">
                      3D
                    </span>
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] leading-snug font-semibold">{producto.nombre}</span>
                  {producto.descripcion && (
                    <span className={`mt-0.5 line-clamp-2 block text-[14px] leading-[1.45] ${SUAVE}`}>
                      {producto.descripcion}
                    </span>
                  )}
                </span>
                <span className="cifra shrink-0 text-[17px] font-bold text-[var(--marca-oscura)]">
                  {formatoSoles(producto.precio)}
                </span>
              </button>
            </motion.li>
          ))}
        </motion.ul>
      </div>
    </section>
  );
}

// ───────────────────────────── 3D ─────────────────────────────

function Ver3D({ slug, producto, alAbrir }: { slug: string; producto: ProductoCarta; alAbrir: () => void }) {
  const zona = useRef<HTMLDivElement>(null);
  const [cerca, setCerca] = useState(false);

  // three.js se descarga solo cuando la sección está por aparecer.
  useEffect(() => {
    const el = zona.current;
    if (!el) return;
    const observador = new IntersectionObserver(([e]) => e.isIntersecting && setCerca(true), {
      rootMargin: "300px",
    });
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  return (
    <section className="bg-[var(--marca-suave)] pb-16 sm:pb-24">
      <div
        ref={zona}
        className="mx-auto grid max-w-[1240px] items-center gap-8 overflow-hidden rounded-[40px] bg-[var(--marca-oscura)] px-6 py-10 text-white sm:mx-8 sm:px-12 sm:py-14 lg:grid-cols-[1fr_1.1fr] xl:mx-auto"
      >
        <div>
          <h2 className="font-display text-[clamp(32px,4.2vw,52px)] leading-[1.02] font-semibold tracking-[-0.035em]">
            Míralo antes de pedirlo
          </h2>
          <p className="mt-4 max-w-[40ch] text-[17px] leading-relaxed text-white/75">
            Gira {producto.nombre.toLowerCase()} con el dedo. Desde tu celular también puedes verlo sobre tu
            mesa, en tamaño real.
          </p>
          <button
            type="button"
            onClick={alAbrir}
            className="mt-8 inline-flex h-13 items-center gap-2 rounded-full bg-white px-6 py-3.5 text-[15px] font-semibold text-[#2b1d17] transition active:scale-[0.97]"
          >
            <Box className="size-[18px] text-[var(--marca)]" /> Ver {producto.nombre}
          </button>
        </div>
        <div className="relative aspect-square w-full rounded-[32px] bg-[radial-gradient(circle_at_50%_40%,rgb(255_255_255/0.22),transparent_65%)] text-white">
          {cerca && <Visor3D url={urlModeloCarta(slug, producto.id)} />}
        </div>
      </div>
    </section>
  );
}

// ───────────────────────────── Cómo pedir ─────────────────────────────

const PASOS = [
  { titulo: "Escanea el QR", texto: "Cada mesa tiene su código. Apunta la cámara y se abre la carta." },
  { titulo: "Elige y envía", texto: "Arma tu pedido. Tienes 15 minutos para enviarlo desde tu mesa." },
  { titulo: "Paga al final", texto: "Te lo llevamos a la mesa y pagas en caja, como siempre." },
];

function ComoPedir() {
  return (
    <section className="py-16 sm:py-24">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8">
        <h2 className="max-w-[16ch] font-display text-[clamp(34px,4.6vw,56px)] leading-[1] font-semibold tracking-[-0.035em]">
          Pide desde tu mesa
        </h2>
        <ol className="mt-12 grid gap-5 md:grid-cols-3">
          {PASOS.map((paso, i) => (
            <li key={paso.titulo} className="relative rounded-[30px] bg-white p-7 ring-1 ring-black/5">
              <span className="font-display text-[64px] leading-none font-semibold text-[var(--marca-media)]">
                {i + 1}
              </span>
              <h3 className="mt-4 text-[20px] font-semibold">{paso.titulo}</h3>
              <p className={`mt-2 text-[15.5px] leading-relaxed ${SUAVE}`}>{paso.texto}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// ───────────────────────────── Visítanos ─────────────────────────────

function Visitanos({ tienda }: { tienda: Carta["tienda"] }) {
  const urlMapa = tienda.direccion
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(tienda.direccion)}`
    : null;
  const datos = [
    tienda.direccion && { Icono: MapPin, titulo: "Dirección", texto: tienda.direccion, enlace: urlMapa },
    tienda.horario && { Icono: Clock, titulo: "Horario", texto: tienda.horario, enlace: null },
    tienda.instagram && {
      Icono: AtSign,
      titulo: "Instagram",
      texto: `@${tienda.instagram}`,
      enlace: `https://instagram.com/${tienda.instagram}`,
    },
  ].filter(Boolean) as { Icono: typeof MapPin; titulo: string; texto: string; enlace: string | null }[];

  return (
    <section id="visitanos" className="scroll-mt-16 pb-20 sm:pb-28">
      <div className="mx-auto grid max-w-[1240px] items-center gap-10 px-5 sm:px-8 lg:grid-cols-2 lg:gap-16">
        <div className="relative">
          <div
            className="absolute -inset-3 rotate-[-3deg] rounded-[44px] bg-[var(--marca-media)]"
            aria-hidden
          />
          <div className="relative aspect-[5/4] overflow-hidden rounded-[40px] bg-[var(--marca)]">
            {tienda.tienePortada ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={urlImagenTienda(tienda.slug, "portada", tienda.version)}
                alt={`Local de ${tienda.nombre}`}
                loading="lazy"
                className="size-full object-cover"
              />
            ) : (
              <div className="grid size-full place-items-center">
                <LogoTienda tienda={tienda} className="size-28 rounded-[32px] text-[48px]" />
              </div>
            )}
          </div>
        </div>

        <div>
          <h2 className="font-display text-[clamp(34px,4.6vw,56px)] leading-[1] font-semibold tracking-[-0.035em]">
            Visítanos
          </h2>
          <p className={`mt-3 max-w-[40ch] text-[17px] ${SUAVE}`}>Te esperamos con la vitrina llena.</p>
          <dl className="mt-9 space-y-3">
            {datos.map(({ Icono, titulo, texto, enlace }) => {
              const contenido = (
                <>
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[var(--marca-suave)] text-[var(--marca)]">
                    <Icono className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <dt className={`text-[13px] ${SUAVE}`}>{titulo}</dt>
                    <dd className="text-[17px] font-semibold">{texto}</dd>
                  </span>
                  {enlace && <ArrowUpRight className="size-5 shrink-0 text-[#6f5f56]" />}
                </>
              );
              const clase = "flex items-center gap-4 rounded-[24px] bg-white p-3 pr-5 ring-1 ring-black/5";
              return enlace ? (
                <a
                  key={titulo}
                  href={enlace}
                  target="_blank"
                  rel="noreferrer"
                  className={`${clase} transition hover:ring-black/15`}
                >
                  {contenido}
                </a>
              ) : (
                <div key={titulo} className={clase}>
                  {contenido}
                </div>
              );
            })}
          </dl>
          {tienda.whatsapp && (
            <a
              href={`https://wa.me/${tienda.whatsapp}`}
              target="_blank"
              rel="noreferrer"
              className="mt-6 inline-flex h-14 items-center gap-2.5 rounded-full bg-[#1f9d55] px-7 text-[16px] font-semibold text-white transition active:scale-[0.98]"
            >
              <MessageCircle className="size-5" /> Escríbenos por WhatsApp
            </a>
          )}
        </div>
      </div>
    </section>
  );
}

function Pie({ tienda }: { tienda: Carta["tienda"] }) {
  return (
    <footer className="border-t border-black/5 pb-28 md:pb-0">
      <div
        className={`mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-5 py-7 text-[14px] sm:px-8 ${SUAVE}`}
      >
        <p>
          © {new Date().getFullYear()} {tienda.nombre}
        </p>
        <a href="/" className="inline-flex items-center gap-1.5 transition-colors hover:text-[#2b1d17]">
          <Isotipo className="size-5" /> Hecho con Glasé
        </a>
      </div>
    </footer>
  );
}

/** En el celular, al bajar de la portada aparece un acceso fijo a la carta. */
function BotonCartaMovil({ urlCarta }: { urlCarta: string }) {
  const { scrollY } = useScroll();
  const [visible, setVisible] = useState(false);
  useEffect(() => scrollY.on("change", (y) => setVisible(y > 520)), [scrollY]);

  return (
    <motion.a
      href={urlCarta}
      initial={false}
      animate={{ y: visible ? 0 : 110, opacity: visible ? 1 : 0 }}
      transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex h-14 items-center justify-center gap-2 rounded-full bg-[var(--marca)] text-[16px] font-semibold text-white shadow-[0_20px_40px_-14px_rgb(26_15_10/0.6)] md:hidden"
    >
      <UtensilsCrossed className="size-5" /> Ver la carta
    </motion.a>
  );
}
