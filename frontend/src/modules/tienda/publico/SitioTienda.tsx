"use client";

import {
  ArrowUpRight,
  AtSign,
  Box,
  Cake,
  Clock,
  MapPin,
  MessageCircle,
  Navigation,
  ScanLine,
  ShoppingBag,
  UtensilsCrossed,
  Wallet,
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
import { Fragment, type PointerEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { formatoSoles } from "@/shared/formato";
import { Isotipo } from "@/shared/ui/Logo";
import { type Carta, type ProductoCarta, urlImagenTienda, urlModeloCarta } from "../api";
import {
  Blonda,
  Chispas,
  conFoto,
  DetalleProducto,
  elegirDestacados,
  elegirEstrella,
  FotoCarta,
  LogoTienda,
  raizTienda,
  SALIDA,
  sitioDe,
  Visor3D,
} from "./comunes";

const ANCHO = "mx-auto max-w-[1240px] px-5 sm:px-8";

/**
 * Sitio de la pastelería: glase.app/<enlace>/. Es su página propia: su estilo,
 * su color, su producto estrella y sus favoritos. Para pedir se entra a la carta
 * con el QR de la mesa.
 */
export function SitioTienda({ carta }: { carta: Carta }) {
  const { tienda, productos } = carta;
  const sitio = sitioDe(tienda);
  const [detalle, setDetalle] = useState<ProductoCarta | null>(null);
  const urlCarta = `/${tienda.slug}/carta/`;
  const estrella = useMemo(() => elegirEstrella(carta), [carta]);
  const favoritos = useMemo(() => elegirDestacados(carta, 9), [carta]);
  const con3d = productos.find((p) => p.tieneModelo) ?? null;
  const { secciones } = sitio;
  const conDatos = Boolean(tienda.direccion || tienda.horario || tienda.instagram || tienda.whatsapp);

  const enlaces = [
    secciones.favoritos && favoritos.length >= 3 && { href: "#favoritos", texto: "Favoritos" },
    secciones.carta && { href: "#carta", texto: "La carta" },
    secciones.visitanos && conDatos && { href: "#visitanos", texto: "Visítanos" },
  ].filter(Boolean) as { href: string; texto: string }[];

  return (
    <div {...raizTienda(tienda)} className="tienda min-h-dvh overflow-x-clip">
      <Navegacion tienda={tienda} urlCarta={urlCarta} enlaces={enlaces} />
      <Portada carta={carta} estrella={estrella} urlCarta={urlCarta} alAbrir={setDetalle} />
      <Cinta categorias={carta.categorias.map((c) => c.nombre)} />
      {secciones.favoritos && favoritos.length >= 3 && (
        <Favoritos slug={tienda.slug} productos={favoritos} alAbrir={setDetalle} />
      )}
      {secciones.carta && <LaCarta carta={carta} urlCarta={urlCarta} alAbrir={setDetalle} />}
      {secciones.ver3d && con3d && (
        <Ver3D slug={tienda.slug} producto={con3d} alAbrir={() => setDetalle(con3d)} />
      )}
      {secciones.comoPedir && <ComoPedir />}
      {secciones.visitanos && conDatos && <Visitanos tienda={tienda} />}
      <Pie tienda={tienda} urlCarta={urlCarta} />
      <BotonCartaMovil urlCarta={urlCarta} />
      <DetalleProducto slug={tienda.slug} producto={detalle} alCerrar={() => setDetalle(null)} />
    </div>
  );
}

function Titulo({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <h2 className={`tienda-titulo text-[clamp(34px,4.6vw,58px)] leading-[1.02] text-balance ${className}`}>
      {children}
    </h2>
  );
}

// ───────────────────────────── Navegación ─────────────────────────────

function Navegacion({
  tienda,
  urlCarta,
  enlaces,
}: {
  tienda: Carta["tienda"];
  urlCarta: string;
  enlaces: { href: string; texto: string }[];
}) {
  const { scrollY } = useScroll();
  const [solida, setSolida] = useState(false);
  useEffect(() => scrollY.on("change", (y) => setSolida(y > 24)), [scrollY]);

  return (
    <header className="fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-5">
      <nav
        className={`mx-auto flex h-[64px] max-w-[1240px] items-center gap-6 rounded-full pr-2 pl-3 transition-[background-color,box-shadow,backdrop-filter] duration-300 sm:pl-4 ${solida ? "sombra-tienda bg-white/80 backdrop-blur-xl" : ""}`}
      >
        <a href="#inicio" className="flex min-w-0 items-center gap-2.5">
          <LogoTienda tienda={tienda} className="size-10 rounded-full text-[18px]" />
          <span className="tienda-titulo truncate text-[19px]">{tienda.nombre}</span>
        </a>
        <div className="ml-auto hidden items-center gap-1 text-[15px] font-medium md:flex">
          {enlaces.map((enlace) => (
            <a
              key={enlace.href}
              href={enlace.href}
              className="rounded-full px-4 py-2 text-[var(--suave)] transition-colors hover:bg-black/[0.04] hover:text-[var(--tinta)]"
            >
              {enlace.texto}
            </a>
          ))}
        </div>
        <a
          href={urlCarta}
          className="boton-marca ml-auto inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-5 text-sm font-semibold transition active:scale-[0.97] md:ml-0"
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

const urlMapaDe = (direccion: string | null) =>
  direccion ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion)}` : null;

function Portada({
  carta,
  estrella,
  urlCarta,
  alAbrir,
}: {
  carta: Carta;
  estrella: ProductoCarta | null;
  urlCarta: string;
  alAbrir: (p: ProductoCarta) => void;
}) {
  const { tienda, productos } = carta;
  const titular = sitioDe(tienda).titular ?? tienda.nombre;
  const reducir = useReducedMotion();
  const puntero = usePuntero();
  const urlMapa = urlMapaDe(tienda.direccion);
  const fotos = conFoto(productos).filter((p) => p.id !== estrella?.id);
  const satelites = (fotos.length >= 2 ? fotos : productos.filter((p) => p.id !== estrella?.id)).slice(0, 4);

  return (
    <section
      id="inicio"
      onPointerMove={reducir ? undefined : puntero.mover}
      className={`relative grid items-center gap-8 pt-[104px] pb-10 lg:min-h-[min(100svh,920px)] lg:grid-cols-[1fr_1.02fr] lg:gap-4 lg:pt-[96px] ${ANCHO}`}
    >
      <div className="relative z-10 max-w-[620px]">
        {tienda.horario && (
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: SALIDA }}
            className="sombra-tienda inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[13.5px] font-medium"
          >
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--marca)] opacity-50 motion-reduce:hidden" />
              <span className="relative inline-flex size-2 rounded-full bg-[var(--marca)]" />
            </span>
            {tienda.horario}
          </motion.p>
        )}

        <h1 className="tienda-titulo mt-6 text-[clamp(44px,6.6vw,92px)] leading-[0.98] text-balance">
          {/* El espacio va fuera de cada palabra: dentro de un inline-block se pierde. */}
          {titular.split(/\s+/).map((palabra, i) => (
            <Fragment key={i}>
              {i > 0 && " "}
              <span className="inline-block overflow-hidden pb-[0.1em] align-top">
                <motion.span
                  className="inline-block"
                  initial={{ y: "105%" }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.8, delay: 0.08 + i * 0.06, ease: SALIDA }}
                >
                  {palabra}
                </motion.span>
              </span>
            </Fragment>
          ))}
        </h1>
        <Glaseado />

        {tienda.descripcion && (
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.45, ease: SALIDA }}
            className="mt-6 max-w-[46ch] text-[17px] leading-[1.65] text-[var(--suave)] sm:text-[19px]"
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
            className="boton-marca group inline-flex h-[60px] items-center gap-4 rounded-full pr-2 pl-7 text-[17px] font-semibold transition active:scale-[0.98]"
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
              className="sombra-tienda inline-flex h-[60px] items-center gap-2 rounded-full bg-white px-7 text-[17px] font-semibold transition hover:-translate-y-0.5"
            >
              <Navigation className="size-[18px] text-[var(--marca)]" /> Cómo llegar
            </a>
          ) : (
            tienda.whatsapp && (
              <a
                href={`https://wa.me/${tienda.whatsapp}`}
                target="_blank"
                rel="noreferrer"
                className="sombra-tienda inline-flex h-[60px] items-center gap-2 rounded-full bg-white px-7 text-[17px] font-semibold"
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
          className="mt-8 flex max-w-[44ch] items-center gap-3 text-[15px] leading-snug text-[var(--suave)]"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-[var(--marca)] shadow-[0_6px_18px_-10px_rgb(43_29_23/0.5)]">
            <ScanLine className="size-[18px]" />
          </span>
          ¿Estás en el local? Escanea el QR de tu mesa y pide desde tu celular.
        </motion.p>
      </div>

      {estrella && (
        <Vitrina
          slug={tienda.slug}
          nombreTienda={tienda.nombre}
          estrella={estrella}
          satelites={satelites}
          puntero={puntero}
          reducir={reducir}
          alAbrir={alAbrir}
        />
      )}
    </section>
  );
}

