"use client";

import { Box, ChevronLeft, ChevronRight, Maximize2, Minus, Plus, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { formatoSoles, unidadCorta } from "@/shared/formato";
import { Isotipo } from "@/shared/ui/Logo";
import { estiloPara } from "../../catalogo/FotoProducto";
import {
  type Carta,
  type EstiloSitio,
  type ProductoCarta,
  SITIO_POR_DEFECTO,
  type SitioTienda,
  urlFotoCarta,
  urlFotoGaleriaCarta,
  urlImagenTienda,
  urlModeloCarta,
} from "../api";
import {
  abrirEnAndroid,
  abrirEnIphone,
  type SoporteRA,
  soporteRealidadAumentada,
} from "../realidadAumentada";

export const Visor3D = dynamic(() => import("../Visor3D"), { ssr: false });

export const SALIDA = [0.23, 1, 0.32, 1] as const;

/**
 * Filas que se desplazan de lado: con la rueda del mouse también avanzan,
 * no solo con el dedo o el panel táctil. Al llegar al borde la página sigue.
 */
export function useRuedaHorizontal<T extends HTMLElement>() {
  const [el, setEl] = useState<T | null>(null);
  useEffect(() => {
    if (!el) return;
    const alRodar = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      const maximo = el.scrollWidth - el.clientWidth;
      if (maximo <= 1) return;
      const avanza = e.deltaY > 0 ? el.scrollLeft < maximo - 1 : el.scrollLeft > 0;
      if (!avanza) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 32 : 1);
    };
    el.addEventListener("wheel", alRodar, { passive: false });
    return () => el.removeEventListener("wheel", alRodar);
  }, [el]);
  return setEl;
}

/**
 * Los tres estilos que una pastelería puede elegir. Cambian el papel, la tinta,
 * las letras de los títulos y las curvas; el color de marca lo pone cada una.
 */
export const ESTILOS: Record<
  EstiloSitio,
  {
    nombre: string;
    descripcion: string;
    fondo: string;
    fondo2: string;
    tinta: string;
    suave: string;
    titulo: string;
    peso: number;
    tracking: string;
    radios: [string, string, string];
  }
> = {
  clasico: {
    nombre: "Clásico",
    descripcion: "Letras con serifa y crema suave. Elegante y cálido.",
    fondo: "#fffcf7",
    fondo2: "#f6eee4",
    tinta: "#2b1d17",
    suave: "#6f5f56",
    titulo: 'Georgia, "Times New Roman", serif',
    peso: 600,
    tracking: "-0.035em",
    radios: ["40px", "28px", "20px"],
  },
  moderno: {
    nombre: "Moderno",
    descripcion: "Letras rectas y fondo claro. Limpio y directo.",
    fondo: "#fafaf9",
    fondo2: "#efefec",
    tinta: "#17171a",
    suave: "#5f5f66",
    titulo: '"Segoe UI Variable Display", "Segoe UI", "Helvetica Neue", Arial, sans-serif',
    peso: 700,
    tracking: "-0.05em",
    radios: ["28px", "20px", "14px"],
  },
  artesanal: {
    nombre: "Artesanal",
    descripcion: "Papel con trama y bordes de blonda. De casa, hecho a mano.",
    fondo: "#fbf3e7",
    fondo2: "#f2e3cd",
    tinta: "#3b2417",
    suave: "#7b5d49",
    titulo: '"Palatino Linotype", "Book Antiqua", Palatino, "URW Palladio L", serif',
    peso: 700,
    tracking: "-0.02em",
    radios: ["36px", "26px", "18px"],
  },
};

