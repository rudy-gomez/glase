"use client";

import {
  CalendarCheck,
  CalendarClock,
  CalendarX2,
  ChevronDown,
  ShieldCheck,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { FotoProducto } from "@/modules/catalogo/FotoProducto";
import { CifraAnimada } from "@/shared/ui/Elementos";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { formatoFecha } from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { useAccionRapida } from "@/shared/layout/accionRapida";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Casilla } from "@/shared/ui/Campos";
import { EstadoVacio, Filtros, ListaEsqueleto, Seccion } from "@/shared/ui/Elementos";
import { inventarioApi, type Lote } from "./api";
import { InsigniaLote } from "./Estados";

type Plazo = "3" | "7" | "14";

/** RF18 · Lotes vencidos (para dar de baja) y lotes que vencen pronto, ordenados por fecha. */
export function VistaVencimientos() {
  const { ubicacion, puede } = useSesion();
  const accion = useAccionRapida();
  const avisar = useAvisos();
  const [plazo, setPlazo] = useState<Plazo>("7");
  const [seleccion, setSeleccion] = useState<Set<string>>(new Set());
  const [dandoDeBaja, setDandoDeBaja] = useState(false);
  const [version, setVersion] = useState(0);

  const ubicacionId = ubicacion?.id;
  const vencidos = useConsulta(
    ubicacionId ? () => inventarioApi.lotes({ ubicacionId, vencimiento: "VENCIDOS" }) : null,
    [ubicacionId, version, accion?.version],
  );
  const porVencer = useConsulta(
    ubicacionId
      ? () => inventarioApi.lotes({ ubicacionId, vencimiento: "POR_VENCER", dias: Number(plazo) })
      : null,
    [ubicacionId, plazo, version, accion?.version],
  );

  const puedeBaja = puede("inventario.merma");
  const listaVencidos = vencidos.datos?.datos ?? [];
  const todos = listaVencidos.length > 0 && seleccion.size === listaVencidos.length;

  function alternar(id: string) {
    const nueva = new Set(seleccion);
    if (nueva.has(id)) nueva.delete(id);
    else nueva.add(id);
    setSeleccion(nueva);
  }

  /** Cada baja es su propia operación en el servidor; se informa cuántas salieron bien. */
  async function darDeBaja(lotes: Lote[]) {
    setDandoDeBaja(true);
    let correctas = 0;
    let error: string | null = null;

    for (const lote of lotes) {
      try {
        await inventarioApi.bajaLote(lote.id, "Producto vencido");
        correctas++;
      } catch (err) {
        error = err instanceof ErrorApi ? err.message : "No se pudo dar de baja.";
      }
    }

    if (correctas > 0) avisar(`${correctas} ${correctas === 1 ? "lote dado" : "lotes dados"} de baja`);
    if (error) avisar(error, "error");

    setSeleccion(new Set());
    setVersion((v) => v + 1);
    setDandoDeBaja(false);
  }

  const listaPorVencer = porVencer.datos?.datos ?? [];
  const hoy = listaPorVencer.filter((l) => l.diasParaVencer === 0);
  const proximos = listaPorVencer.filter((l) => l.diasParaVencer !== 0);

  const tarjetas = [
    {
      texto: "Vencidos",
      detalle: "Fuera de venta",
      valor: vencidos.datos ? listaVencidos.length : undefined,
      icono: CalendarX2,
      estilo: "bg-cereza-100 text-cereza-700",
      fondo: "bg-cereza-50/80",
    },
    {
      texto: "Vencen hoy",
      detalle: "Véndelos primero",
      valor: porVencer.datos ? hoy.length : undefined,
      icono: TriangleAlert,
      estilo: "bg-caramelo-100 text-caramelo-700",
      fondo: "bg-caramelo-100/40",
    },
    {
      texto: `Próximos ${plazo} días`,
      detalle: "Lotes por vencer",
      valor: porVencer.datos ? proximos.length : undefined,
      icono: ShieldCheck,
      estilo: "bg-pistacho-100 text-pistacho-700",
      fondo: "bg-pistacho-100/40",
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-2.5 sm:grid-cols-3 lg:gap-3">
        {tarjetas.map((t, i) => (
          <motion.div
            key={t.texto}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: i * 0.06 }}
            className={`tarjeta flex items-center gap-3 p-4 ${t.fondo}`}
          >
            <span className={`grid size-12 shrink-0 place-items-center rounded-2xl ${t.estilo}`}>
              <t.icono className="size-5" />
            </span>
            <div>
              <p className="text-[13px] font-semibold text-chocolate-700">{t.texto}</p>
              <p className="cifra font-display text-[28px] leading-tight font-semibold">
                {t.valor === undefined ? "—" : <CifraAnimada valor={t.valor} />}
              </p>
              <p className="text-[11px] text-chocolate-500">{t.detalle}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* ─────────────── Vencidos ─────────────── */}
      <Grupo
        titulo="Vencidos"
        detalle="Ya no cuentan como disponibles. Dalos de baja para cerrar su historial."
        cantidad={listaVencidos.length}
        tono="alerta"
        accion={
          puedeBaja &&
          listaVencidos.length > 1 && (
            <Boton
              variante="fantasma"
              tamano="sm"
              onClick={() => setSeleccion(todos ? new Set() : new Set(listaVencidos.map((l) => l.id)))}
            >
              {todos ? "Quitar selección" : "Seleccionar todos"}
            </Boton>
          )
        }
      >
        {!vencidos.datos ? (
          <ListaEsqueleto filas={2} />
        ) : listaVencidos.length === 0 ? (
          <EstadoVacio
            compacto
            icono={<CalendarCheck />}
            titulo="Nada vencido"
            texto="No hay lotes vencidos en esta ubicación."
          />
        ) : (
          <ul className="divide-y divide-chocolate-100">
            {listaVencidos.map((lote, i) => (
              <FilaLote
                key={lote.id}
                lote={lote}
                orden={i}
                inicio={
                  puedeBaja && (
                    <Casilla
                      marcada={seleccion.has(lote.id)}
                      alCambiar={() => alternar(lote.id)}
                      etiqueta={`Seleccionar ${lote.producto}`}
                    />
                  )
                }
                fecha={
                  <span className="text-sm text-cereza-700">
                    Venció: {lote.vencimiento && formatoFecha(lote.vencimiento)}
                  </span>
                }
              >
                {puedeBaja && (
                  <Boton
                    variante="peligro"
                    tamano="sm"
                    icono={<Trash2 className="size-4" />}
                    onClick={() => darDeBaja([lote])}
                    disabled={dandoDeBaja}
                  >
                    Baja
                  </Boton>
                )}
              </FilaLote>
            ))}
          </ul>
        )}

        <AnimatePresence>
          {seleccion.size > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="flex items-center justify-between gap-3 border-t border-chocolate-100 bg-cereza-50 px-5 py-3">
                <p className="text-sm font-medium text-cereza-800">
                  {seleccion.size} {seleccion.size === 1 ? "lote seleccionado" : "lotes seleccionados"}
                </p>
                <Boton
                  variante="principal"
                  tamano="sm"
                  cargando={dandoDeBaja}
                  onClick={() => darDeBaja(listaVencidos.filter((l) => seleccion.has(l.id)))}
                >
                  Dar de baja
                </Boton>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Grupo>

      {/* ─────────────── Vence hoy ─────────────── */}
      {hoy.length > 0 && (
        <Grupo titulo="Vence hoy" detalle="Véndelos primero." cantidad={hoy.length} tono="aviso">
          <ul className="divide-y divide-chocolate-100">
            {hoy.map((lote, i) => (
              <FilaLote
                key={lote.id}
                lote={lote}
                orden={i}
                fecha={<span className="text-sm font-semibold text-caramelo-700">Vence: hoy</span>}
              >
                <InsigniaLote estado={lote.estado} dias={lote.diasParaVencer} />
              </FilaLote>
            ))}
          </ul>
        </Grupo>
      )}

      {/* ─────────────── Próximos ─────────────── */}
      <Grupo
        titulo="Por vencer"
        detalle="Se venden primero: el sistema descuenta el lote más próximo."
        cantidad={proximos.length}
        tono="exito"
        accion={
          <Filtros
            id="plazo"
            etiqueta="Plazo"
            valor={plazo}
            alCambiar={setPlazo}
            opciones={[
              { valor: "3", texto: "3 días" },
              { valor: "7", texto: "7" },
              { valor: "14", texto: "14" },
            ]}
          />
        }
      >
        {!porVencer.datos ? (
          <ListaEsqueleto filas={3} />
        ) : proximos.length === 0 ? (
          <EstadoVacio
            compacto
            icono={<CalendarCheck />}
            titulo="Nada por vencer"
            texto={`Ningún lote vence en los próximos ${plazo} días.`}
          />
        ) : (
          <ul className="divide-y divide-chocolate-100">
            {proximos.map((lote, i) => (
              <FilaLote
                key={lote.id}
                lote={lote}
                orden={i}
                fecha={
                  <span className="text-sm text-chocolate-600">
                    Vence: {lote.vencimiento && formatoFecha(lote.vencimiento)}
                  </span>
                }
              >
                <InsigniaLote estado={lote.estado} dias={lote.diasParaVencer} />
              </FilaLote>
            ))}
          </ul>
        )}
      </Grupo>
    </div>
  );
}

const TONOS_GRUPO = {
  alerta: { cabecera: "bg-cereza-50 text-cereza-800", icono: CalendarX2 },
  aviso: { cabecera: "bg-caramelo-100/60 text-caramelo-700", icono: TriangleAlert },
  exito: { cabecera: "bg-pistacho-100/50 text-pistacho-700", icono: CalendarClock },
};

/** Bloque con cabecera de color y su lista de lotes. */
function Grupo({
  titulo,
  detalle,
  cantidad,
  tono,
  accion,
  children,
}: {
  titulo: string;
  detalle: string;
  cantidad: number;
  tono: keyof typeof TONOS_GRUPO;
  accion?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { cabecera, icono: Icono } = TONOS_GRUPO[tono];
  const [abierto, setAbierto] = useState(true);
  const reducir = useReducedMotion();
  return (
    <section className="tarjeta overflow-hidden">
      <header className={`flex flex-wrap items-center gap-3 px-5 py-3 ${cabecera}`}>
        <h2 className="flex min-w-0 flex-1 font-sans">
          <button
            type="button"
            aria-expanded={abierto}
            onClick={() => setAbierto((a) => !a)}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left"
          >
            <Icono className="size-5 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block text-base font-semibold">
                {titulo}{" "}
                <span className="font-normal opacity-75">
                  · {cantidad} {cantidad === 1 ? "lote" : "lotes"}
                </span>
              </span>
              <span className="block text-xs opacity-80">{detalle}</span>
            </span>
            <motion.span
              animate={{ rotate: abierto ? 0 : -90 }}
              transition={{ type: "spring", duration: 0.35, bounce: 0.2 }}
              className="grid size-8 shrink-0 place-items-center rounded-full bg-white/60"
            >
              <ChevronDown className="size-4" />
            </motion.span>
          </button>
        </h2>
        {abierto && accion}
      </header>
      <AnimatePresence initial={false}>
        {abierto && (
          <motion.div
            key="contenido"
            initial={reducir ? false : { height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={reducir ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{
              height: { type: "spring", duration: 0.45, bounce: 0.08 },
              opacity: { duration: 0.2 },
            }}
            className="overflow-hidden"
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

/** Fila de un lote: foto, producto, lote, fecha, cantidad y acciones. */
function FilaLote({
  lote,
  orden,
  inicio,
  fecha,
  children,
}: {
  lote: Lote;
  orden: number;
  inicio?: React.ReactNode;
  fecha: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <motion.li
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: Math.min(orden, 8) * 0.03 }}
      className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-harina/70"
    >
      {inicio}
      <FotoProducto productoId={lote.productoId} tieneFoto categoria="" className="size-12 shadow-sm" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{lote.producto}</p>
        <p className="text-xs text-chocolate-500">Lote: {lote.codigo ?? lote.id.slice(0, 6).toUpperCase()}</p>
      </div>
      <div className="hidden w-36 sm:block">{fecha}</div>
      <p className="cifra w-16 text-right">
        <span className="font-display text-xl font-semibold">{lote.cantidad}</span>{" "}
        <span className="text-xs text-chocolate-500">und.</span>
      </p>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </motion.li>
  );
}