/** Trazo de glasé bajo el titular: se dibuja una vez al cargar. */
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

function Flotar({ retraso, reducir, children }: { retraso: number; reducir: boolean | null; children: ReactNode }) {
  if (reducir) return <>{children}</>;
  return (
    <motion.div
      animate={{ y: [0, -9, 0] }}
      transition={{ duration: 6, repeat: Infinity, ease: "easeInOut", delay: retraso }}
    >
      {children}
    </motion.div>
  );
}

/** Lugares de los productos que acompañan a la estrella (porcentajes de la vitrina). */
const SATELITES = [
  { clase: "top-[7%] left-[1%] w-[25%]", prof: 22, giro: -6 },
  { clase: "top-[34%] right-[0%] w-[26%]", prof: 30, giro: 5 },
  { clase: "bottom-[34%] left-[-1%] w-[20%]", prof: 16, giro: 4 },
  { clase: "bottom-[3%] right-[9%] w-[20%]", prof: 24, giro: -5 },
];

/**
 * La vitrina de la portada: el producto estrella en un arco, sobre su base de
 * torta, con otros productos alrededor que siguen al puntero.
 */
function Vitrina({
  slug,
  nombreTienda,
  estrella,
  satelites,
  puntero,
  reducir,
  alAbrir,
}: {
  slug: string;
  nombreTienda: string;
  estrella: ProductoCarta;
  satelites: ProductoCarta[];
  puntero: { x: MotionValue<number>; y: MotionValue<number> };
  reducir: boolean | null;
  alAbrir: (p: ProductoCarta) => void;
}) {
  const x = useTransform(puntero.x, [-1, 1], [-8, 8]);
  const y = useTransform(puntero.y, [-1, 1], [-6, 6]);

  return (
    <div className="relative mx-auto aspect-[1/1.04] w-full max-w-[600px]">
      {/* Halo de color detrás del arco */}
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.2, ease: SALIDA }}
        className="absolute inset-[6%] rounded-full bg-[radial-gradient(circle_at_50%_45%,var(--marca-media),transparent_68%)]"
        aria-hidden
      />
      <Chispas />

      {/* Estrella en su arco */}
      <motion.div
        style={reducir ? undefined : { x, y }}
        className="absolute top-[5%] left-1/2 z-10 w-[56%] -translate-x-1/2"
      >
        <motion.button
          type="button"
          onClick={() => alAbrir(estrella)}
          aria-label={`Ver ${estrella.nombre}`}
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.15, ease: SALIDA }}
          className="group block w-full"
        >
          <span className="sombra-tienda-alta block aspect-[4/5] w-full overflow-hidden rounded-t-[999px] rounded-b-[var(--r-lg)] border-[9px] border-white bg-white">
            <FotoCarta
              slug={slug}
              producto={estrella}
              prioridad
              className="size-full transition-transform duration-[1.2s] ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.05]"
            />
          </span>
        </motion.button>
        {/* Base de torta */}
        <svg viewBox="0 0 300 70" className="mx-auto -mt-[6%] w-[112%] max-w-none -translate-x-[5%]" aria-hidden>
          <ellipse cx="150" cy="22" rx="146" ry="18" fill="white" />
          <ellipse cx="150" cy="20" rx="146" ry="16" fill="url(#plato)" />
          <path d="M128 36 h44 l8 26 h-60z" fill="white" />
          <ellipse cx="150" cy="63" rx="44" ry="6" fill="white" />
          <ellipse cx="150" cy="68" rx="60" ry="3" fill="rgb(43 29 23 / 0.12)" />
          <defs>
            <linearGradient id="plato" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="1" stopColor="var(--marca-suave)" />
            </linearGradient>
          </defs>
        </svg>
      </motion.div>

      {/* Etiqueta de la estrella */}
      <motion.button
        type="button"
        onClick={() => alAbrir(estrella)}
        initial={{ opacity: 0, rotate: -12, y: 20 }}
        animate={{ opacity: 1, rotate: -4, y: 0 }}
        transition={{ type: "spring", bounce: 0.4, duration: 0.9, delay: 0.9 }}
        className="sombra-tienda-alta absolute bottom-[2%] left-[22%] z-20 max-w-[50%] rounded-[var(--r-md)] bg-white px-3.5 py-2.5 text-left sm:bottom-[10%] sm:left-[6%] sm:px-4 sm:py-3"
      >
        <span className="block text-[12px] font-semibold text-[var(--marca)]">La estrella de la casa</span>
        <span className="tienda-titulo mt-0.5 line-clamp-2 block text-[15px] leading-tight sm:text-[19px]">
          {estrella.nombre}
        </span>
        <span className="cifra mt-1 block text-[15px] font-bold">{formatoSoles(estrella.precio)}</span>
      </motion.button>

      {/* Sello que gira */}
      <motion.div
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", bounce: 0.4, duration: 0.8, delay: 1.1 }}
        className="absolute top-[3%] right-[4%] z-20 size-[22%] min-w-[84px]"
      >
        <Sello texto={`${nombreTienda} · hecho cada día ·`} />
      </motion.div>

      {satelites.map((producto, i) => (
        <Satelite
          key={producto.id}
          slug={slug}
          producto={producto}
          posicion={i}
          puntero={puntero}
          reducir={reducir}
          alAbrir={() => alAbrir(producto)}
        />
      ))}
    </div>
  );
}

