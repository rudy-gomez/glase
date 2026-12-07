"use client";

import { ArrowUpRight, Cake, MessageCircle, Navigation, ScanLine } from "lucide-react";
import {
  motion,
  type MotionValue,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { Fragment, type PointerEvent, type ReactNode } from "react";
import { formatoSoles } from "@/shared/formato";
import type { Carta, ProductoCarta } from "../api";
import { Chispas, conFoto, FotoCarta, SALIDA, sitioDe, urlMapaDe } from "./comunes";

/*
 * Portada «Vitrina»: el producto estrella en un arco sobre su base de torta,
 * con otros productos alrededor que siguen al puntero. Es una de las portadas
 * que cada pastelería puede elegir para su sitio.
 */

const ANCHO = "mx-auto max-w-[1240px] px-5 sm:px-8";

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

export function PortadaArco({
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
        <Arco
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

function Flotar({
  retraso,
  reducir,
  children,
}: {
  retraso: number;
  reducir: boolean | null;
  children: ReactNode;
}) {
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
function Arco({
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
        <svg
          viewBox="0 0 300 70"
          className="mx-auto -mt-[6%] w-[112%] max-w-none -translate-x-[5%]"
          aria-hidden
        >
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
