"use client";

import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown } from "lucide-react";
import { animate, motion, useInView, useMotionValue, useTransform } from "motion/react";
import { type ReactNode, useEffect, useRef } from "react";
import { iniciales } from "../formato";

// ───────────────────────────── Insignia ─────────────────────────────

export type Tono = "neutro" | "exito" | "aviso" | "alerta" | "info" | "oscuro";

const TONOS: Record<Tono, string> = {
  neutro: "bg-chocolate-100 text-chocolate-700",
  exito: "bg-pistacho-100 text-pistacho-700",
  aviso: "bg-caramelo-100 text-caramelo-700",
  alerta: "bg-cereza-100 text-cereza-700",
  info: "bg-arandano-100 text-arandano-600",
  oscuro: "bg-chocolate-900 text-crema",
};

export function Insignia({
  tono = "neutro",
  children,
  punto = false,
}: {
  tono?: Tono;
  children: ReactNode;
  punto?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${TONOS[tono]}`}
    >
      {punto && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}

// ────────────────────────────── Panel ──────────────────────────────

/** Superficie blanca para agrupar contenido con título propio. */
export function Seccion({
  titulo,
  descripcion,
  accion,
  children,
  className = "",
  sinRelleno = false,
}: {
  titulo?: string;
  descripcion?: ReactNode;
  accion?: ReactNode;
  children: ReactNode;
  className?: string;
  sinRelleno?: boolean;
}) {
  return (
    <section
      className={`min-w-0 rounded-[var(--radius-panel)] border border-white bg-superficie shadow-[var(--shadow-panel)] ring-1 ring-chocolate-100/70 transition-shadow duration-200 hover:shadow-[0_20px_45px_-25px_rgb(97_38_47/0.3)] ${className}`}
    >
      {titulo && (
        <header className="flex items-start gap-3 px-5 pt-5 lg:px-6">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg leading-tight font-semibold">{titulo}</h2>
            {descripcion && <p className="mt-1 text-sm text-chocolate-500">{descripcion}</p>}
          </div>
          {accion}
        </header>
      )}
      <div className={sinRelleno ? "" : "p-5 lg:px-6"}>{children}</div>
    </section>
  );
}

// ─────────────────────────── Encabezado ───────────────────────────

interface PropsEncabezado {
  titulo: string;
  subtitulo?: ReactNode;
  acciones?: ReactNode;
}

/** Título de cada pantalla, con sus acciones principales a la derecha en escritorio. */
export function Encabezado({ titulo, subtitulo, acciones }: PropsEncabezado) {
  return (
    <div className="mb-6 flex flex-wrap items-end gap-x-4 gap-y-3 border-b border-chocolate-200/70 pb-5 lg:mb-8 lg:pb-6">
      <div className="min-w-0 flex-1">
        <h1 className="text-[30px] leading-[1.1] font-semibold text-chocolate-900 lg:text-[40px]">
          {titulo}
        </h1>
        {subtitulo && <p className="mt-1.5 max-w-[65ch] text-[15px] text-chocolate-500">{subtitulo}</p>}
      </div>
      {acciones && <div className="hidden items-center gap-2 lg:flex">{acciones}</div>}
    </div>
  );
}

// ─────────────────────────── Estado vacío ───────────────────────────

interface PropsVacio {
  icono: ReactNode;
  titulo: string;
  texto: string;
  accion?: ReactNode;
  compacto?: boolean;
}

/** Cuando no hay datos, se explica por qué y qué se puede hacer. */
export function EstadoVacio({ icono, titulo, texto, accion, compacto = false }: PropsVacio) {
  return (
    <div className={`flex flex-col items-center text-center ${compacto ? "px-4 py-8" : "px-6 py-14"}`}>
      <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-chocolate-100 text-chocolate-700 [&>svg]:size-6">
        {icono}
      </div>
      <h3 className="text-base font-semibold">{titulo}</h3>
      <p className="mt-1 max-w-xs text-sm text-chocolate-500">{texto}</p>
      {accion && <div className="mt-5">{accion}</div>}
    </div>
  );
}

// ──────────────────────────── Esqueleto ────────────────────────────

export function Esqueleto({ className = "" }: { className?: string }) {
  return <div className={`esqueleto rounded-lg ${className}`} aria-hidden />;
}

export function ListaEsqueleto({ filas = 5 }: { filas?: number }) {
  return (
    <div className="flex flex-col divide-y divide-chocolate-100" aria-busy="true" aria-label="Cargando">
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3.5">
          <Esqueleto className="size-11 shrink-0 rounded-xl" />
          <div className="flex flex-1 flex-col gap-2">
            <Esqueleto className="h-3.5 w-2/5" />
            <Esqueleto className="h-3 w-1/4" />
          </div>
          <Esqueleto className="h-5 w-10" />
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────── Paginación ───────────────────────────

/** Números visibles: 1 … 4 5 6 … 12 */
function paginasVisibles(actual: number, total: number): (number | "…")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

  const cercanas = [actual - 1, actual, actual + 1].filter((p) => p > 1 && p < total);
  const lista: (number | "…")[] = [1];

  if (cercanas[0]! > 2) lista.push("…");
  lista.push(...cercanas);
  if (cercanas[cercanas.length - 1]! < total - 1) lista.push("…");
  lista.push(total);

  return lista;
}

interface PropsPaginacion {
  pagina: number;
  totalPaginas: number;
  total: number;
  porPagina: number;
  alCambiar: (pagina: number) => void;
  /** Cómo se llaman los registros: "productos", "movimientos"… */
  nombre?: string;
}

export function Paginacion({
  pagina,
  totalPaginas,
  total,
  porPagina,
  alCambiar,
  nombre = "registros",
}: PropsPaginacion) {
  if (total === 0) return null;

  const desde = (pagina - 1) * porPagina + 1;
  const hasta = Math.min(pagina * porPagina, total);
  const boton =
    "presionable grid size-9 place-items-center rounded-[10px] text-sm font-semibold transition-colors";

  return (
    <nav
      className="flex flex-col items-center justify-between gap-3 border-t border-chocolate-100 px-4 py-3.5 sm:flex-row lg:px-6"
      aria-label="Paginación"
    >
      <p className="cifra text-sm text-chocolate-500">
        <span className="font-semibold text-chocolate-900">
          {desde}–{hasta}
        </span>{" "}
        de {total} {nombre}
      </p>

      {totalPaginas > 1 && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Página anterior"
            disabled={pagina === 1}
            onClick={() => alCambiar(pagina - 1)}
            className={`${boton} text-chocolate-700 hover:bg-chocolate-100 disabled:opacity-30`}
          >
            <ChevronLeft className="size-[18px]" />
          </button>

          {paginasVisibles(pagina, totalPaginas).map((p, i) =>
            p === "…" ? (
              <span key={`e${i}`} className="w-6 text-center text-chocolate-400">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                aria-current={p === pagina ? "page" : undefined}
                onClick={() => alCambiar(p)}
                className={`${boton} cifra ${p === pagina ? "bg-chocolate-900 text-crema" : "text-chocolate-700 hover:bg-chocolate-100"}`}
              >
                {p}
              </button>
            ),
          )}

          <button
            type="button"
            aria-label="Página siguiente"
            disabled={pagina === totalPaginas}
            onClick={() => alCambiar(pagina + 1)}
            className={`${boton} text-chocolate-700 hover:bg-chocolate-100 disabled:opacity-30`}
          >
            <ChevronRight className="size-[18px]" />
          </button>
        </div>
      )}
    </nav>
  );
}

// ──────────────────────────── Filtros ────────────────────────────

interface PropsFiltros<T extends string> {
  opciones: { valor: T; texto: string; cuenta?: number; tono?: Tono }[];
  valor: T;
  alCambiar: (valor: T) => void;
  id: string;
  etiqueta: string;
}

/** Filtros en pastillas, con un indicador que se desliza al elegir. */
export function Filtros<T extends string>({ opciones, valor, alCambiar, id, etiqueta }: PropsFiltros<T>) {
  return (
    <div
      className="sin-barra -mx-4 flex gap-1.5 overflow-x-auto px-4 lg:mx-0 lg:px-0"
      role="radiogroup"
      aria-label={etiqueta}
    >
      {opciones.map((opcion) => {
        const activo = opcion.valor === valor;

        return (
          <button
            key={opcion.valor}
            type="button"
            role="radio"
            aria-checked={activo}
            onClick={() => alCambiar(opcion.valor)}
            className={`presionable relative flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm font-semibold transition-colors ${activo ? "text-crema" : "text-chocolate-700 hover:bg-chocolate-100"}`}
          >
            {activo && (
              <motion.span
                layoutId={`filtro-${id}`}
                className="absolute inset-0 rounded-full bg-chocolate-900"
                transition={{ type: "spring", duration: 0.35, bounce: 0.15 }}
              />
            )}
            <span className="relative">{opcion.texto}</span>
            {opcion.cuenta !== undefined && (
              <span
                className={`cifra relative min-w-5 rounded-full px-1.5 text-center text-xs ${
                  activo
                    ? "bg-white/15"
                    : opcion.tono === "alerta"
                      ? "bg-cereza-100 text-cereza-700"
                      : opcion.tono === "aviso"
                        ? "bg-caramelo-100 text-caramelo-700"
                        : "bg-chocolate-100 text-chocolate-600"
                }`}
              >
                {opcion.cuenta}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ──────────────────────────── Pestañas ────────────────────────────

/** Pestañas de una pantalla (por ejemplo: Existencias · Vencimientos · Historial). */
export function Pestanas<T extends string>({
  opciones,
  valor,
  alCambiar,
  id,
}: {
  opciones: { valor: T; texto: string; cuenta?: number }[];
  valor: T;
  alCambiar: (valor: T) => void;
  id: string;
}) {
  return (
    <div
      className="sin-barra -mx-4 flex gap-6 overflow-x-auto border-b border-chocolate-200 px-4 lg:mx-0 lg:px-0"
      role="tablist"
    >
      {opciones.map((opcion) => {
        const activo = opcion.valor === valor;
        return (
          <button
            key={opcion.valor}
            type="button"
            role="tab"
            aria-selected={activo}
            onClick={() => alCambiar(opcion.valor)}
            className={`relative flex h-11 shrink-0 items-center gap-2 text-[15px] font-semibold transition-colors ${activo ? "text-chocolate-900" : "text-chocolate-500 hover:text-chocolate-800"}`}
          >
            {opcion.texto}
            {opcion.cuenta !== undefined && opcion.cuenta > 0 && (
              <span className="cifra rounded-full bg-cereza-600 px-1.5 text-xs leading-5 text-white">
                {opcion.cuenta}
              </span>
            )}
            {activo && (
              <motion.span
                layoutId={`pestana-${id}`}
                className="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-cereza-600"
                transition={{ type: "spring", duration: 0.35, bounce: 0.1 }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

// ───────────────────────────── Tablas ─────────────────────────────

export type Direccion = "asc" | "desc";

/** Encabezado de columna que ordena la tabla al pulsarlo. */
export function ColumnaOrdenable({
  texto,
  activa,
  direccion,
  alOrdenar,
  alinear = "izquierda",
}: {
  texto: string;
  activa: boolean;
  direccion: Direccion;
  alOrdenar: () => void;
  alinear?: "izquierda" | "derecha";
}) {
  const Icono = !activa ? ChevronsUpDown : direccion === "asc" ? ArrowUp : ArrowDown;

  return (
    <th
      scope="col"
      aria-sort={activa ? (direccion === "asc" ? "ascending" : "descending") : "none"}
      className={alinear === "derecha" ? "text-right" : "text-left"}
    >
      <button
        type="button"
        onClick={alOrdenar}
        className={`inline-flex items-center gap-1 rounded-md py-1 text-xs font-semibold tracking-wide uppercase transition-colors ${activa ? "text-chocolate-900" : "text-chocolate-500 hover:text-chocolate-800"}`}
      >
        {texto}
        <Icono className="size-3.5" />
      </button>
    </th>
  );
}

/** Clases compartidas por las tablas de datos (encabezado fijo y filas con número). */
export const tabla = {
  contenedor: "max-h-[70vh] overflow-auto",
  tabla: "w-full border-separate border-spacing-0 text-left text-[15px]",
  encabezado:
    "sticky top-0 z-10 bg-superficie/95 text-xs font-semibold tracking-wide text-chocolate-500 uppercase backdrop-blur [&_th]:border-b [&_th]:border-chocolate-100 [&_th]:py-3 [&_th]:font-semibold [&_th:first-child]:pl-6 [&_th:last-child]:pr-6",
  fila: "group cursor-pointer transition-colors hover:bg-harina [&_td]:border-b [&_td]:border-chocolate-100 [&_td]:py-3 [&_td:first-child]:pl-6 [&_td:last-child]:pr-6",
  numero: "cifra w-10 text-xs text-chocolate-400",
};

// ───────────────────────────── Avatar ─────────────────────────────

const COLORES_AVATAR = [
  "bg-cereza-100 text-cereza-700",
  "bg-pistacho-100 text-pistacho-700",
  "bg-caramelo-100 text-caramelo-700",
  "bg-arandano-100 text-arandano-600",
];

export function Avatar({ nombre, tamano = "md" }: { nombre: string; tamano?: "sm" | "md" | "lg" }) {
  const color = COLORES_AVATAR[nombre.length % COLORES_AVATAR.length];
  const medida = { sm: "size-8 text-xs", md: "size-10 text-sm", lg: "size-14 text-lg" }[tamano];

  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full font-semibold ${color} ${medida}`}
      aria-hidden
    >
      {iniciales(nombre)}
    </span>
  );
}