function Sello({ texto }: { texto: string }) {
  return (
    <div className="sombra-tienda relative grid size-full place-items-center rounded-full bg-white">
      <svg viewBox="0 0 100 100" className="sello-gira absolute inset-0 size-full" aria-hidden>
        <defs>
          <path id="circulo-sello" d="M50 50 m-37 0 a37 37 0 1 1 74 0 a37 37 0 1 1 -74 0" />
        </defs>
        {/* El texto ocupa justo la vuelta completa, sea corto o largo el nombre. */}
        <text className="fill-[var(--tinta)] text-[9.5px] font-semibold">
          <textPath href="#circulo-sello" textLength={228} lengthAdjust="spacingAndGlyphs">
            {texto}
          </textPath>
        </text>
      </svg>
      <Cake className="size-[34%] text-[var(--marca)]" strokeWidth={1.6} />
    </div>
  );
}

function Satelite({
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
  const { clase, prof, giro } = SATELITES[posicion];
  const x = useTransform(puntero.x, [-1, 1], [-prof, prof]);
  const y = useTransform(puntero.y, [-1, 1], [-prof, prof]);

  return (
    <motion.div style={reducir ? undefined : { x, y }} className={`absolute z-[15] ${clase}`}>
      <motion.button
        type="button"
        onClick={alAbrir}
        aria-label={`Ver ${producto.nombre}`}
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1, rotate: giro }}
        whileHover={{ scale: 1.06, rotate: 0 }}
        transition={{ type: "spring", bounce: 0.35, duration: 0.9, delay: 0.6 + posicion * 0.12 }}
        className="group relative block w-full"
      >
        <Flotar retraso={posicion * 1.1 + 0.6} reducir={reducir}>
          <span className="sombra-tienda-alta block aspect-square overflow-hidden rounded-full border-[5px] border-white bg-white">
            <FotoCarta slug={slug} producto={producto} prioridad className="size-full" />
          </span>
          <span className="cifra sombra-tienda absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-white px-2.5 py-1 text-[12px] font-bold whitespace-nowrap">
            {formatoSoles(producto.precio)}
          </span>
        </Flotar>
      </motion.button>
    </motion.div>
  );
}

