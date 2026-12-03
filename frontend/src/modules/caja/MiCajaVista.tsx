"use client";

import {
  ArrowDownToLine,
  Banknote,
  CircleEllipsis,
  Coins,
  CreditCard,
  Landmark,
  LockKeyhole,
  PiggyBank,
  ShoppingBag,
  UserRound,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { useState } from "react";
import { formatoHora, formatoSoles } from "@/shared/formato";
import { CifraAnimada } from "@/shared/ui/Elementos";
import { METODOS, type MetodoPago, type MovimientoCaja, type SesionCaja, textoMetodo } from "./api";
import styles from "./MiCajaVista.module.css";

const COLOR: Record<MetodoPago, string> = {
  EFECTIVO: "#176a4b",
  YAPE: "#8b3cba",
  PLIN: "#27c9d7",
  TARJETA: "#efb38e",
  TRANSFERENCIA: "#e5a846",
  OTRO: "#9aa5a0",
};

const FONDO: Record<MetodoPago, string> = {
  EFECTIVO: "#e3f4e9",
  YAPE: "#f5e9fb",
  PLIN: "#e5f9fa",
  TARJETA: "#fff0e7",
  TRANSFERENCIA: "#fff3df",
  OTRO: "#f0f2ee",
};

const TITULO: Record<MovimientoCaja["tipo"], string> = {
  COBRO: "Cobro",
  VUELTO: "Vuelto",
  RETIRO: "Retiro",
  ENTREGA: "Entrega",
  DEVOLUCION: "Devolución",
};

type Filtro = "TODOS" | "COBROS" | "VUELTOS" | "RETIROS";

function IconoMetodoCaja({ metodo, pequeno = false }: { metodo: MetodoPago; pequeno?: boolean }) {
  const Icono =
    metodo === "EFECTIVO"
      ? Banknote
      : metodo === "TARJETA"
        ? CreditCard
        : metodo === "TRANSFERENCIA"
          ? Landmark
          : CircleEllipsis;

  return (
    <span
      className={`${styles.iconoMetodo} ${pequeno ? styles.iconoMetodoPequeno : ""}`}
      style={{ backgroundColor: FONDO[metodo], color: COLOR[metodo] }}
      aria-hidden="true"
    >
      {metodo === "YAPE" ? (
        <Image src="/imagenes/pagos/yape-oficial.png" alt="" width={30} height={30} unoptimized />
      ) : metodo === "PLIN" ? (
        <Image src="/imagenes/pagos/plin-oficial.png" alt="" width={30} height={30} unoptimized />
      ) : (
        <Icono size={pequeno ? 19 : 22} strokeWidth={1.9} />
      )}
    </span>
  );
}

function ClocheDecorativa() {
  return (
    <svg className={styles.cloche} viewBox="0 0 184 138" fill="none" aria-hidden="true">
      <path d="M22 108h140M34 107V85c0-31 25-54 57-54s58 23 58 54v22M91 30v-7m-6 0a6 6 0 0 1 12 0" />
      <path d="M52 84c12-10 23-8 39-10 16-1 26-1 40 10M52 87v17h79V87M63 75c3 8 10 8 13 0 4 8 12 8 16 0 4 8 12 8 16 0 4 8 11 8 15 0M20 108c0 8 32 11 72 11s72-3 72-11M77 120v11h30v-11M65 132h54" />
      <path d="M7 57l13 8M20 41l10 12M45 29l5 13M162 57l13-8" />
    </svg>
  );
}

function DonutMetodos({ sesion }: { sesion: SesionCaja }) {
  const reducirMovimiento = useReducedMotion();
  const montos = METODOS.map(({ valor }) => ({
    metodo: valor,
    total: Math.max(0, sesion.porMetodo.find((dato) => dato.metodo === valor)?.cobros ?? 0)
      - Math.max(0, sesion.porMetodo.find((dato) => dato.metodo === valor)?.devoluciones ?? 0),
  })).filter((dato) => dato.total > 0);
  const total = montos.reduce((suma, dato) => suma + dato.total, 0);
  let porcentajeAcumulado = 0;
  const segmentos = montos.map((dato) => {
    const inicio = porcentajeAcumulado;
    porcentajeAcumulado += (dato.total / total) * 100;
    return `${COLOR[dato.metodo]} ${inicio}% ${porcentajeAcumulado}%`;
  });
  const fondo = total > 0 ? `conic-gradient(${segmentos.join(", ")})` : "conic-gradient(#e8ece8 0 100%)";

  return (
    <div className={styles.metodosInterior}>
      <motion.div
        className={styles.donut}
        style={{ background: fondo }}
        initial={reducirMovimiento ? false : { opacity: 0, scale: 0.86 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.23, 1, 0.32, 1] }}
        role="img"
        aria-label={`Distribución de cobros: ${montos.map((dato) => `${textoMetodo(dato.metodo)} ${formatoSoles(dato.total)}`).join(", ") || "sin cobros todavía"}`}
      >
        <span className={styles.donutCentro}>
          <span>Total</span>
          <strong>{formatoSoles(total)}</strong>
        </span>
      </motion.div>

      <div className={styles.leyenda}>
        {montos.length === 0 ? (
          <p className={styles.sinCobros}>Los cobros de esta sesión aparecerán aquí.</p>
        ) : (
          montos.map((dato) => (
            <div className={styles.metodoFila} key={dato.metodo}>
              <IconoMetodoCaja metodo={dato.metodo} />
              <span className={styles.metodoNombre}>{textoMetodo(dato.metodo)}</span>
              <strong className={styles.metodoMonto}>{formatoSoles(dato.total)}</strong>
              <span className={styles.metodoPorcentaje}>{Math.round((dato.total / total) * 100)}%</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function MiCajaVista({
  sesion,
  movimientos,
  puedeRetirar,
  alRetirar,
  alCerrar,
}: {
  sesion: SesionCaja;
  movimientos: MovimientoCaja[] | null;
  puedeRetirar: boolean;
  alRetirar: () => void;
  alCerrar: () => void;
}) {
  const [filtro, setFiltro] = useState<Filtro>("TODOS");
  const cobrado = sesion.porMetodo.reduce((total, dato) => total + dato.cobros - dato.devoluciones, 0);
  const visibles = [...(movimientos ?? [])]
    .reverse()
    .filter((movimiento) => {
      if (filtro === "COBROS") return movimiento.tipo === "COBRO" || movimiento.tipo === "DEVOLUCION";
      if (filtro === "VUELTOS") return movimiento.tipo === "VUELTO";
      if (filtro === "RETIROS") return movimiento.tipo === "RETIRO" || movimiento.tipo === "ENTREGA";
      return true;
    });

  return (
    <div className={styles.grid}>
      <div className={styles.columnaPrincipal}>
        <motion.section
          className={styles.resumen}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          aria-label="Resumen de la caja abierta"
        >
          <div className={styles.resumenEncabezado}>
            <span className={styles.resumenIcono}><Landmark size={26} strokeWidth={1.9} /></span>
            <div className={styles.resumenNombre}>
              <h2>{sesion.caja.nombre} · {sesion.sucursal.nombre}</h2>
              <p>Abierta a las {formatoHora(sesion.abiertaEn)} por {sesion.responsable.nombre}</p>
            </div>
            <span className={styles.estado}><span />Abierta</span>
          </div>
          <div className={styles.importePrincipal}>
            <p>Efectivo esperado en caja</p>
            <strong><CifraAnimada valor={sesion.efectivoEsperado} formato={formatoSoles} /></strong>
          </div>
          <ClocheDecorativa />
          <dl className={styles.metricas}>
            {[
              { titulo: "Fondo inicial", valor: formatoSoles(sesion.fondoInicial), Icono: PiggyBank, tono: "verde" },
              { titulo: "Ventas", valor: String(sesion.ventas), Icono: ShoppingBag, tono: "naranja" },
              { titulo: "Vuelto dado", valor: formatoSoles(sesion.vuelto), Icono: Coins, tono: "amarillo" },
              { titulo: "Retiros", valor: formatoSoles(sesion.retiros), Icono: ArrowDownToLine, tono: "azul" },
            ].map(({ titulo, valor, Icono, tono }) => (
              <div className={styles.metrica} key={titulo}>
                <span className={`${styles.metricaIcono} ${styles[tono]}`}><Icono size={21} strokeWidth={1.9} /></span>
                <span><dt>{titulo}</dt><dd>{valor}</dd></span>
              </div>
            ))}
          </dl>
        </motion.section>

        <section className={styles.movimientos} aria-labelledby="movimientos-titulo">
          <div className={styles.movimientosCabecera}>
            <div>
              <h2 id="movimientos-titulo">Movimientos de la sesión</h2>
              <p>{movimientos ? movimientos.length : "…"} movimientos · Total de la sesión: {formatoSoles(cobrado)}</p>
            </div>
            <div className={styles.filtros} role="tablist" aria-label="Filtrar movimientos">
              {([
                ["TODOS", "Todos"],
                ["COBROS", "Cobros"],
                ["VUELTOS", "Vueltos"],
                ["RETIROS", "Retiros"],
              ] as const).map(([valor, texto]) => (
                <button
                  key={valor}
                  type="button"
                  role="tab"
                  aria-selected={filtro === valor}
                  onClick={() => setFiltro(valor)}
                  className={filtro === valor ? styles.filtroActivo : ""}
                >
                  {texto}
                </button>
              ))}
            </div>
          </div>
          <div className={styles.movimientosTabla}>
            <div className={styles.movimientoColumnas} aria-hidden="true">
              <span>N.º</span><span>Movimiento</span><span>Detalle</span><span>Responsable</span><span>Monto</span>
            </div>
            {movimientos === null ? (
              <p className={styles.movimientoVacio}>Cargando movimientos…</p>
            ) : visibles.length === 0 ? (
              <p className={styles.movimientoVacio}>
                {movimientos.length === 0 ? "Aún no hay movimientos en esta sesión." : "No hay movimientos de este tipo."}
              </p>
            ) : (
              <ol>
                {visibles.map((movimiento) => {
                  const numero = movimientos.findIndex((dato) => dato.id === movimiento.id) + 1;
                  return (
                    <li className={styles.movimientoFila} key={movimiento.id}>
                      <span className={styles.numero}>{numero}</span>
                      <span className={styles.movimientoTipo}>
                        <IconoMetodoCaja metodo={movimiento.metodo} pequeno />
                        <span>
                          <strong>{TITULO[movimiento.tipo]} · {textoMetodo(movimiento.metodo)}</strong>
                          <small>{formatoHora(movimiento.creadoEn)}</small>
                        </span>
                      </span>
                      <span className={styles.detalle}>
                        {movimiento.motivo || (movimiento.ventaId ? "Venta registrada" : movimiento.receptor || "Movimiento de caja")}
                      </span>
                      <span className={styles.responsable}><UserRound size={17} /> {movimiento.responsable}</span>
                      <strong className={movimiento.importe < 0 ? styles.montoNegativo : styles.montoPositivo}>
                        {movimiento.importe > 0 && "+"}{formatoSoles(movimiento.importe)}
                      </strong>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </section>
      </div>

      <section className={styles.metodos} aria-labelledby="metodos-titulo">
        <div className={styles.metodosCabecera}>
          <h2 id="metodos-titulo">Cobrado por método</h2>
          <p>Total cobrado en la sesión: {formatoSoles(cobrado)}</p>
        </div>
        <DonutMetodos sesion={sesion} />
        <div className={styles.acciones}>
          {puedeRetirar && (
            <button type="button" className={styles.accionSecundaria} onClick={alRetirar}>
              <ArrowDownToLine size={22} /> Registrar retiro o entrega
            </button>
          )}
          <button type="button" className={styles.accionPrincipal} onClick={alCerrar}>
            <LockKeyhole size={22} /> Cerrar caja
          </button>
        </div>
      </section>
    </div>
  );
}
