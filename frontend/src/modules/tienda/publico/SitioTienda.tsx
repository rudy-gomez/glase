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
  AnimatePresence,
  motion,
  type MotionValue,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { Fragment, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { formatoSoles } from "@/shared/formato";
import { Isotipo } from "@/shared/ui/Logo";
import {
  type Carta,
  type ProductoCarta,
  urlFotoCarta,
  urlFotoGaleriaCarta,
  urlImagenTienda,
  urlModeloCarta,
} from "../api";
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
  relacionadosDe,
  SALIDA,
  sitioDe,
  urlMapaDe,
  Visor3D,
} from "./comunes";
import { PortadaArco } from "./PortadaArco";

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
  const favoritos = useMemo(() => elegirDestacados(carta, 8), [carta]);
  const bandeja = useMemo(() => {
    const vistos = new Set<string>();
    return [estrella, ...favoritos, ...conFoto(productos)]
      .filter(
        (p): p is ProductoCarta => Boolean(p?.tieneFoto) && !vistos.has(p!.id) && Boolean(vistos.add(p!.id)),
      )
      .slice(0, 8);
  }, [estrella, favoritos, productos]);
  const con3d = productos.find((p) => p.tieneModelo) ?? null;
  const { secciones } = sitio;
  const conDatos = Boolean(tienda.direccion || tienda.horario || tienda.instagram || tienda.whatsapp);

  const enlaces = [
    secciones.favoritos && favoritos.length >= 3 && { href: "#favoritos", texto: "Favoritos" },
    secciones.carta && { href: "#carta", texto: "La carta" },
    secciones.visitanos && (conDatos || secciones.comoPedir) && { href: "#visitanos", texto: "Visítanos" },
  ].filter(Boolean) as { href: string; texto: string }[];

  return (
    <div {...raizTienda(tienda)} className="tienda min-h-dvh overflow-x-clip">
      <Navegacion tienda={tienda} urlCarta={urlCarta} enlaces={enlaces} />
      {sitio.portada === "vitrina" ? (
        <PortadaArco carta={carta} estrella={estrella} urlCarta={urlCarta} alAbrir={setDetalle} />
      ) : (
        <Portada carta={carta} productos={bandeja} urlCarta={urlCarta} alAbrir={setDetalle} />
      )}
      {/* La portada con arco ya muestra la descripción: aquí no se repite. */}
      <Cajas
        carta={carta}
        descripcion={sitio.portada !== "vitrina" ? (tienda.descripcion?.trim() ?? null) : null}
        urlCarta={urlCarta}
      />
      {secciones.favoritos && favoritos.length >= 3 && (
        <Vitrina slug={tienda.slug} productos={favoritos} alAbrir={setDetalle} />
      )}
      {secciones.carta && <LaCarta carta={carta} urlCarta={urlCarta} alAbrir={setDetalle} />}
      {secciones.ver3d && con3d && (
        <Ver3D slug={tienda.slug} producto={con3d} alAbrir={() => setDetalle(con3d)} />
      )}
      {secciones.galeria && <Galeria tienda={tienda} productos={productos} alAbrir={setDetalle} />}
      {secciones.visitanos && (conDatos || secciones.comoPedir) && (
        <Visitanos tienda={tienda} conQr={secciones.comoPedir} />
      )}
      <Pie tienda={tienda} urlCarta={urlCarta} />
      <BotonCartaMovil urlCarta={urlCarta} />
      <DetalleProducto
        slug={tienda.slug}
        producto={detalle}
        alCerrar={() => setDetalle(null)}
        relacionados={detalle ? relacionadosDe(detalle, productos) : []}
        alAbrir={setDetalle}
      />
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

/** Ancho de un elemento, al día con el tamaño de la ventana. */
function useAncho<T extends HTMLElement>(inicial: number) {
  const ref = useRef<T>(null);
  const [ancho, setAncho] = useState(inicial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observador = new ResizeObserver(([e]) => setAncho(e.contentRect.width));
    observador.observe(el);
    return () => observador.disconnect();
  }, []);
  return [ref, ancho] as const;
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

function Portada({
  carta,
  productos,
  urlCarta,
  alAbrir,
}: {
  carta: Carta;
  productos: ProductoCarta[];
  urlCarta: string;
  alAbrir: (p: ProductoCarta) => void;
}) {
  const { tienda } = carta;
  const titular = sitioDe(tienda).titular ?? tienda.nombre;
  const urlMapa = urlMapaDe(tienda.direccion);
  const seccion = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: seccion, offset: ["start start", "end start"] });
  const subeTexto = useTransform(scrollYProgress, [0, 1], [0, -90]);
  const apagaTexto = useTransform(scrollYProgress, [0, 0.55], [1, 0]);
  const reducir = useReducedMotion();

  return (
    <section ref={seccion} id="inicio" className="relative pt-[108px] sm:pt-[124px]">
      <motion.div
        style={reducir ? undefined : { y: subeTexto, opacity: apagaTexto }}
        className={`${ANCHO} text-center`}
      >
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

        <h1 className="tienda-titulo mx-auto mt-5 max-w-[16ch] text-[clamp(42px,6vw,86px)] leading-[0.98] text-balance">
          {/* El espacio va fuera de cada palabra: dentro de un inline-block se pierde. */}
          {titular.split(/\s+/).map((palabra, i) => (
            <Fragment key={i}>
              {i > 0 && " "}
              <span className="inline-block overflow-hidden pb-[0.1em] align-top">
                <motion.span
                  className="inline-block"
                  initial={{ y: "105%", rotate: 4 }}
                  animate={{ y: 0, rotate: 0 }}
                  transition={{ duration: 0.85, delay: 0.08 + i * 0.07, ease: SALIDA }}
                >
                  {palabra}
                </motion.span>
              </span>
            </Fragment>
          ))}
        </h1>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.5, ease: SALIDA }}
          className="mt-8 flex flex-wrap items-center justify-center gap-3"
        >
          <a
            href={urlCarta}
            className="boton-marca group inline-flex h-[56px] items-center gap-4 rounded-full pr-2 pl-7 text-[16.5px] font-semibold transition active:scale-[0.98]"
          >
            Ver la carta
            <span className="grid size-10 place-items-center rounded-full bg-white text-[var(--marca)] transition-transform duration-300 group-hover:rotate-45">
              <ArrowUpRight className="size-5" />
            </span>
          </a>
          {urlMapa ? (
            <a
              href={urlMapa}
              target="_blank"
              rel="noreferrer"
              className="sombra-tienda inline-flex h-[56px] items-center gap-2 rounded-full bg-white px-7 text-[16.5px] font-semibold transition hover:-translate-y-0.5"
            >
              <Navigation className="size-[18px] text-[var(--marca)]" /> Cómo llegar
            </a>
          ) : (
            tienda.whatsapp && (
              <a
                href={`https://wa.me/${tienda.whatsapp}`}
                target="_blank"
                rel="noreferrer"
                className="sombra-tienda inline-flex h-[56px] items-center gap-2 rounded-full bg-white px-7 text-[16.5px] font-semibold"
              >
                <MessageCircle className="size-[18px] text-[#1f9d55]" /> Escríbenos
              </a>
            )
          )}
        </motion.div>
      </motion.div>

      {productos.length > 0 ? (
        <Bandeja slug={tienda.slug} productos={productos} alAbrir={alAbrir} giroScroll={scrollYProgress} />
      ) : (
        <div className="h-16" />
      )}
    </section>
  );
}