// ───────────────────────────── Cinta ─────────────────────────────

function Cinta({ categorias }: { categorias: string[] }) {
  if (categorias.length === 0) return null;
  const vuelta = [...categorias, ...categorias, ...categorias].slice(0, Math.max(8, categorias.length));
  const fila = (oculta: boolean) => (
    <div className="flex shrink-0 items-center" aria-hidden={oculta}>
      {vuelta.map((nombre, i) => (
        <span key={i} className="flex items-center">
          <span className="tienda-titulo px-7 text-[26px] whitespace-nowrap sm:text-[32px]">{nombre}</span>
          <span
            className="block h-[6px] w-[18px] rounded-full"
            style={{ background: i % 2 ? "var(--marca)" : "#f2b84b", transform: `rotate(${i % 2 ? 35 : -35}deg)` }}
          />
        </span>
      ))}
    </div>
  );
  return (
    <div className="relative py-8 sm:py-12" aria-label={`Categorías: ${categorias.join(", ")}`}>
      <div className="sombra-tienda -mx-4 flex -rotate-[1.4deg] overflow-hidden bg-white py-4 sm:py-5">
        <div className="cinta flex w-max">
          {fila(false)}
          {fila(true)}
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
  // El primero ocupa cuatro lugares: con 5 o 9 la cuadrícula queda completa en celular y escritorio.
  const lista = productos.slice(0, productos.length >= 9 ? 9 : productos.length >= 5 ? 5 : productos.length);
  return (
    <section id="favoritos" className={`scroll-mt-24 py-14 sm:py-20 ${ANCHO}`}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Titulo>Nuestros favoritos</Titulo>
          <p className="mt-3 max-w-[44ch] text-[17px] text-[var(--suave)]">
            Lo que más sale de la vitrina. Toca uno para verlo de cerca.
          </p>
        </div>
      </div>

      <motion.ul
        initial="oculto"
        whileInView="visible"
        viewport={{ once: true, margin: "-80px" }}
        variants={{ visible: { transition: { staggerChildren: 0.06 } } }}
        className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4"
      >
        {lista.map((producto, i) => {
          const grande = i === 0;
          return (
            <motion.li
              key={producto.id}
              variants={{ oculto: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0 } }}
              transition={{ duration: 0.6, ease: SALIDA }}
              className={grande ? "col-span-2 lg:row-span-2" : ""}
            >
              <button
                type="button"
                onClick={() => alAbrir(producto)}
                className="group sombra-tienda flex size-full flex-col rounded-[var(--r-lg)] bg-white p-2 text-left transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] hover:-translate-y-1 hover:shadow-[0_2px_4px_rgb(43_29_23/0.05),0_30px_60px_-28px_rgb(43_29_23/0.4)]"
              >
                <span
                  className={`relative block overflow-hidden rounded-[calc(var(--r-lg)-8px)] ${grande ? "aspect-[4/3] lg:aspect-auto lg:flex-1" : "aspect-square"}`}
                >
                  <FotoCarta
                    slug={slug}
                    producto={producto}
                    className="absolute inset-0 size-full transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.06]"
                  />
                  {producto.tieneModelo && (
                    <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[12px] font-semibold backdrop-blur">
                      <Box className="size-3.5 text-[var(--marca)]" /> 3D
                    </span>
                  )}
                </span>
                <span className="flex items-end justify-between gap-3 px-2.5 pt-3 pb-2">
                  <span className="min-w-0">
                    <span className="block text-[12.5px] text-[var(--suave)]">{producto.categoria.nombre}</span>
                    <span
                      className={`tienda-titulo mt-0.5 block leading-tight ${grande ? "text-[24px] sm:text-[30px]" : "line-clamp-2 text-[17px] sm:text-[19px]"}`}
                    >
                      {producto.nombre}
                    </span>
                  </span>
                  <span className="cifra shrink-0 rounded-full bg-[var(--marca-suave)] px-3 py-1.5 text-[14px] font-bold text-[var(--marca-oscura)]">
                    {formatoSoles(producto.precio)}
                  </span>
                </span>
              </button>
            </motion.li>
          );
        })}
      </motion.ul>
    </section>
  );
}