/** Enlace a Google Maps con la dirección de la tienda. */
export const urlMapaDe = (direccion: string | null) =>
  direccion ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion)}` : null;

export const sitioDe = (tienda: Carta["tienda"]): SitioTienda => tienda.sitio ?? SITIO_POR_DEFECTO;

/** Variables CSS de la tienda: su estilo y los tonos que salen de su color de marca. */
export function estiloTienda(color: string, estilo: EstiloSitio): CSSProperties {
  const e = ESTILOS[estilo];
  return {
    "--marca": color,
    "--marca-suave": `color-mix(in oklab, ${color} 10%, ${e.fondo})`,
    "--marca-media": `color-mix(in oklab, ${color} 26%, ${e.fondo})`,
    "--marca-oscura": `color-mix(in oklab, ${color} 70%, #1a0f0a)`,
    "--fondo": e.fondo,
    "--fondo-2": e.fondo2,
    "--tinta": e.tinta,
    "--suave": e.suave,
    "--titulo": e.titulo,
    "--peso-titulo": e.peso,
    "--tracking-titulo": e.tracking,
    "--r-xl": e.radios[0],
    "--r-lg": e.radios[1],
    "--r-md": e.radios[2],
  } as CSSProperties;
}

/** Props del contenedor raíz de una página de la tienda. */
export function raizTienda(tienda: Carta["tienda"]) {
  const sitio = sitioDe(tienda);
  return {
    "data-estilo": sitio.estilo,
    style: estiloTienda(tienda.colorMarca, sitio.estilo),
  };
}

/** Productos con foto, los de mayor precio primero: suelen ser las tortas que lucen la vitrina. */
export const conFoto = (productos: ProductoCarta[]) =>
  productos.filter((p) => p.tieneFoto).sort((a, b) => b.precio - a.precio);

/** Producto de la portada: el que eligió la tienda o el más vistoso. */
export function elegirEstrella(carta: Carta): ProductoCarta | null {
  const { estrellaId } = sitioDe(carta.tienda);
  return (
    carta.productos.find((p) => p.id === estrellaId) ??
    conFoto(carta.productos)[0] ??
    carta.productos[0] ??
    null
  );
}

/** Favoritos: los que eligió la tienda, en su orden; si no eligió, los más vistosos. */
export function elegirDestacados(carta: Carta, cuantos = 8): ProductoCarta[] {
  const { destacados } = sitioDe(carta.tienda);
  const porId = new Map(carta.productos.map((p) => [p.id, p]));
  const elegidos = destacados.map((id) => porId.get(id)).filter((p): p is ProductoCarta => Boolean(p));
  return (elegidos.length > 0 ? elegidos : conFoto(carta.productos)).slice(0, cuantos);
}

// ───────────────────────────── Piezas ─────────────────────────────