// ───────────────────────── Cifra animada ─────────────────────────

/** Una cifra que cuenta hasta su valor la primera vez que aparece en pantalla. */
export function CifraAnimada({
  valor,
  formato = (n: number) => String(Math.round(n)),
}: {
  valor: number;
  formato?: (n: number) => string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const visible = useInView(ref, { once: true });
  const actual = useMotionValue(0);
  const texto = useTransform(actual, formato);

  useEffect(() => {
    if (!visible) return;
    const control = animate(actual, valor, { duration: 0.7, ease: [0.23, 1, 0.32, 1] });
    return () => control.stop();
  }, [visible, valor, actual]);

  return (
    <motion.span ref={ref} className="cifra">
      {texto}
    </motion.span>
  );
}

// ──────────────────────────── Medidor ────────────────────────────

/** Barra de uso (sucursales usadas de las permitidas, días transcurridos…). */
export function Medidor({ valor, maximo, tono = "neutro" }: { valor: number; maximo: number; tono?: Tono }) {
  const porcentaje = maximo > 0 ? Math.min(100, (valor / maximo) * 100) : 0;
  const color =
    tono === "alerta"
      ? "bg-cereza-600"
      : tono === "aviso"
        ? "bg-caramelo-500"
        : tono === "exito"
          ? "bg-pistacho-500"
          : "bg-chocolate-700";

  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-chocolate-100" role="presentation">
      <motion.div
        className={`h-full rounded-full ${color}`}
        initial={{ width: 0 }}
        animate={{ width: `${porcentaje}%` }}
        transition={{ duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
      />
    </div>
  );
}