// ───────────────────────────── La carta ─────────────────────────────

/** La carta como una hoja impresa: nombre, línea de puntos y precio. */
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
  const artesanal = sitioDe(tienda).estilo === "artesanal";
  const conProductos = categorias.filter((c) => productos.some((p) => p.categoria.id === c.id));
  const [activa, setActiva] = useState(conProductos[0]?.id ?? null);
  const visibles = productos.filter((p) => p.categoria.id === activa);

  return (
    <section id="carta" className="scroll-mt-20 bg-[var(--fondo-2)] py-16 sm:py-24">
      <div className={ANCHO}>
        <div className="sombra-tienda-alta relative mx-auto max-w-[1080px] rounded-[var(--r-xl)] bg-white px-5 pt-10 pb-8 sm:px-12 sm:pt-14 sm:pb-12">
          {artesanal && <Blonda color="white" className="absolute -top-[15px] left-0 rotate-180" />}
          <div className="text-center">
            <Adorno />
            <Titulo className="mt-3">La carta</Titulo>
            <p className="mx-auto mt-3 max-w-[48ch] text-[16.5px] text-[var(--suave)]">
              {productos.length} productos para hoy, con los mismos precios del mostrador.
            </p>
          </div>

          <div className="-mx-5 mt-8 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0 [&::-webkit-scrollbar]:hidden">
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
                    className="boton-marca absolute inset-0 rounded-full"
                    transition={{ type: "spring", bounce: 0.2, duration: 0.45 }}
                  />
                ) : (
                  <span className="absolute inset-0 rounded-full bg-[var(--fondo)] ring-1 ring-black/5" />
                )}
                <span className={`relative ${activa === c.id ? "text-white" : "text-[var(--suave)]"}`}>
                  {c.nombre}
                </span>
              </button>
            ))}
          </div>

          <motion.ul
            key={activa}
            initial="oculto"
            animate="visible"
            variants={{ visible: { transition: { staggerChildren: 0.035 } } }}
            className="mt-8 grid gap-x-12 md:grid-cols-2"
          >
            {visibles.map((producto) => (
              <motion.li
                key={producto.id}
                variants={{ oculto: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }}
                transition={{ duration: 0.4, ease: SALIDA }}
                className="border-b border-dashed border-black/10 last:border-0 md:[&:nth-last-child(2):nth-child(odd)]:border-0"
              >
                <button
                  type="button"
                  onClick={() => alAbrir(producto)}
                  className="group flex w-full items-center gap-4 py-4 text-left"
                >
                  <span className="relative size-16 shrink-0 overflow-hidden rounded-full ring-4 ring-[var(--marca-suave)] sm:size-[72px]">
                    <FotoCarta
                      slug={tienda.slug}
                      producto={producto}
                      className="size-full transition-transform duration-500 group-hover:scale-[1.1]"
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className="tienda-titulo text-[18px] leading-snug sm:text-[19px]">{producto.nombre}</span>
                      <span className="puntos-carta h-2 min-w-6 flex-1 self-end mb-1.5" aria-hidden />
                      <span className="cifra shrink-0 text-[16.5px] font-bold text-[var(--marca-oscura)]">
                        {formatoSoles(producto.precio)}
                      </span>
                    </span>
                    {producto.descripcion && (
                      <span className="mt-0.5 line-clamp-1 block text-[14px] text-[var(--suave)]">
                        {producto.descripcion}
                      </span>
                    )}
                  </span>
                </button>
              </motion.li>
            ))}
          </motion.ul>

          <div className="mt-8 text-center">
            <a
              href={urlCarta}
              className="inline-flex h-12 items-center gap-2 rounded-full bg-[var(--fondo)] px-6 text-[15px] font-semibold ring-1 ring-black/10 transition hover:ring-black/20"
            >
              Abrir la carta completa <ArrowUpRight className="size-4" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Adorno de carta impresa: dos ramas y un punto. */
