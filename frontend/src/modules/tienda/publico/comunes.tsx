"use client";

import { Box, Minus, Plus, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { formatoSoles, unidadCorta } from "@/shared/formato";
import { Isotipo } from "@/shared/ui/Logo";
import { estiloPara } from "../../catalogo/FotoProducto";
import { type Carta, type ProductoCarta, urlFotoCarta, urlImagenTienda, urlModeloCarta } from "../api";
import {
  abrirEnAndroid,
  abrirEnIphone,
  type SoporteRA,
  soporteRealidadAumentada,
} from "../realidadAumentada";

export const Visor3D = dynamic(() => import("../Visor3D"), { ssr: false });

/**
 * Colores de la tienda a partir de su color de marca: el sitio se ve distinto
 * en cada pastelería sin que el dueño tenga que elegir más de un color.
 */
export function estiloMarca(color: string) {
  return {
    "--marca": color,
    "--marca-suave": `color-mix(in oklab, ${color} 11%, #fffcf7)`,
    "--marca-media": `color-mix(in oklab, ${color} 28%, #fffcf7)`,
    "--marca-oscura": `color-mix(in oklab, ${color} 72%, #1a0f0a)`,
  } as CSSProperties;
}

/** Productos con foto, los de mayor precio primero: suelen ser las tortas y postres que lucen la vitrina. */
export const conFoto = (productos: ProductoCarta[]) =>
  productos.filter((p) => p.tieneFoto).sort((a, b) => b.precio - a.precio);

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
        <span className="font-display text-[1.4em] font-semibold text-[var(--marca)]">
          {tienda.nombre.charAt(0)}
        </span>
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
    <div className="flex items-center gap-1 rounded-full bg-[var(--marca-suave)] p-0.5">
      <button
        type="button"
        onClick={() => alCambiar(-1)}
        aria-label="Quitar uno"
        className={`${boton} bg-white`}
      >
        <Minus className="size-4" />
      </button>
      <motion.span
        key={cantidad}
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", bounce: 0.5, duration: 0.35 }}
        className={`cifra text-center font-bold ${compacto ? "w-5 text-sm" : "w-8 text-lg"}`}
      >
        {cantidad}
      </motion.span>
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

/** Sube desde abajo en el celular; ventana centrada en escritorio. */
export function Hoja({
  abierta,
  alCerrar,
  children,
  etiqueta,
}: {
  abierta: boolean;
  alCerrar: () => void;
  children: ReactNode;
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
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
          <motion.div
            className="absolute inset-0 bg-[#1a0f0a]/50 backdrop-blur-[3px]"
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
            className="relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[30px] bg-[#fffcf7] sm:max-w-[560px] sm:rounded-[30px]"
          >
            <span className="absolute top-2 left-1/2 z-10 h-1 w-10 -translate-x-1/2 rounded-full bg-black/15 sm:hidden" />
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/** Ficha del producto: foto o 3D, precio y, si hay pase, agregar al pedido. */
export function DetalleProducto({
  slug,
  producto,
  alCerrar,
  pedir,
}: {
  slug: string;
  producto: ProductoCarta | null;
  alCerrar: () => void;
  pedir?: { disponible: number; cantidad: number; alCambiar: (delta: number) => void };
}) {
  const [en3d, setEn3d] = useState(false);
  const [soporte, setSoporte] = useState<SoporteRA>(null);
  const [abriendoRA, setAbriendoRA] = useState(false);
  const ultimo = useRef(producto);
  if (producto) ultimo.current = producto;
  const visible = producto ?? ultimo.current;

  useEffect(() => setSoporte(soporteRealidadAumentada()), []);
  useEffect(() => setEn3d(Boolean(producto?.tieneModelo && !producto.tieneFoto)), [producto]);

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

  return (
    <Hoja abierta={producto !== null} alCerrar={alCerrar} etiqueta={visible?.nombre ?? "Producto"}>
      {visible && (
        <>
          <div className="relative aspect-[4/3] w-full shrink-0 bg-[var(--marca-suave)] sm:aspect-[16/11]">
            {en3d && visible.tieneModelo ? (
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,#ffffff,var(--marca-suave))] text-[var(--marca)]">
                <Visor3D url={urlModeloCarta(slug, visible.id)} />
              </div>
            ) : (
              <FotoCarta slug={slug} producto={visible} className="absolute inset-0 size-full" />
            )}
            <button
              type="button"
              onClick={alCerrar}
              aria-label="Cerrar"
              className="absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-white/90 text-[#2b1d17] shadow backdrop-blur"
            >
              <X className="size-5" />
            </button>
            {visible.tieneModelo && (
              <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1 rounded-full bg-white/90 p-1 shadow backdrop-blur">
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
                        className="absolute inset-0 rounded-full bg-[var(--marca)]"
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

          <div className="overflow-y-auto px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6">
            <p className="text-[13px] font-semibold text-[var(--marca)]">{visible.categoria.nombre}</p>
            <h2 className="mt-0.5 font-display text-[28px] leading-tight font-semibold tracking-[-0.02em] text-[#2b1d17]">
              {visible.nombre}
            </h2>
            <p className="cifra mt-1 text-xl font-bold text-[#2b1d17]">
              {formatoSoles(visible.precio)}
              <span className="ml-1 text-sm font-normal text-[#7a6a60]">
                / {unidadCorta(visible.unidad, visible.unidadNombre)}
              </span>
            </p>
            {visible.descripcion && (
              <p className="mt-3 text-[15px] leading-6 text-[#5c4b42]">{visible.descripcion}</p>
            )}

            {visible.tieneModelo && soporte && (
              <button
                type="button"
                onClick={verEnMesa}
                disabled={abriendoRA}
                className="mt-5 flex w-full items-center gap-3 rounded-2xl bg-[#2b1d17] p-3 pr-4 text-left text-white transition active:scale-[0.99] disabled:opacity-70"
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

            {pedir && (
              <div className="mt-5 flex items-center justify-between gap-3 border-t border-black/5 pt-4">
                {pedir.disponible <= 0 ? (
                  <p className="text-sm font-semibold text-[#7a6a60]">Agotado por hoy</p>
                ) : pedir.cantidad > 0 ? (
                  <>
                    <span className="text-sm text-[#5c4b42]">En tu pedido</span>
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