/** Ángulo (grados) de la pieza i cuando la bandeja va en la fase f. */
function anguloDe(i: number, f: number, n: number, paso: number) {
  let relativo = (((i - f) % n) + n) % n;
  if (relativo > n / 2) relativo -= n;
  return relativo * paso;
}

/** Borde de blonda: un círculo con festones, en coordenadas de -100 a 100. */
function caminoFestoneado(festones: number, radio: number, alto: number) {
  const punto = (a: number, r: number) => `${(Math.sin(a) * r).toFixed(2)} ${(-Math.cos(a) * r).toFixed(2)}`;
  let d = `M ${punto(0, radio)}`;
  for (let k = 0; k < festones; k++) {
    const a0 = (k / festones) * Math.PI * 2;
    const a1 = ((k + 1) / festones) * Math.PI * 2;
    d += ` Q ${punto((a0 + a1) / 2, radio + alto)} ${punto(a1, radio)}`;
  }
  return `${d} Z`;
}

/**
 * La bandeja giratoria de la portada: los productos viajan sobre el borde de
 * una base de torta con blonda. Gira sola, con flechas o deslizando el dedo;
 * el que queda arriba muestra su nombre y precio.
 */
function Bandeja({
  slug,
  productos,
  alAbrir,
  giroScroll,
}: {
  slug: string;
  productos: ProductoCarta[];
  alAbrir: (p: ProductoCarta) => void;
  giroScroll: MotionValue<number>;
}) {
  const reducir = useReducedMotion();
  const [escenario, ancho] = useAncho<HTMLDivElement>(1200);
  const n = productos.length;
  const movil = ancho < 640;
  const lado = movil ? Math.min(180, ancho * 0.46) : Math.min(250, Math.max(190, ancho * 0.17));
  const radio = Math.min(880, Math.max(movil ? 300 : 420, ancho * 0.6));
  const orbita = radio - lado * 0.6;
  const paso = Math.max(movil ? 60 : 36, 210 / Math.max(n, 1));
  const arriba = 28;
  const centroY = arriba + radio;
  const tope = arriba + lado * 0.6 + lado / 2;
  const alto = tope + (movil ? 196 : 206);

  const objetivo = useMotionValue(0);
  const fase = useSpring(
    objetivo,
    reducir ? { stiffness: 900, damping: 90 } : { stiffness: 60, damping: 16 },
  );
  const [activo, setActivo] = useState(0);
  const [pausa, setPausa] = useState(false);
  useMotionValueEvent(objetivo, "change", (v) => setActivo(((Math.round(v) % n) + n) % n));

  const girar = (pasos: number) => objetivo.set(Math.round(objetivo.get()) + pasos);
  const irA = (i: number) => {
    const actual = Math.round(objetivo.get());
    let delta = (((i - actual) % n) + n) % n;
    if (delta > n / 2) delta -= n;
    objetivo.set(actual + delta);
  };

  useEffect(() => {
    if (reducir || pausa || n < 2) return;
    const reloj = setInterval(() => {
      if (document.visibilityState === "visible") objetivo.set(Math.round(objetivo.get()) + 1);
    }, 3600);
    return () => clearInterval(reloj);
  }, [reducir, pausa, n, objetivo]);

  const giroDisco = useTransform(() => -fase.get() * paso - giroScroll.get() * 50);
  const festones = useMemo(() => caminoFestoneado(64, 93, 5), []);
  const producto = productos[activo];

  return (
    <motion.div
      ref={escenario}
      onHoverStart={() => setPausa(true)}
      onHoverEnd={() => setPausa(false)}
      onFocus={() => setPausa(true)}
      onBlur={() => setPausa(false)}
      onPanEnd={(_, info) => {
        if (Math.abs(info.offset.x) > 40 && Math.abs(info.offset.x) > Math.abs(info.offset.y)) {
          girar(info.offset.x < 0 ? 1 : -1);
        }
      }}
      style={{ height: alto }}
      className="relative isolate mt-6 touch-pan-y overflow-hidden select-none sm:mt-4"
      aria-roledescription="carrusel"
      aria-label="Productos de la casa"
    >
      {/* Mesa: el fondo se entibia hacia abajo */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-b from-transparent to-[var(--fondo-2)]" />

      {/* La base con su blonda */}
      <motion.div
        initial={{ y: 140, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 1.2, delay: 0.15, ease: SALIDA }}
        className="pointer-events-none absolute left-1/2"
        style={{ top: arriba - 14, width: radio * 2 + 28, height: radio * 2 + 28, marginLeft: -radio - 14 }}
        aria-hidden
      >
        <span className="absolute inset-[3%] rounded-full shadow-[0_-10px_40px_-12px_rgb(43_29_23/0.22)]" />
        <motion.svg
          viewBox="-100 -100 200 200"
          className="relative size-full will-change-transform"
          style={{ rotate: giroDisco }}
        >
          <defs>
            <radialGradient
              id="cara-bandeja"
              cx="0"
              cy="0"
              r="1"
              gradientUnits="userSpaceOnUse"
              gradientTransform="scale(90)"
            >
              <stop offset="0.55" stopColor="var(--fondo)" />
              <stop offset="1" stopColor="var(--marca-suave)" />
            </radialGradient>
          </defs>
          <path d={festones} fill="white" />
          {Array.from({ length: 64 }, (_, k) => {
            const a = ((k + 0.5) / 64) * Math.PI * 2;
            return (
              <circle
                key={k}
                cx={Math.sin(a) * 94.6}
                cy={-Math.cos(a) * 94.6}
                r="0.9"
                fill="var(--marca-media)"
                opacity="0.7"
              />
            );
          })}
          <circle r="90" fill="url(#cara-bandeja)" />
          <circle
            r="85.5"
            fill="none"
            stroke="var(--marca-media)"
            strokeWidth="0.5"
            strokeDasharray="0.6 2.2"
            strokeLinecap="round"
          />
          <circle r="62" fill="none" stroke="var(--marca-media)" strokeOpacity="0.45" strokeWidth="0.35" />
        </motion.svg>
      </motion.div>

      {/* Las piezas sobre el borde */}
      {productos.map((p, i) => (
        <PiezaBandeja
          key={p.id}
          slug={slug}
          producto={p}
          indice={i}
          total={n}
          fase={fase}
          paso={paso}
          orbita={orbita}
          lado={lado}
          centroY={centroY}
          activa={i === activo}
          alTocar={() => (i === activo ? alAbrir(p) : irA(i))}
        />
      ))}

      {/* Nombre y precio del que está arriba */}
      <div className="absolute inset-x-0 z-[120] px-5 text-center" style={{ top: tope + 14 }}>
        <div className="mx-auto flex max-w-[560px] items-center justify-center gap-3 sm:gap-6">
          {n > 1 && (
            <button
              type="button"
              onClick={() => girar(-1)}
              aria-label="Anterior"
              className="sombra-tienda grid size-11 shrink-0 place-items-center rounded-full bg-white transition active:scale-90"
            >
              <ChevronLeft className="size-5" />
            </button>
          )}
          <div className="min-w-0 flex-1" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={producto.id}
                initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
                transition={{ duration: 0.32, ease: SALIDA }}
              >
                <p className="text-[13px] font-medium text-[var(--suave)]">{producto.categoria.nombre}</p>
                <p className="tienda-titulo mt-1 line-clamp-2 text-[22px] leading-tight sm:line-clamp-1 sm:text-[30px]">
                  {producto.nombre}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
          {n > 1 && (
            <button
              type="button"
              onClick={() => girar(1)}
              aria-label="Siguiente"
              className="sombra-tienda grid size-11 shrink-0 place-items-center rounded-full bg-white transition active:scale-90"
            >
              <ChevronRight className="size-5" />
            </button>
          )}
        </div>
        <div className="mt-3 flex items-center justify-center gap-3">
          <span className="cifra text-[18px] font-bold">{formatoSoles(producto.precio)}</span>
          <button
            type="button"
            onClick={() => alAbrir(producto)}
            className="inline-flex items-center gap-1 rounded-full bg-[var(--marca-suave)] px-3.5 py-1.5 text-[13.5px] font-semibold text-[var(--marca-oscura)] transition hover:brightness-95"
          >
            Verlo de cerca <ArrowUpRight className="size-3.5" />
          </button>
        </div>
        {n > 1 && (
          <div className="mt-4 flex justify-center gap-1.5">
            {productos.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => irA(i)}
                aria-label={`Ir a ${p.nombre}`}
                className="grid h-5 place-items-center"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all duration-500 ${i === activo ? "w-6 bg-[var(--marca)]" : "w-1.5 bg-black/15"}`}
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

function PiezaBandeja({
  slug,
  producto,
  indice,
  total,
  fase,
  paso,
  orbita,
  lado,
  centroY,
  activa,
  alTocar,
}: {
  slug: string;
  producto: ProductoCarta;
  indice: number;
  total: number;
  fase: MotionValue<number>;
  paso: number;
  orbita: number;
  lado: number;
  centroY: number;
  activa: boolean;
  alTocar: () => void;
}) {
  const angulo = useTransform(fase, (f) => anguloDe(indice, f, total, paso));
  const rad = (t: number) => (t * Math.PI) / 180;
  const x = useTransform(angulo, (t) => Math.sin(rad(t)) * orbita);
  const y = useTransform(angulo, (t) => -Math.cos(rad(t)) * orbita);
  const scale = useTransform(angulo, (t) => 0.42 + 0.58 * Math.cos(rad(Math.min(Math.abs(t), 90))) ** 2);
  const opacity = useTransform(angulo, (t) => Math.max(0, Math.min(1, (100 - Math.abs(t)) / 18)));
  const zIndex = useTransform(angulo, (t) => Math.round(100 - Math.abs(t)));
  const rotate = useTransform(angulo, (t) => t * 0.3);

  return (
    <motion.button
      type="button"
      onClick={alTocar}
      aria-label={activa ? `Ver ${producto.nombre}` : `Girar hasta ${producto.nombre}`}
      tabIndex={activa ? 0 : -1}
      style={{
        x,
        y,
        scale,
        opacity,
        zIndex,
        rotate,
        left: "50%",
        top: centroY,
        width: lado,
        height: lado,
        marginLeft: -lado / 2,
        marginTop: -lado / 2,
      }}
      className="group absolute"
    >
      <motion.span
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", bounce: 0.35, duration: 1, delay: 0.35 + indice * 0.06 }}
        className="relative block size-full"
      >
        <span className="absolute inset-x-[12%] -bottom-[7%] h-[14%] rounded-[50%] bg-[rgb(43_29_23/0.18)] blur-md" />
        <span className="sombra-tienda-alta relative block size-full overflow-hidden rounded-full border-[6px] border-white bg-white sm:border-[8px]">
          <FotoCarta
            slug={slug}
            producto={producto}
            prioridad
            className="size-full transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.07]"
          />
        </span>
      </motion.span>
    </motion.button>
  );
}

// ───────────────────────────── Cajas por categoría ─────────────────────────────

/** Colores de las cajas, en turno: cada una se distingue de la de al lado. */
const TONOS_CAJA = [
  { frente: "var(--marca)", interior: "var(--marca-oscura)" },
  { frente: "var(--marca-oscura)", interior: "#2b1d17" },
  { frente: "var(--marca-media)", interior: "var(--marca)" },
];

/**
 * Cada categoría es una caja de pastelería con su cinta. Al aparecer se le
 * levanta la tapa y salen en abanico las fotos de sus productos; al pasar el
 * mouse se abre un poco más. Tocarla lleva a esa parte de la carta.
 */
function Cajas({
  carta,
  descripcion,
  urlCarta,
}: {
  carta: Carta;
  descripcion: string | null;
  urlCarta: string;
}) {
  const { tienda, categorias, productos } = carta;
  const cajas = categorias
    .map((c) => {
      const suyos = productos.filter((p) => p.categoria.id === c.id);
      return {
        ...c,
        total: suyos.length,
        fotos: [...conFoto(suyos), ...suyos.filter((p) => !p.tieneFoto)].slice(0, 3),
      };
    })
    .filter((c) => c.total > 0)
    .slice(0, 6);

  if (cajas.length === 0) return null;

  return (
    <section className={`pt-20 pb-12 sm:pt-28 sm:pb-16 ${ANCHO}`}>
      <div className="text-center">
        <Titulo>¿Qué se te antoja?</Titulo>
        <p className="mx-auto mt-3 max-w-[46ch] text-[17px] leading-relaxed text-[var(--suave)]">
          {descripcion || "Cada caja guarda una parte de la carta. Ábrela y mira lo que hay dentro."}
        </p>
      </div>
      <ul
        className={`mx-auto mt-14 grid max-w-[1040px] grid-cols-2 gap-x-4 gap-y-12 sm:mt-20 sm:gap-x-10 sm:gap-y-16 ${cajas.length === 4 ? "md:grid-cols-4" : "md:grid-cols-3"}`}
      >
        {cajas.map((caja, i) => (
          <li key={caja.id}>
            <CajaPasteleria
              slug={tienda.slug}
              nombre={caja.nombre}
              total={caja.total}
              fotos={caja.fotos}
              tono={TONOS_CAJA[i % TONOS_CAJA.length]}
              href={`${urlCarta}#c-${caja.id}`}
              retraso={(i % 3) * 0.14}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function CajaPasteleria({
  slug,
  nombre,
  total,
  fotos,
  tono,
  href,
  retraso,
}: {
  slug: string;
  nombre: string;
  total: number;
  fotos: ProductoCarta[];
  tono: { frente: string; interior: string };
  href: string;
  retraso: number;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  const vista = useInView(ref, { once: true, margin: "-18% 0px" });
  const reducir = useReducedMotion();
  const [encima, setEncima] = useState(false);
  const estado = reducir ? "abierta" : encima ? "mas" : vista ? "abierta" : "cerrada";
  const resorte = {
    type: "spring" as const,
    stiffness: 170,
    damping: 17,
    delay: estado === "abierta" ? retraso : 0,
  };
  const abanico = fotos.length === 1 ? [0] : fotos.length === 2 ? [-0.6, 0.6] : [0, -1, 1];

  return (
    <a
      ref={ref}
      href={href}
      onMouseEnter={() => setEncima(true)}
      onMouseLeave={() => setEncima(false)}
      onFocus={() => setEncima(true)}
      onBlur={() => setEncima(false)}
      aria-label={`${nombre}: ${total} ${total === 1 ? "producto" : "productos"}`}
      className="group block rounded-[var(--r-lg)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--marca)]"
    >
      <div className="relative mx-auto aspect-square w-full max-w-[290px]">
        {/* Interior de la caja */}
        <div
          className="absolute inset-x-[7%] top-[50%] bottom-[2%] rounded-[12px]"
          style={{ background: tono.interior }}
        />

        {/* Tapa: sale volando hacia atrás */}
        <motion.div
          initial={false}
          animate={estado}
          variants={{
            cerrada: { y: "0%", x: "0%", rotate: 0 },
            abierta: { y: "-190%", x: "0%", rotate: -5 },
            mas: { y: "-225%", x: "0%", rotate: -8 },
          }}
          transition={resorte}
          className="absolute inset-x-[1%] top-[44%] h-[13%] rounded-[10px] shadow-[0_10px_18px_-12px_rgb(43_29_23/0.6)]"
          style={{ background: tono.frente }}
        >
          <span className="absolute inset-y-0 left-1/2 w-[11%] -translate-x-1/2 bg-[var(--fondo)]/90" />
          <Lazo className="absolute -top-[62%] left-1/2 w-[34%] -translate-x-1/2" />
        </motion.div>

        {/* Fotos que salen en abanico; abajo se cortan en el fondo de la caja */}
        <div className="absolute inset-0 [clip-path:inset(-60%_-60%_0_-60%)]">
          {fotos.map((producto, k) => {
            const f = abanico[k];
            return (
              <motion.div
                key={producto.id}
                initial={false}
                animate={estado}
                variants={{
                  cerrada: { y: "95%", x: `${f * 8}%`, rotate: 0 },
                  abierta: { y: "0%", x: `${f * 44}%`, rotate: f * 11 },
                  mas: { y: "-8%", x: `${f * 58}%`, rotate: f * 16 },
                }}
                transition={{
                  ...resorte,
                  delay: estado === "abierta" ? retraso + 0.12 + k * 0.06 : k * 0.03,
                }}
                className="absolute top-[6%] left-[29%] aspect-[4/5] w-[42%] overflow-hidden rounded-[14px] bg-white shadow-[0_14px_26px_-14px_rgb(43_29_23/0.6)] ring-[3px] ring-white"
                style={{ zIndex: f === 0 ? 3 : 1 }}
              >
                <FotoCarta slug={slug} producto={producto} className="size-full" />
              </motion.div>
            );
          })}
        </div>

        {/* Frente de la caja, con la cinta y la etiqueta */}
        <div
          className="absolute inset-x-[3%] top-[54%] bottom-0 overflow-hidden rounded-[14px] shadow-[0_24px_36px_-22px_rgb(43_29_23/0.65)]"
          style={{ background: tono.frente }}
        >
          <span className="absolute inset-0 bg-[radial-gradient(rgb(255_255_255/0.13)_1.4px,transparent_1.8px)] [background-size:13px_13px]" />
          <span className="absolute inset-y-0 left-1/2 w-[11%] -translate-x-1/2 bg-[var(--fondo)]/90" />
          <span className="absolute inset-x-0 top-0 h-[18%] bg-gradient-to-b from-black/20 to-transparent" />
        </div>
        <div className="absolute inset-x-[14%] top-[64%] rounded-[12px] bg-white px-2 py-2 text-center shadow-[0_10px_20px_-12px_rgb(43_29_23/0.55)] transition-transform duration-300 group-hover:-rotate-2 sm:py-2.5">
          <span className="tienda-titulo block truncate text-[16px] leading-tight sm:text-[21px]">
            {nombre}
          </span>
          <span className="mt-0.5 block text-[12px] text-[var(--suave)] sm:text-[13px]">
            {total} {total === 1 ? "producto" : "productos"}
          </span>
        </div>
      </div>
    </a>
  );
}

/** Lazo de la cinta, encima de la tapa. */
function Lazo({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 60 30" className={className} aria-hidden>
      <g fill="var(--fondo)" stroke="rgb(43 29 23 / 0.18)" strokeWidth="1">
        <path d="M30 18 C 18 2, 2 4, 6 16 C 9 25, 22 22, 30 18 Z" />
        <path d="M30 18 C 42 2, 58 4, 54 16 C 51 25, 38 22, 30 18 Z" />
        <circle cx="30" cy="18" r="5" />
      </g>
    </svg>
  );
}

// ───────────────────────────── Vitrina (favoritos) ─────────────────────────────

/**
 * Los favoritos detrás del vidrio de la vitrina, cada uno en su base con su
 * etiqueta colgando. En escritorio la vitrina corre de lado mientras se baja.
 */
function Vitrina({
  slug,
  productos,
  alAbrir,
}: {
  slug: string;
  productos: ProductoCarta[];
  alAbrir: (p: ProductoCarta) => void;
}) {
  const reducir = useReducedMotion();
  const seccion = useRef<HTMLElement>(null);
  const pista = useRef<HTMLUListElement>(null);
  const [recorrido, setRecorrido] = useState(0);

  useEffect(() => {
    const el = pista.current;
    if (!el) return;
    const medir = () => {
      const escritorio = window.matchMedia("(min-width: 768px)").matches;
      setRecorrido(escritorio && !reducir ? Math.max(0, el.scrollWidth - window.innerWidth) : 0);
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    window.addEventListener("resize", medir);
    return () => {
      observador.disconnect();
      window.removeEventListener("resize", medir);
    };
  }, [reducir, productos.length]);

  const corre = recorrido > 0;
  const { scrollYProgress } = useScroll({ target: seccion, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, [0, 1], [0, -recorrido]);
  const avance = useTransform(scrollYProgress, [0, 1], [0.08, 1]);

  return (
    <section
      ref={seccion}
      id="favoritos"
      className="relative scroll-mt-0"
      style={corre ? { height: `calc(100svh + ${recorrido}px)` } : undefined}
    >
      <div
        className={
          corre ? "sticky top-0 flex h-svh flex-col justify-center overflow-hidden" : "py-16 sm:py-24"
        }
      >
        <div className={`flex flex-wrap items-end justify-between gap-6 ${ANCHO}`}>
          <div>
            <Titulo>Nuestros favoritos</Titulo>
            <p className="mt-3 max-w-[44ch] text-[17px] text-[var(--suave)]">
              Lo que más sale de la vitrina. Toca uno para verlo de cerca.
            </p>
          </div>
          {corre && (
            <div className="h-1 w-40 overflow-hidden rounded-full bg-black/[0.07]" aria-hidden>
              <motion.span
                style={{ scaleX: avance }}
                className="block h-full origin-left rounded-full bg-[var(--marca)]"
              />
            </div>
          )}
        </div>

        {/* La vitrina: marco, vidrio y repisa */}
        <div className="relative mt-10 sm:mt-14">
          <span className="absolute inset-x-0 top-0 h-2 bg-[var(--marca-oscura)] opacity-80" aria-hidden />
          <div
            className="absolute inset-x-0 top-2 bottom-7 bg-gradient-to-b from-white/70 via-white/30 to-[var(--marca-suave)]/40"
            aria-hidden
          />
          <motion.ul
            ref={pista}
            style={corre ? { x } : undefined}
            className={`relative flex w-max gap-6 px-5 pt-0 pb-7 sm:gap-10 sm:px-[max(32px,calc((100vw-1240px)/2+32px))] ${corre ? "" : "max-w-[100vw] snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"}`}
          >
            {productos.map((producto, i) => (
              <PiezaVitrina
                key={producto.id}
                slug={slug}
                producto={producto}
                indice={i}
                alAbrir={() => alAbrir(producto)}
              />
            ))}
          </motion.ul>
          {/* Repisa */}
          <div className="absolute inset-x-0 bottom-0 h-7" aria-hidden>
            <span className="block h-3 bg-gradient-to-b from-white to-[var(--fondo-2)] shadow-[0_1px_0_rgb(43_29_23/0.06)]" />
            <span className="block h-4 bg-gradient-to-b from-[rgb(43_29_23/0.12)] to-transparent" />
          </div>
          {/* Reflejos del vidrio */}
          <div
            className="pointer-events-none absolute inset-x-0 top-2 bottom-7 bg-[linear-gradient(112deg,transparent_18%,rgb(255_255_255/0.5)_19%,transparent_25%,transparent_58%,rgb(255_255_255/0.35)_59%,transparent_62%)]"
            aria-hidden
          />
        </div>
      </div>
    </section>
  );
}

function PiezaVitrina({
  slug,
  producto,
  indice,
  alAbrir,
}: {
  slug: string;
  producto: ProductoCarta;
  indice: number;
  alAbrir: () => void;
}) {
  const reducir = useReducedMotion();
  return (
    <motion.li
      initial={reducir ? false : { opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.7, ease: SALIDA, delay: Math.min(indice, 4) * 0.07 }}
      className="w-[220px] shrink-0 snap-center sm:w-[250px]"
    >
      <button type="button" onClick={alAbrir} className="group flex w-full flex-col items-center text-center">
        {/* Etiqueta colgando del marco */}
        <span className="flex flex-col items-center">
          <span className="h-7 w-px bg-[var(--marca-oscura)]/50 sm:h-9" />
          <motion.span
            whileHover={reducir ? undefined : { rotate: [0, -8, 6, -3, 0] }}
            transition={{ duration: 0.9 }}
            style={{ rotate: indice % 2 ? 4 : -4, transformOrigin: "50% 0%" }}
            className="cifra relative -mt-px rounded-[8px] bg-white px-3 pt-2.5 pb-1.5 text-[14px] font-bold shadow-[0_8px_18px_-10px_rgb(43_29_23/0.5)] ring-1 ring-black/5"
          >
            <span className="absolute top-1 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-[var(--fondo-2)] ring-1 ring-black/10" />
            {formatoSoles(producto.precio)}
          </motion.span>
        </span>

        {/* El producto sobre su base */}
        <span className="relative mt-5 block w-[86%]">
          <span className="sombra-tienda-alta block aspect-square overflow-hidden rounded-full border-[7px] border-white bg-white transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:-translate-y-2">
            <FotoCarta
              slug={slug}
              producto={producto}
              className="size-full transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.06]"
            />
          </span>
          {producto.tieneModelo && (
            <span className="absolute top-2 right-0 inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11.5px] font-bold shadow">
              <Box className="size-3 text-[var(--marca)]" /> 3D
            </span>
          )}
        </span>
        <svg viewBox="0 0 200 50" className="-mt-3 w-full" aria-hidden>
          <ellipse cx="100" cy="46" rx="44" ry="3.5" fill="rgb(43 29 23 / 0.14)" />
          <g stroke="rgb(43 29 23 / 0.12)" strokeWidth="1">
            <path d="M88 17 h24 l5 23 h-34z" fill="white" />
            <ellipse cx="100" cy="41" rx="30" ry="4" fill="white" />
            <ellipse cx="100" cy="11" rx="96" ry="9" fill="white" />
          </g>
          <ellipse cx="100" cy="9.5" rx="90" ry="6" fill="var(--marca-suave)" opacity="0.7" />
        </svg>
        <span className="mt-1 text-[12.5px] text-[var(--suave)]">{producto.categoria.nombre}</span>
        <span className="tienda-titulo mt-0.5 line-clamp-2 text-[19px] leading-tight">{producto.nombre}</span>
      </button>
    </motion.li>
  );
}

// ───────────────────────────── La carta ─────────────────────────────

/** La carta como una hoja impresa que se endereza al llegar a ella. */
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
  const reducir = useReducedMotion();
  const hoja = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: hoja, offset: ["start end", "start 0.25"] });
  const rotateX = useTransform(scrollYProgress, [0, 1], [24, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.9, 1]);
  const y = useTransform(scrollYProgress, [0, 1], [60, 0]);

  return (
    <section id="carta" className="scroll-mt-20 bg-[var(--fondo-2)] py-16 sm:py-24">
      <div className={`${ANCHO} [perspective:1600px]`}>
        <motion.div
          ref={hoja}
          style={reducir ? undefined : { rotateX, scale, y, transformOrigin: "50% 0%" }}
          className="sombra-tienda-alta relative mx-auto max-w-[1080px] rounded-[var(--r-xl)] bg-white px-5 pt-10 pb-8 sm:px-12 sm:pt-14 sm:pb-12"
        >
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
                      <span className="tienda-titulo text-[18px] leading-snug sm:text-[19px]">
                        {producto.nombre}
                      </span>
                      <span className="puntos-carta mb-1.5 h-2 min-w-6 flex-1 self-end" aria-hidden />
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
        </motion.div>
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
  const { scrollYProgress } = useScroll({ target: zona, offset: ["start end", "end start"] });
  const giro = useTransform(scrollYProgress, [0, 1], [-30, 30]);
  const reducir = useReducedMotion();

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
        className="relative grid items-center gap-8 overflow-hidden rounded-[var(--r-xl)] bg-[var(--marca-oscura)] p-6 text-white sm:p-12 lg:grid-cols-[1fr_1.1fr]"
      >
        <motion.div
          style={reducir ? undefined : { rotate: giro }}
          className="pointer-events-none absolute -right-[20%] -bottom-[60%] size-[120%] rounded-full border border-dashed border-white/15"
          aria-hidden
        />
        <div className="relative z-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[13px] font-semibold">
            <Box className="size-4" /> En 3D
          </span>
          <Titulo className="mt-4 text-white">Míralo antes de pedirlo</Titulo>
          <p className="mt-4 max-w-[40ch] text-[17px] leading-relaxed text-white/75">
            Gira {producto.nombre.toLowerCase()} con el dedo. Desde tu celular también puedes verlo sobre tu
            mesa, en tamaño real.
          </p>
          <button
            type="button"
            onClick={alAbrir}
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-[15px] font-semibold text-[var(--marca-oscura)] transition active:scale-[0.97]"
          >
            <Box className="size-[18px]" /> Ver {producto.nombre}
          </button>
        </div>
        <div className="relative aspect-square w-full rounded-[var(--r-lg)] bg-[radial-gradient(circle_at_50%_42%,#ffffff_0%,var(--marca-suave)_58%,var(--marca-media)_100%)] text-[var(--marca)]">
          {cerca && <Visor3D url={urlModeloCarta(slug, producto.id)} />}
          <span className="pointer-events-none absolute bottom-[12%] left-1/2 h-5 w-1/2 -translate-x-1/2 rounded-[50%] bg-black/10 blur-md" />
        </div>
      </div>
    </section>
  );
}

// ───────────────────────────── Galería ─────────────────────────────

interface FotoGaleria {
  clave: string;
  producto: ProductoCarta;
  src: string;
}

/** Fotos de la carta: primero la principal de cada producto, luego las de su galería. */
function fotosDeLaCarta(slug: string, productos: ProductoCarta[]): FotoGaleria[] {
  const principales = productos
    .filter((p) => p.tieneFoto)
    .map((p) => ({ clave: p.id, producto: p, src: urlFotoCarta(slug, p.id) }));
  const extra = productos.flatMap((p) =>
    (p.galeria ?? []).map((ref) => ({
      clave: `${p.id}-${ref}`,
      producto: p,
      src: urlFotoGaleriaCarta(slug, p.id, ref),
    })),
  );
  return [...principales, ...extra].slice(0, 18);
}

const PROPORCIONES = ["aspect-[4/5]", "aspect-square", "aspect-[3/4]", "aspect-[5/6]"];

/**
 * «Para antojarse»: las fotos de la carta en columnas que corren a distinto
 * ritmo al bajar. Cada foto abre su producto.
 */
function Galeria({
  tienda,
  productos,
  alAbrir,
}: {
  tienda: Carta["tienda"];
  productos: ProductoCarta[];
  alAbrir: (p: ProductoCarta) => void;
}) {
  const fotos = useMemo(() => fotosDeLaCarta(tienda.slug, productos), [tienda.slug, productos]);
  const zona = useRef<HTMLDivElement>(null);
  const reducir = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: zona, offset: ["start end", "end start"] });
  const ritmos = [
    useTransform(scrollYProgress, [0, 1], ["6%", "-16%"]),
    useTransform(scrollYProgress, [0, 1], ["-18%", "4%"]),
    useTransform(scrollYProgress, [0, 1], ["10%", "-12%"]),
  ];

  if (fotos.length < 6) return null;
  const columnas = [0, 1, 2].map((c) => fotos.filter((_, i) => i % 3 === c));

  return (
    <section className={`py-16 sm:py-24 ${ANCHO}`}>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <div>
          <Titulo>Para antojarse</Titulo>
          <p className="mt-3 max-w-[40ch] text-[17px] text-[var(--suave)]">
            Lo que sale de nuestro horno, de cerca. Toca una foto para ver el producto.
          </p>
        </div>
        {tienda.instagram && (
          <a
            href={`https://instagram.com/${tienda.instagram}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-5 text-[15px] font-semibold ring-1 ring-black/10 transition hover:ring-black/25"
          >
            <AtSign className="size-[18px] text-[var(--marca)]" /> {tienda.instagram}
          </a>
        )}
      </div>

      <div
        ref={zona}
        className="relative mt-10 h-[620px] overflow-hidden [mask-image:linear-gradient(transparent,#000_12%,#000_88%,transparent)] sm:mt-14 sm:h-[760px]"
      >
        <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3">
          {columnas.map((columna, c) => (
            <motion.ul
              key={c}
              style={reducir ? undefined : { y: ritmos[c] }}
              className={`space-y-3 sm:space-y-5 ${c === 2 ? "hidden md:block" : ""}`}
            >
              {[
                ...columna.map((foto) => ({ foto, soloCelular: false })),
                // En celular no hay tercera columna: sus fotos se reparten en las otras dos.
                ...(c < 2 ? columnas[2].filter((_, k) => k % 2 === c) : []).map((foto) => ({
                  foto,
                  soloCelular: true,
                })),
              ].map(({ foto, soloCelular }, i) => (
                <li
                  key={`${soloCelular ? "c-" : ""}${foto.clave}`}
                  className={soloCelular ? "md:hidden" : ""}
                >
                  <button
                    type="button"
                    onClick={() => alAbrir(foto.producto)}
                    className={`group relative block w-full overflow-hidden rounded-[var(--r-lg)] bg-[var(--marca-suave)] ${PROPORCIONES[(i + c) % PROPORCIONES.length]}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={foto.src}
                      alt={foto.producto.nombre}
                      loading="lazy"
                      decoding="async"
                      className="size-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.06]"
                    />
                    <span className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/45 to-transparent opacity-80 transition-opacity duration-300 sm:opacity-0 sm:group-hover:opacity-100" />
                    <span className="absolute right-3 bottom-3 left-3 flex items-end justify-between gap-2 text-left text-white transition duration-300 sm:translate-y-2 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100">
                      <span className="tienda-titulo text-[16px] leading-tight sm:text-[19px]">
                        {foto.producto.nombre}
                      </span>
                      <span className="cifra shrink-0 text-[13.5px] font-semibold">
                        {formatoSoles(foto.producto.precio)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </motion.ul>
          ))}
        </div>
      </div>
    </section>
  );
}

// ───────────────────────────── Visítanos ─────────────────────────────

/** Matasellos de la postal: nombre de la casa alrededor y ondas de cancelado. */
function Matasellos({ texto }: { texto: string }) {
  return (
    <svg viewBox="0 0 220 110" className="w-[190px] text-[var(--marca-oscura)] sm:w-[220px]" aria-hidden>
      <defs>
        <path id="aro-matasellos" d="M165 55 m-38 0 a38 38 0 1 1 76 0 a38 38 0 1 1 -76 0" />
      </defs>
      <g fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="2">
        {[34, 47, 60, 73].map((y) => (
          <path key={y} d={`M4 ${y} q 12 -7 24 0 t 24 0 t 24 0 t 24 0 t 24 0`} />
        ))}
        <circle cx="165" cy="55" r="48" />
        <circle cx="165" cy="55" r="28" />
      </g>
      <text className="text-[9px] font-semibold" fill="currentColor" fillOpacity="0.7">
        <textPath href="#aro-matasellos" textLength={234} lengthAdjust="spacingAndGlyphs">
          {texto}
        </textPath>
      </text>
      <g
        transform="translate(153 43)"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.7"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M2 22h20M4 22v-8h16v8M4 14c2-2 4 0 6-2s4 0 6-2 2 0 4-2M12 6v4M12 3v.5" />
      </g>
    </svg>
  );
}

/** Visítanos como una postal: foto troquelada, datos en renglones y su matasellos. */
function Visitanos({ tienda, conQr }: { tienda: Carta["tienda"]; conQr: boolean }) {
  const urlMapa = urlMapaDe(tienda.direccion);
  const reducir = useReducedMotion();
  const postal = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: postal, offset: ["start end", "center 0.6"] });
  const rotate = useTransform(scrollYProgress, [0, 1], [-7, -1.2]);
  const y = useTransform(scrollYProgress, [0, 1], [90, 0]);
  const datos = [
    tienda.direccion && { Icono: MapPin, titulo: "Dirección", texto: tienda.direccion, enlace: urlMapa },
    tienda.horario && { Icono: Clock, titulo: "Horario", texto: tienda.horario, enlace: null },
    tienda.instagram && {
      Icono: AtSign,
      titulo: "Instagram",
      texto: `@${tienda.instagram}`,
      enlace: `https://instagram.com/${tienda.instagram}`,
    },
    tienda.whatsapp && {
      Icono: MessageCircle,
      titulo: "WhatsApp",
      texto: "Escríbenos para encargar",
      enlace: `https://wa.me/${tienda.whatsapp}`,
    },
  ].filter(Boolean) as { Icono: typeof MapPin; titulo: string; texto: string; enlace: string | null }[];

  return (
    <section id="visitanos" className="scroll-mt-20 overflow-hidden bg-[var(--fondo-2)] py-16 sm:py-28">
      <div className={ANCHO}>
        <div className="text-center">
          <Titulo>Visítanos</Titulo>
          <p className="mx-auto mt-3 max-w-[40ch] text-[17px] text-[var(--suave)]">
            Pasa por la vitrina o escríbenos para encargar tu torta.
          </p>
        </div>

        <motion.div
          ref={postal}
          style={reducir ? undefined : { rotate, y }}
          className="sombra-tienda-alta relative mx-auto mt-12 grid max-w-[1040px] gap-8 rounded-[6px] bg-[#fffdf9] p-5 sm:mt-16 sm:p-9 md:grid-cols-[1.05fr_1px_1fr] md:gap-10"
        >
          {/* Foto troquelada */}
          <div>
            <div className="-rotate-[1.5deg] [filter:drop-shadow(0_10px_18px_rgb(43_29_23/0.22))]">
              <div className="estampilla">
                <div className="relative aspect-[4/3] overflow-hidden bg-[var(--marca-suave)]">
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
              </div>
            </div>
            <p className="tienda-titulo mt-6 text-[26px] leading-tight italic sm:text-[30px]">
              Saludos desde {tienda.nombre}
            </p>
          </div>

          <span className="hidden bg-black/10 md:block" aria-hidden />

          {/* Reverso: sello, matasellos y renglones */}
          <div className="relative">
            <div className="flex items-start justify-between gap-3">
              <Matasellos texto={`${tienda.nombre} · ${tienda.horario ?? "te esperamos"} · `} />
              <div className="shrink-0 rotate-3 [filter:drop-shadow(0_4px_8px_rgb(43_29_23/0.2))]">
                <div className="estampilla [--r:4px]">
                  <div className="grid size-[64px] place-items-center bg-[var(--marca-suave)] sm:size-[76px]">
                    <LogoTienda tienda={tienda} className="size-11 rounded-full text-[20px] sm:size-14" />
                  </div>
                </div>
              </div>
            </div>
            <dl className="mt-6">
              {datos.map(({ Icono, titulo, texto, enlace }, i) => {
                const contenido = (
                  <>
                    <Icono className="mb-1 size-4 shrink-0 text-[var(--marca)]" />
                    <span className="min-w-0 flex-1">
                      <dt className="sr-only">{titulo}</dt>
                      <dd className="tienda-titulo truncate text-[18px] sm:text-[20px]">{texto}</dd>
                    </span>
                    {enlace && <ArrowUpRight className="mb-1 size-4 shrink-0 text-[var(--suave)]" />}
                  </>
                );
                const clase = "flex items-end gap-3 border-b border-[var(--marca-media)]/60 pt-4 pb-2";
                return (
                  <motion.div
                    key={titulo}
                    initial={reducir ? false : { opacity: 0, x: 16 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5, delay: 0.25 + i * 0.1, ease: SALIDA }}
                  >
                    {enlace ? (
                      <a
                        href={enlace}
                        target="_blank"
                        rel="noreferrer"
                        className={`${clase} transition-colors hover:text-[var(--marca)]`}
                      >
                        {contenido}
                      </a>
                    ) : (
                      <div className={clase}>{contenido}</div>
                    )}
                  </motion.div>
                );
              })}
            </dl>
            {urlMapa && (
              <a
                href={urlMapa}
                target="_blank"
                rel="noreferrer"
                className="boton-marca mt-7 inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-[15.5px] font-semibold transition active:scale-[0.98]"
              >
                <Navigation className="size-[18px]" /> Cómo llegar
              </a>
            )}
            {conQr && (
              <p className="mt-7 flex items-center gap-3 rounded-[var(--r-md)] border border-dashed border-[var(--marca-media)] px-4 py-3 text-[14.5px] leading-snug text-[var(--suave)]">
                <ScanLine className="size-5 shrink-0 text-[var(--marca)]" />
                En el local, escanea el QR de tu mesa y pide sin hacer cola. Pagas al final, en caja.
              </p>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
}

// ───────────────────────────── Pie ─────────────────────────────

function Pie({ tienda, urlCarta }: { tienda: Carta["tienda"]; urlCarta: string }) {
  const reducir = useReducedMotion();
  const palabras = tienda.nombre.split(/\s+/);
  const largo = tienda.nombre.length;
  let indice = 0;
  return (
    <footer className="overflow-hidden pt-16 pb-28 md:pb-8">
      <div className={`flex flex-wrap items-center justify-between gap-4 ${ANCHO}`}>
        <LogoTienda tienda={tienda} className="size-14 rounded-full text-[24px] shadow-md" />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[15px] font-semibold">
          <a href={urlCarta} className="inline-flex items-center gap-1.5 text-[var(--marca)] hover:underline">
            Ver la carta <ArrowUpRight className="size-4" />
          </a>
          {tienda.instagram && (
            <a
              href={`https://instagram.com/${tienda.instagram}`}
              target="_blank"
              rel="noreferrer"
              className="text-[var(--suave)] hover:text-[var(--tinta)]"
            >
              @{tienda.instagram}
            </a>
          )}
        </div>
      </div>

      <p
        aria-hidden
        className="tienda-titulo mt-10 px-3 text-center text-[15vw] leading-[0.92] sm:text-[length:var(--tam-nombre)] sm:whitespace-nowrap"
        style={
          {
            "--tam-nombre": `min(200px, ${Math.max(4.5, 140 / Math.max(largo, 1))}vw)`,
          } as React.CSSProperties
        }
      >
        {palabras.map((palabra, p) => (
          <Fragment key={p}>
            {p > 0 && " "}
            <span className="inline-block overflow-hidden pb-[0.06em] align-bottom">
              {Array.from(palabra).map((letra) => {
                const i = indice++;
                return (
                  <motion.span
                    key={i}
                    className="inline-block"
                    initial={reducir ? false : { y: "100%" }}
                    whileInView={{ y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.8, delay: i * 0.025, ease: SALIDA }}
                  >
                    {letra}
                  </motion.span>
                );
              })}
            </span>
          </Fragment>
        ))}
      </p>

      <div
        className={`mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-black/5 pt-6 text-[14px] text-[var(--suave)] ${ANCHO}`}
      >
        <p>
          © {new Date().getFullYear()} {tienda.nombre}
        </p>
        <a href="/" className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--tinta)]">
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
  useEffect(() => scrollY.on("change", (y) => setVisible(y > 620)), [scrollY]);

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