function Adorno() {
  return (
    <svg viewBox="0 0 120 16" className="mx-auto h-4 w-28 text-[var(--marca)]" aria-hidden>
      <path
        d="M4 8 C 24 2, 36 14, 52 8 M116 8 C 96 2, 84 14, 68 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="60" cy="8" r="3.5" fill="currentColor" />
    </svg>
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
    <section className={`py-16 sm:py-24 ${ANCHO}`}>
      <div
        ref={zona}
        className="sombra-tienda-alta relative grid items-center gap-6 overflow-hidden rounded-[var(--r-xl)] bg-white p-6 sm:p-12 lg:grid-cols-[1fr_1.1fr]"
      >
        <div className="relative z-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--marca-suave)] px-3 py-1 text-[13px] font-semibold text-[var(--marca-oscura)]">
            <Box className="size-4" /> En 3D
          </span>
          <Titulo className="mt-4">Míralo antes de pedirlo</Titulo>
          <p className="mt-4 max-w-[40ch] text-[17px] leading-relaxed text-[var(--suave)]">
            Gira {producto.nombre.toLowerCase()} con el dedo. Desde tu celular también puedes verlo sobre tu
            mesa, en tamaño real.
          </p>
          <button
            type="button"
            onClick={alAbrir}
            className="boton-marca mt-8 inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-[15px] font-semibold transition active:scale-[0.97]"
          >
            <Box className="size-[18px]" /> Ver {producto.nombre}
          </button>
        </div>
        <div className="relative aspect-square w-full rounded-[var(--r-lg)] bg-[radial-gradient(circle_at_50%_42%,#ffffff_0%,var(--marca-suave)_62%,var(--marca-media)_100%)] text-[var(--marca)]">
          {cerca && <Visor3D url={urlModeloCarta(slug, producto.id)} />}
          <span className="pointer-events-none absolute bottom-[12%] left-1/2 h-5 w-1/2 -translate-x-1/2 rounded-[50%] bg-black/10 blur-md" />
        </div>
      </div>
    </section>
  );
}