export function LogoTienda({ tienda, className }: { tienda: Carta["tienda"]; className: string }) {
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden bg-white ring-1 ring-black/5 ${className}`}
    >
      {tienda.tieneLogo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={urlImagenTienda(tienda.slug, "logo", tienda.version)}
          alt={`Logo de ${tienda.nombre}`}
          className="size-full object-cover"
        />
      ) : (
        <span className="tienda-titulo text-[1.4em] text-[var(--marca)]">{tienda.nombre.charAt(0)}</span>
      )}
    </span>
  );
}

export function FotoCarta({
  slug,
  producto,
  className,
  prioridad = false,
}: {
  slug: string;
  producto: ProductoCarta;
  className: string;
  prioridad?: boolean;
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
        loading={prioridad ? "eager" : "lazy"}
        decoding="async"
        draggable={false}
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

/**
 * Chispas de colores, como las de una torta de cumpleaños. Adornan sin tapar:
 * caen una sola vez al cargar y luego se quedan quietas.
 */
const CHISPAS = [
  { x: 6, y: 14, r: 28, c: 0 },
  { x: 18, y: 72, r: -36, c: 1 },
  { x: 32, y: 8, r: 64, c: 2 },
  { x: 48, y: 90, r: 12, c: 0 },
  { x: 62, y: 4, r: -20, c: 1 },
  { x: 78, y: 82, r: 48, c: 2 },
  { x: 92, y: 26, r: -58, c: 0 },
  { x: 88, y: 60, r: 20, c: 1 },
  { x: 4, y: 46, r: 80, c: 2 },
  { x: 70, y: 40, r: -10, c: 0 },
];
const TONOS_CHISPA = ["var(--marca)", "var(--marca-media)", "#f2b84b"];

export function Chispas({ className = "", densidad = 10 }: { className?: string; densidad?: number }) {
  return (
    <div className={`pointer-events-none absolute inset-0 ${className}`} aria-hidden>
      {CHISPAS.slice(0, densidad).map((c, i) => (
        <motion.span
          key={i}
          className="absolute h-[5px] w-[15px] rounded-full"
          style={{ left: `${c.x}%`, top: `${c.y}%`, background: TONOS_CHISPA[c.c] }}
          initial={{ opacity: 0, y: -18, rotate: c.r - 40 }}
          animate={{ opacity: 0.85, y: 0, rotate: c.r }}
          transition={{ type: "spring", bounce: 0.45, duration: 0.9, delay: 0.3 + i * 0.05 }}
        />
      ))}
    </div>
  );
}

/** Borde de blonda (estilo artesanal): semicírculos como el papel de las tortas. */
export function Blonda({ className = "", color = "var(--fondo)" }: { className?: string; color?: string }) {
  return (
    <svg
      className={`pointer-events-none block h-4 w-full ${className}`}
      preserveAspectRatio="none"
      viewBox="0 0 120 8"
      aria-hidden
    >
      <defs>
        <pattern id="blonda" width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="8" r="4" fill={color} />
        </pattern>
      </defs>
      <rect width="120" height="8" fill="url(#blonda)" />
    </svg>
  );
}

export function Cantidad({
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
    <div className="flex items-center gap-1 rounded-full bg-white p-0.5 shadow-[0_6px_16px_-8px_rgb(43_29_23/0.35)] ring-1 ring-black/5">
      <button
        type="button"
        onClick={() => alCambiar(-1)}
        aria-label="Quitar uno"
        className={`${boton} bg-[var(--marca-suave)] text-[var(--marca-oscura)]`}
      >
        <Minus className="size-4" />
      </button>
      <motion.span
        key={cantidad}
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", bounce: 0.5, duration: 0.35 }}
        className={`cifra text-center font-bold text-[var(--tinta)] ${compacto ? "w-5 text-sm" : "w-8 text-lg"}`}
      >
        {cantidad}
      </motion.span>
      <button
        type="button"
        onClick={() => alCambiar(1)}
        disabled={cantidad >= maximo}
        aria-label="Agregar uno"
        className={`${boton} boton-marca`}
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

// ───────────────────────────── Hojas ─────────────────────────────

/** Sube desde abajo en el celular; ventana centrada en escritorio. */
export function Hoja({
  abierta,
  alCerrar,
  children,
  etiqueta,
  ancha = false,
}: {
  abierta: boolean;
  alCerrar: () => void;
  children: ReactNode;
  etiqueta: string;
  /** Ventana ancha en escritorio (ficha del producto en dos columnas). */
  ancha?: boolean;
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
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
          <motion.div
            className="absolute inset-0 bg-[#1a0f0a]/45 backdrop-blur-[4px]"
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
            className={`sombra-tienda-alta relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[30px] bg-[var(--fondo)] text-[var(--tinta)] sm:rounded-[30px] ${ancha ? "sm:max-w-[600px] lg:max-w-[960px]" : "sm:max-w-[560px]"}`}
          >
            <span className="absolute top-2 left-1/2 z-10 h-1 w-10 -translate-x-1/2 rounded-full bg-black/15 sm:hidden" />
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/**
 * Fotos del producto en la ficha: la principal y su galería. Se pasan con el
 * dedo o con flechas; con una sola foto queda quieta.
 */
function GaleriaFotos({
  slug,
  producto,
  conModelo,
}: {
  slug: string;
  producto: ProductoCarta;
  conModelo: boolean;
}) {
  const fotos = [
    ...(producto.tieneFoto ? [urlFotoCarta(slug, producto.id)] : []),
    ...(producto.galeria ?? []).map((ref) => urlFotoGaleriaCarta(slug, producto.id, ref)),
  ];
  const [actual, setActual] = useState(0);
  const [direccion, setDireccion] = useState(1);
  const [grande, setGrande] = useState(false);
  const total = fotos.length;
  const ir = (paso: number) => {
    if (total < 2) return;
    setDireccion(paso);
    setActual((i) => (i + paso + total) % total);
  };

  if (total === 0)
    return <FotoCarta slug={slug} producto={producto} className="absolute inset-0 size-full" />;

  return (
    <div className="group/galeria absolute inset-0 overflow-hidden">
      <AnimatePresence initial={false} custom={direccion}>
        <motion.img
          key={actual}
          src={fotos[actual]}
          alt={actual === 0 ? producto.nombre : `${producto.nombre}, foto ${actual + 1}`}
          draggable={false}
          custom={direccion}
          variants={{
            entra: (d: number) => ({ x: `${d * 100}%`, opacity: 0.6 }),
            quieta: { x: 0, opacity: 1 },
            sale: (d: number) => ({ x: `${d * -100}%`, opacity: 0.6 }),
          }}
          initial="entra"
          animate="quieta"
          exit="sale"
          transition={{ duration: 0.45, ease: SALIDA }}
          drag={total > 1 ? "x" : false}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.25}
          onDragEnd={(_, info) => {
            if (info.offset.x < -50) ir(1);
            else if (info.offset.x > 50) ir(-1);
          }}
          className="absolute inset-0 size-full cursor-grab touch-pan-y object-cover active:cursor-grabbing"
        />
      </AnimatePresence>

      <div className="absolute top-3 left-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setGrande(true)}
          aria-label="Ver las fotos en grande"
          title="Ver en grande"
          className="grid size-9 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/60 active:scale-95"
        >
          <Maximize2 className="size-4" />
        </button>
        {total > 1 && (
          <span className="cifra rounded-full bg-black/45 px-2.5 py-1 text-[12px] font-semibold text-white backdrop-blur">
            {actual + 1} / {total}
          </span>
        )}
      </div>

      <VisorFotos
        abierto={grande}
        fotos={fotos}
        nombre={producto.nombre}
        actual={actual}
        alCambiar={(i) => {
          setDireccion(i > actual ? 1 : -1);
          setActual(i);
        }}
        alCerrar={() => setGrande(false)}
      />

      {total > 1 && (
        <>
          {[
            { paso: -1, Icono: ChevronLeft, clase: "left-3", texto: "Foto anterior" },
            { paso: 1, Icono: ChevronRight, clase: "right-3", texto: "Foto siguiente" },
          ].map(({ paso, Icono, clase, texto }) => (
            <button
              key={paso}
              type="button"
              onClick={() => ir(paso)}
              aria-label={texto}
              className={`absolute top-1/2 ${clase} hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#2b1d17] opacity-0 shadow-lg transition group-hover/galeria:opacity-100 sm:grid`}
            >
              <Icono className="size-5" />
            </button>
          ))}
          <div
            className={`absolute left-1/2 flex -translate-x-1/2 gap-1.5 ${conModelo ? "bottom-16" : "bottom-4"}`}
          >
            {fotos.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setDireccion(i > actual ? 1 : -1);
                  setActual(i);
                }}
                aria-label={`Ver foto ${i + 1}`}
                className="grid h-5 place-items-center"
              >
                <span
                  className={`block h-1.5 rounded-full shadow transition-all duration-300 ${i === actual ? "w-6 bg-white" : "w-1.5 bg-white/60"}`}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Las fotos del producto a pantalla completa, enteras (sin recortar). Se pasan
 * con flechas, con el teclado o deslizando; Esc o la X la cierran.
 */
function VisorFotos({
  abierto,
  fotos,
  nombre,
  actual,
  alCambiar,
  alCerrar,
}: {
  abierto: boolean;
  fotos: string[];
  nombre: string;
  actual: number;
  alCambiar: (i: number) => void;
  alCerrar: () => void;
}) {
  const total = fotos.length;
  const ir = (paso: number) => total > 1 && alCambiar((actual + paso + total) % total);
  const irRef = useRef(ir);
  irRef.current = ir;

  useEffect(() => {
    if (!abierto) return;
    // En captura: Esc cierra solo el visor, no la ficha que está debajo.
    const teclas = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        alCerrar();
      } else if (e.key === "ArrowRight") irRef.current(1);
      else if (e.key === "ArrowLeft") irRef.current(-1);
    };
    window.addEventListener("keydown", teclas, true);
    return () => window.removeEventListener("keydown", teclas, true);
  }, [abierto, alCerrar]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {abierto && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          role="dialog"
          aria-modal="true"
          aria-label={`Fotos de ${nombre}`}
          className="fixed inset-0 z-[90] flex flex-col bg-[#120c09]/95 backdrop-blur-sm"
          onClick={alCerrar}
        >
          <div className="flex items-center justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))] text-white sm:px-6">
            <p className="min-w-0 truncate text-[15px] font-semibold">
              {nombre}
              {total > 1 && (
                <span className="cifra ml-2 font-normal text-white/60">
                  {actual + 1} / {total}
                </span>
              )}
            </p>
            <button
              type="button"
              onClick={alCerrar}
              aria-label="Cerrar"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10 transition hover:bg-white/20"
            >
              <X className="size-5" />
            </button>
          </div>

          <div className="relative min-h-0 flex-1">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.img
                key={actual}
                src={fotos[actual]}
                alt={`${nombre}, foto ${actual + 1}`}
                draggable={false}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3, ease: SALIDA }}
                drag={total > 1 ? "x" : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.3}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -60) ir(1);
                  else if (info.offset.x > 60) ir(-1);
                }}
                onClick={(e) => e.stopPropagation()}
                className="absolute inset-0 m-auto max-h-full max-w-full touch-pan-y object-contain p-3 sm:p-8"
              />
            </AnimatePresence>
            {total > 1 &&
              [
                { paso: -1, Icono: ChevronLeft, clase: "left-3 sm:left-6", texto: "Foto anterior" },
                { paso: 1, Icono: ChevronRight, clase: "right-3 sm:right-6", texto: "Foto siguiente" },
              ].map(({ paso, Icono, clase, texto }) => (
                <button
                  key={paso}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    ir(paso);
                  }}
                  aria-label={texto}
                  className={`absolute top-1/2 ${clase} grid size-12 -translate-y-1/2 place-items-center rounded-full bg-white/12 text-white transition hover:bg-white/25`}
                >
                  <Icono className="size-6" />
                </button>
              ))}
          </div>

          {total > 1 && (
            <div className="flex justify-center gap-2 px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {fotos.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    alCambiar(i);
                  }}
                  aria-label={`Ver foto ${i + 1}`}
                  className={`size-14 overflow-hidden rounded-[10px] transition sm:size-16 ${i === actual ? "opacity-100 ring-2 ring-white" : "opacity-50 hover:opacity-80"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    destinoPantallaCompleta(),
  );
}

/** Las capas a pantalla completa van dentro de la tienda, para usar sus colores y letras. */
function destinoPantallaCompleta() {
  return document.querySelector<HTMLElement>(".tienda") ?? document.body;
}

/** Cierra con Esc solo la capa de arriba, no la ficha que queda debajo. */
function useEscapeArriba(activo: boolean, alCerrar: () => void) {
  useEffect(() => {
    if (!activo) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      alCerrar();
    };
    window.addEventListener("keydown", tecla, true);
    return () => window.removeEventListener("keydown", tecla, true);
  }, [activo, alCerrar]);
}

/** El modelo 3D a pantalla completa, sobre un fondo cálido, para girarlo y acercarlo. */
function Visor3DGrande({
  abierto,
  url,
  nombre,
  alCerrar,
}: {
  abierto: boolean;
  url: string;
  nombre: string;
  alCerrar: () => void;
}) {
  useEscapeArriba(abierto, alCerrar);
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {abierto && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          role="dialog"
          aria-modal="true"
          aria-label={`${nombre} en 3D`}
          className="fixed inset-0 z-[90] flex flex-col bg-[radial-gradient(circle_at_50%_40%,#ffffff_0%,var(--marca-suave)_55%,var(--marca-media)_120%)] text-[var(--marca)]"
        >
          <div className="relative z-10 flex items-center justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6">
            <p className="tienda-titulo min-w-0 truncate text-[20px] text-[#2b1d17] sm:text-[24px]">
              {nombre}
            </p>
            <button
              type="button"
              onClick={alCerrar}
              aria-label="Cerrar"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-white/90 text-[#2b1d17] shadow-lg transition hover:bg-white"
            >
              <X className="size-5" />
            </button>
          </div>
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.4, ease: SALIDA }}
            className="relative min-h-0 flex-1"
          >
            <Visor3D url={url} />
            <span className="pointer-events-none absolute bottom-[14%] left-1/2 h-6 w-[40%] max-w-[420px] -translate-x-1/2 rounded-[50%] bg-black/10 blur-lg" />
          </motion.div>
          <p className="relative z-10 flex items-center justify-center gap-2 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-[14px] text-[#2b1d17]/70">
            <Box className="size-4" /> Arrastra para girar · pellizca o usa la rueda para acercar
          </p>
        </motion.div>
      )}
    </AnimatePresence>,
    destinoPantallaCompleta(),
  );
}

/** Otros productos para sugerir: primero los de la misma categoría, con foto. */
export function relacionadosDe(producto: ProductoCarta, productos: ProductoCarta[], cuantos = 4) {
  const otros = productos.filter((p) => p.id !== producto.id && p.tieneFoto);
  const misma = otros.filter((p) => p.categoria.id === producto.categoria.id);
  const resto = otros.filter((p) => p.categoria.id !== producto.categoria.id);
  return [...misma, ...resto].slice(0, cuantos);
}

/**
 * Ficha del producto: foto o 3D, precio, detalles y sugerencias. Con pase,
 * se agrega al pedido desde aquí. En escritorio se abre en dos columnas.
 */
export function DetalleProducto({
  slug,
  producto,
  alCerrar,
  pedir,
  relacionados = [],
  alAbrir,
}: {
  slug: string;
  producto: ProductoCarta | null;
  alCerrar: () => void;
  pedir?: { disponible: number; cantidad: number; alCambiar: (delta: number) => void };
  relacionados?: ProductoCarta[];
  alAbrir?: (p: ProductoCarta) => void;
}) {
  const [en3d, setEn3d] = useState(false);
  const [grande3d, setGrande3d] = useState(false);
  const [soporte, setSoporte] = useState<SoporteRA>(null);
  const [abriendoRA, setAbriendoRA] = useState(false);
  const ultimo = useRef(producto);
  if (producto) ultimo.current = producto;
  const visible = producto ?? ultimo.current;
  const info = useRef<HTMLDivElement>(null);
  const filaRelacionados = useRuedaHorizontal<HTMLUListElement>();

  useEffect(() => setSoporte(soporteRealidadAumentada()), []);
  useEffect(() => {
    setEn3d(Boolean(producto?.tieneModelo && !producto.tieneFoto));
    info.current?.scrollTo({ top: 0 });
  }, [producto]);

  async function verEnMesa() {
    if (!visible) return;
    const url = urlModeloCarta(slug, visible.id);
    if (soporte === "android") return abrirEnAndroid(url, visible.nombre);
    setAbriendoRA(true);
    try {
      await abrirEnIphone(url);
    } finally {
      setAbriendoRA(false);
    }
  }

  const detalles = visible
    ? ([
        ["Categoría", visible.categoria.nombre],
        ["Se vende por", unidadCorta(visible.unidad, visible.unidadNombre)],
        pedir && ["Hoy quedan", pedir.disponible > 0 ? String(pedir.disponible) : "Agotado"],
        visible.tieneModelo && ["Vista 3D", "Disponible"],
      ].filter(Boolean) as [string, string][])
    : [];

  return (
    <Hoja abierta={producto !== null} alCerrar={alCerrar} etiqueta={visible?.nombre ?? "Producto"} ancha>
      {visible && (
        <div className="flex min-h-0 flex-col lg:grid lg:grid-cols-[1.05fr_1fr]">
          {/* Foto o 3D */}
          <div className="relative aspect-[4/3] w-full shrink-0 bg-[var(--marca-suave)] sm:aspect-[16/11] lg:aspect-auto lg:min-h-[560px]">
            {en3d && visible.tieneModelo ? (
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,#ffffff,var(--marca-suave))] text-[var(--marca)]">
                {!grande3d && <Visor3D url={urlModeloCarta(slug, visible.id)} />}
                <button
                  type="button"
                  onClick={() => setGrande3d(true)}
                  aria-label="Ver el modelo 3D en grande"
                  title="Ver en grande"
                  className="absolute top-3 left-3 grid size-9 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/60 active:scale-95"
                >
                  <Maximize2 className="size-4" />
                </button>
                <Visor3DGrande
                  abierto={grande3d}
                  url={urlModeloCarta(slug, visible.id)}
                  nombre={visible.nombre}
                  alCerrar={() => setGrande3d(false)}
                />
              </div>
            ) : (
              <GaleriaFotos key={visible.id} slug={slug} producto={visible} conModelo={visible.tieneModelo} />
            )}
            <span className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/25 to-transparent" />
            <button
              type="button"
              onClick={alCerrar}
              aria-label="Cerrar"
              className="absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-white/90 text-[#2b1d17] shadow-lg backdrop-blur lg:hidden"
            >
              <X className="size-5" />
            </button>
            {visible.tieneModelo && (
              <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1 rounded-full bg-white/90 p-1 shadow-lg backdrop-blur">
                {[
                  { valor: false, texto: "Foto" },
                  { valor: true, texto: "3D" },
                ].map((opcion) => (
                  <button
                    key={opcion.texto}
                    type="button"
                    aria-pressed={en3d === opcion.valor}
                    onClick={() => setEn3d(opcion.valor)}
                    className="relative rounded-full px-4 py-1.5 text-sm font-semibold"
                  >
                    {en3d === opcion.valor && (
                      <motion.span
                        layoutId="foto-o-3d"
                        className="boton-marca absolute inset-0 rounded-full"
                        transition={{ type: "spring", bounce: 0.2, duration: 0.35 }}
                      />
                    )}
                    <span className={`relative ${en3d === opcion.valor ? "text-white" : "text-[#2b1d17]"}`}>
                      {opcion.texto}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Información */}
          <div ref={info} className="flex min-h-0 flex-col overflow-y-auto lg:max-h-[min(92dvh,720px)]">
            <div className="hidden justify-end px-5 pt-4 lg:flex">
              <button
                type="button"
                onClick={alCerrar}
                aria-label="Cerrar"
                className="sombra-tienda grid size-10 place-items-center rounded-full bg-white"
              >
                <X className="size-5" />
              </button>
            </div>
            <motion.div
              key={visible.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: SALIDA }}
              className="px-5 pt-5 sm:px-7 lg:pt-1"
            >
              <span className="inline-flex rounded-full bg-[var(--marca-suave)] px-3 py-1 text-[12.5px] font-semibold text-[var(--marca-oscura)]">
                {visible.categoria.nombre}
              </span>
              <h2 className="tienda-titulo mt-3 text-[30px] leading-[1.05] sm:text-[36px]">
                {visible.nombre}
              </h2>
              <p className="mt-2 flex items-baseline gap-2">
                <span className="cifra text-[26px] font-bold">{formatoSoles(visible.precio)}</span>
                <span className="text-[14px] text-[var(--suave)]">
                  por {unidadCorta(visible.unidad, visible.unidadNombre)}
                </span>
              </p>
              {visible.descripcion && (
                <p className="mt-4 text-[15.5px] leading-[1.65] text-[var(--suave)]">{visible.descripcion}</p>
              )}

              <dl className="mt-5 grid grid-cols-2 gap-2">
                {detalles.map(([titulo, valor]) => (
                  <div
                    key={titulo}
                    className="rounded-[var(--r-md)] bg-white px-3.5 py-2.5 ring-1 ring-black/5"
                  >
                    <dt className="text-[12px] text-[var(--suave)]">{titulo}</dt>
                    <dd className="text-[15px] font-semibold">{valor}</dd>
                  </div>
                ))}
              </dl>

              {visible.tieneModelo && soporte && (
                <button
                  type="button"
                  onClick={verEnMesa}
                  disabled={abriendoRA}
                  className="sombra-tienda mt-4 flex w-full items-center gap-3 rounded-2xl bg-white p-3 pr-4 text-left transition active:scale-[0.99] disabled:opacity-70"
                >
                  <span className="grid size-11 place-items-center rounded-xl bg-[var(--marca-suave)] text-[var(--marca)]">
                    <Box className="size-5" />
                  </span>
                  <span className="flex-1">
                    <span className="block font-semibold">
                      {abriendoRA ? "Preparando…" : "Ver en tu mesa"}
                    </span>
                    <span className="block text-[13px] text-[var(--suave)]">
                      Apunta la cámara y míralo en tamaño real
                    </span>
                  </span>
                </button>
              )}
            </motion.div>

            {relacionados.length > 0 && alAbrir && (
              <div className="mt-6 px-5 sm:px-7">
                <p className="text-[14px] font-semibold">También te puede gustar</p>
                <ul
                  ref={filaRelacionados}
                  className="-mx-5 mt-2.5 flex gap-2.5 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:-mx-7 sm:px-7 [&::-webkit-scrollbar]:hidden"
                >
                  {relacionados.map((p) => (
                    <li key={p.id} className="w-[132px] shrink-0">
                      <button
                        type="button"
                        onClick={() => alAbrir(p)}
                        className="group block w-full text-left"
                      >
                        <span className="block aspect-square overflow-hidden rounded-[var(--r-md)] ring-1 ring-black/5">
                          <FotoCarta
                            slug={slug}
                            producto={p}
                            className="size-full transition-transform duration-500 group-hover:scale-[1.06]"
                          />
                        </span>
                        <span className="mt-1.5 line-clamp-1 block text-[13px] font-semibold">
                          {p.nombre}
                        </span>
                        <span className="cifra block text-[12.5px] text-[var(--suave)]">
                          {formatoSoles(p.precio)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-auto px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-7">
              {pedir ? (
                <div className="flex items-center justify-between gap-3 border-t border-black/5 pt-4">
                  {pedir.disponible <= 0 ? (
                    <p className="text-sm font-semibold text-[var(--suave)]">Agotado por hoy</p>
                  ) : pedir.cantidad > 0 ? (
                    <>
                      <span className="text-sm font-medium text-[var(--suave)]">
                        En tu pedido ·{" "}
                        <span className="cifra font-semibold text-[var(--tinta)]">
                          {formatoSoles(visible.precio * pedir.cantidad)}
                        </span>
                      </span>
                      <Cantidad
                        cantidad={pedir.cantidad}
                        maximo={pedir.disponible}
                        alCambiar={pedir.alCambiar}
                      />
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => pedir.alCambiar(1)}
                      className="boton-marca flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-[16px] font-semibold active:scale-[0.99]"
                    >
                      <Plus className="size-5" /> Agregar al pedido · {formatoSoles(visible.precio)}
                    </button>
                  )}
                </div>
              ) : (
                <p className="rounded-[var(--r-md)] bg-[var(--marca-suave)] px-4 py-3 text-[13.5px] text-[var(--marca-oscura)]">
                  Para pedirlo desde tu mesa, escanea el QR que está sobre ella.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </Hoja>
  );
}

// ───────────────────────────── Estados ─────────────────────────────

export function CargandoTienda() {
  return (
    <div className="min-h-dvh bg-[#fffcf7] px-5 pt-6">
      <div className="mx-auto flex max-w-[1200px] items-center gap-3">
        <div className="size-11 animate-pulse rounded-2xl bg-black/5" />
        <div className="h-5 w-40 animate-pulse rounded-lg bg-black/5" />
      </div>
      <div className="mx-auto mt-16 max-w-[1200px] space-y-4">
        <div className="h-14 w-3/4 max-w-xl animate-pulse rounded-2xl bg-black/5" />
        <div className="h-14 w-1/2 max-w-md animate-pulse rounded-2xl bg-black/5" />
        <div className="h-5 w-2/3 max-w-lg animate-pulse rounded-lg bg-black/5" />
      </div>
    </div>
  );
}

export function TiendaNoDisponible() {
  return (
    <div className="grid min-h-dvh place-items-center bg-[#fffcf7] px-6 text-center text-[#2b1d17]">
      <div>
        <Isotipo className="mx-auto size-14" />
        <h1 className="mt-5 font-display text-[30px] font-semibold">Esta tienda no está disponible</h1>
        <p className="mt-2 text-[#7a6a60]">Revisa el enlace o vuelve a escanear el código de tu mesa.</p>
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