// ───────────────────────────── Cómo pedir ─────────────────────────────

const PASOS = [
  { Icono: ScanLine, titulo: "Escanea el QR", texto: "Cada mesa tiene su código. Apunta la cámara y se abre la carta." },
  { Icono: ShoppingBag, titulo: "Elige y envía", texto: "Arma tu pedido y envíalo desde tu mesa. Tienes 15 minutos." },
  { Icono: Wallet, titulo: "Paga al final", texto: "Te lo llevamos a la mesa y pagas en caja, como siempre." },
];

function ComoPedir() {
  return (
    <section className={`py-16 sm:py-24 ${ANCHO}`}>
      <div className="text-center">
        <Titulo>Pide desde tu mesa</Titulo>
        <p className="mx-auto mt-3 max-w-[42ch] text-[17px] text-[var(--suave)]">
          Sin hacer cola y sin esperar la carta.
        </p>
      </div>
      <div className="relative mt-14">
        <svg
          viewBox="0 0 1000 40"
          preserveAspectRatio="none"
          className="absolute top-[38px] left-[16%] hidden h-10 w-[68%] md:block"
          aria-hidden
        >
          <motion.path
            d="M0 20 C 160 -6, 330 46, 500 20 S 840 -6, 1000 20"
            fill="none"
            stroke="var(--marca)"
            strokeOpacity="0.5"
            strokeWidth="3"
            strokeDasharray="2 12"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, margin: "-100px" }}
            transition={{ duration: 1.6, ease: "easeInOut" }}
          />
        </svg>
        <ol className="relative grid gap-10 md:grid-cols-3 md:gap-6">
          {PASOS.map(({ Icono, titulo, texto }, i) => (
            <li key={titulo} className="flex flex-col items-center text-center">
              <span className="sombra-tienda-alta relative grid size-[96px] place-items-center rounded-full bg-white text-[var(--marca)]">
                <Icono className="size-9" strokeWidth={1.6} />
                <span className="boton-marca cifra absolute -top-1 -right-1 grid size-8 place-items-center rounded-full text-[14px] font-bold">
                  {i + 1}
                </span>
              </span>
              <h3 className="tienda-titulo mt-6 text-[22px]">{titulo}</h3>
              <p className="mt-2 max-w-[30ch] text-[15.5px] leading-relaxed text-[var(--suave)]">{texto}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

// ───────────────────────────── Visítanos ─────────────────────────────

function Visitanos({ tienda }: { tienda: Carta["tienda"] }) {
  const urlMapa = urlMapaDe(tienda.direccion);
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
    <section id="visitanos" className="scroll-mt-20 bg-[var(--fondo-2)] py-16 sm:py-24">
      <div className={`grid items-center gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-14 ${ANCHO}`}>
        <div className="relative">
          <div className="sombra-tienda-alta relative aspect-[5/4] overflow-hidden rounded-[var(--r-xl)] border-[8px] border-white bg-[var(--marca-suave)]">
            {tienda.tienePortada ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={urlImagenTienda(tienda.slug, "portada", tienda.version)}
                alt={`Local de ${tienda.nombre}`}
                loading="lazy"
                className="size-full object-cover"
              />
            ) : (
              <div className="relative grid size-full place-items-center">
                <Chispas />
                <LogoTienda tienda={tienda} className="size-28 rounded-full text-[48px] shadow-xl" />
              </div>
            )}
          </div>
          {tienda.horario && (
            <div className="sombra-tienda-alta absolute -bottom-6 left-6 flex items-center gap-3 rounded-[var(--r-md)] bg-white py-3 pr-5 pl-3 sm:left-10">
              <span className="grid size-11 place-items-center rounded-full bg-[var(--marca-suave)] text-[var(--marca)]">
                <Clock className="size-5" />
              </span>
              <span>
                <span className="block text-[12.5px] text-[var(--suave)]">Te esperamos</span>
                <span className="block max-w-[26ch] text-[15px] leading-tight font-semibold">{tienda.horario}</span>
              </span>
            </div>
          )}
        </div>

        <div className="pt-6 lg:pt-0">
          <Titulo>Visítanos</Titulo>
          <p className="mt-3 max-w-[40ch] text-[17px] text-[var(--suave)]">
            Pasa por la vitrina o escríbenos para encargar tu torta.
          </p>
          <dl className="sombra-tienda mt-8 divide-y divide-black/5 rounded-[var(--r-lg)] bg-white">
            {datos.map(({ Icono, titulo, texto, enlace }) => {
              const contenido = (
                <>
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--marca-suave)] text-[var(--marca)]">
                    <Icono className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <dt className="text-[13px] text-[var(--suave)]">{titulo}</dt>
                    <dd className="text-[16.5px] font-semibold">{texto}</dd>
                  </span>
                  {enlace && <ArrowUpRight className="size-5 shrink-0 text-[var(--suave)]" />}
                </>
              );
              const clase = "flex items-center gap-4 px-4 py-3.5";
              return enlace ? (
                <a
                  key={titulo}
                  href={enlace}
                  target="_blank"
                  rel="noreferrer"
                  className={`${clase} transition-colors first:rounded-t-[var(--r-lg)] last:rounded-b-[var(--r-lg)] hover:bg-black/[0.02]`}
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
          <div className="mt-6 flex flex-wrap gap-3">
            {urlMapa && (
              <a
                href={urlMapa}
                target="_blank"
                rel="noreferrer"
                className="boton-marca inline-flex h-13 items-center gap-2 rounded-full px-6 py-3.5 text-[15.5px] font-semibold transition active:scale-[0.98]"
              >
                <Navigation className="size-[18px]" /> Cómo llegar
              </a>
            )}
            {tienda.whatsapp && (
              <a
                href={`https://wa.me/${tienda.whatsapp}`}
                target="_blank"
                rel="noreferrer"
                className="sombra-tienda inline-flex h-13 items-center gap-2 rounded-full bg-white px-6 py-3.5 text-[15.5px] font-semibold transition active:scale-[0.98]"
              >
                <MessageCircle className="size-[18px] text-[#1f9d55]" /> Escríbenos por WhatsApp
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Pie({ tienda, urlCarta }: { tienda: Carta["tienda"]; urlCarta: string }) {
  return (
    <footer className="pb-28 md:pb-0">
      <div className={`py-14 ${ANCHO}`}>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex items-center gap-4">
            <LogoTienda tienda={tienda} className="size-14 rounded-full text-[24px] shadow-md" />
            <p className="tienda-titulo text-[clamp(28px,4vw,44px)] leading-none">{tienda.nombre}</p>
          </div>
          <a
            href={urlCarta}
            className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-[var(--marca)] hover:underline"
          >
            Ver la carta <ArrowUpRight className="size-4" />
          </a>
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-black/5 pt-6 text-[14px] text-[var(--suave)]">
          <p>
            © {new Date().getFullYear()} {tienda.nombre}
          </p>
          <a href="/" className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--tinta)]">
            <Isotipo className="size-5" /> Hecho con Glasé
          </a>
        </div>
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
      className="boton-marca fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex h-14 items-center justify-center gap-2 rounded-full text-[16px] font-semibold md:hidden"
    >
      <UtensilsCrossed className="size-5" /> Ver la carta
    </motion.a>
  );
}
