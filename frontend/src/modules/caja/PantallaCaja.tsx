"use client";

import { Check, Info, Landmark, Lock, PlayCircle, Plus, UsersRound, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { formatoFechaHora, formatoHora, formatoSoles } from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { sonarExito } from "@/shared/sonidos";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Campo, Selector } from "@/shared/ui/Campos";
import {
  Avatar,
  EstadoVacio,
  Insignia,
  ListaEsqueleto,
  Paginacion,
  Pestanas,
  Seccion,
  tabla,
} from "@/shared/ui/Elementos";
import { Panel } from "@/shared/ui/Panel";
import { plataformaApi } from "../plataforma/api";
import { CajaEnOtraSucursal } from "./CajaEnOtraSucursal";
import { MiCajaVista } from "./MiCajaVista";
import { SesionesNegocio } from "./SesionesNegocio";
import styles from "./MiCajaVista.module.css";
import { type Caja, cajaApi, type SesionCaja } from "./api";

type Vista = "caja" | "historial";

/** Lee un importe escrito con coma o punto: "12,50" → 12.5. */
const leerImporte = (texto: string) => Number(texto.replace(",", "."));

/** RF08, RF11 y RF12 · Abrir caja con fondo, retirar efectivo y cerrar con arqueo. */
export function PantallaCaja() {
  const { usuario, puede, sucursalId } = useSesion();
  const [vista, setVista] = useState<Vista>("caja");
  const [version, setVersion] = useState(0);
  const actual = useConsulta(() => cajaApi.sesionActual(), [version]);
  const refrescar = () => setVersion((v) => v + 1);

  return (
    <div className={styles.pagina}>
      <header className={styles.cabecera}>
        <h1>Caja</h1>
        <p>
          Abre, gestiona y cierra la caja de tu negocio, controlando el efectivo y los medios de cobro de la
          sesión.
        </p>
      </header>

      <div className={styles.pestanas} role="tablist" aria-label="Vistas de caja">
        <button type="button" role="tab" aria-selected={vista === "caja"} onClick={() => setVista("caja")}>
          Mi caja
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={vista === "historial"}
          onClick={() => setVista("historial")}
        >
          {usuario?.rol === "ADMIN" ? "Sesiones del negocio" : "Mis sesiones"}
        </button>
      </div>

      <div>
        {vista === "historial" ? (
          <SesionesNegocio version={version} />
        ) : !actual.datos ? (
          <ListaEsqueleto filas={3} />
        ) : !sucursalId ? (
          <EstadoVacio
            icono={<Landmark />}
            titulo="Elige una tienda arriba"
            texto="Las cajas están en las tiendas. Un almacén no tiene caja."
          />
        ) : actual.datos.sesion && actual.datos.sesion.sucursal.id !== sucursalId ? (
          <CajaEnOtraSucursal
            sesion={actual.datos.sesion}
            accion="Ve a esa sucursal para cobrar, retirar o cerrar tu caja."
          />
        ) : actual.datos.sesion ? (
          <SesionAbierta
            sesion={actual.datos.sesion}
            puedeRetirar={puede("caja.retirar")}
            alCambiar={refrescar}
          />
        ) : (
          <AbrirCaja
            key={sucursalId}
            sucursalId={sucursalId}
            esAdmin={usuario?.rol === "ADMIN"}
            alAbrir={refrescar}
          />
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────── Abrir caja ───────────────────────────────

const FONDOS_RAPIDOS = [0, 50, 100, 200];

/** Minutos u horas desde que abrió: "hace 25 min", "hace 2 h". */
function haceCuanto(desde: string) {
  const minutos = Math.max(0, Math.round((Date.now() - Date.parse(desde)) / 60_000));
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return resto ? `hace ${horas} h ${resto} min` : `hace ${horas} h`;
}

/**
 * Empezar el turno es abrir la caja: queda registrado quién atiende y desde qué hora.
 * Las cajas ocupadas muestran quién las tiene, así nadie intenta abrirlas otra vez.
 */
function AbrirCaja({
  sucursalId,
  esAdmin,
  alAbrir,
}: {
  sucursalId: string;
  esAdmin: boolean;
  alAbrir: () => void;
}) {
  const { usuario, ubicacion } = useSesion();
  const avisar = useAvisos();
  const [version, setVersion] = useState(0);
  // Solo las cajas de la sucursal elegida arriba.
  const cajas = useConsulta(() => cajaApi.cajas(sucursalId), [sucursalId, version]);
  const [elegida, setElegida] = useState<string | null>(null);
  const [fondo, setFondo] = useState("100");
  const [error, setError] = useState<string>();
  const [enviando, setEnviando] = useState(false);
  const [nueva, setNueva] = useState(false);

  // Se actualiza solo cada 30 s para ver quién abre o cierra su caja.
  useEffect(() => {
    const intervalo = setInterval(() => setVersion((v) => v + 1), 30_000);
    return () => clearInterval(intervalo);
  }, []);

  const todas = cajas.datos?.datos ?? [];
  const libres = todas.filter((caja) => caja.activa && !caja.sesionAbierta);
  const ocupadas = todas.filter((caja) => caja.sesionAbierta);
  const seleccion = libres.some((c) => c.id === elegida) ? elegida : (libres[0]?.id ?? null);
  const cajaElegida = libres.find((c) => c.id === seleccion);

  async function abrir() {
    if (!seleccion) return;
    setEnviando(true);
    setError(undefined);
    try {
      await cajaApi.abrir(seleccion, leerImporte(fondo));
      sonarExito();
      avisar("Caja abierta. ¡Buen turno!");
      alAbrir();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : "No se pudo abrir la caja.");
      setVersion((v) => v + 1);
    } finally {
      setEnviando(false);
    }
  }

  if (!cajas.datos) return <ListaEsqueleto filas={3} />;

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section className="overflow-hidden rounded-[28px] bg-superficie shadow-[0_18px_40px_-30px_rgb(60_30_10/0.5)] ring-1 ring-chocolate-100">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-chocolate-100 bg-gradient-to-r from-cereza-50 to-transparent px-6 py-5">
          <div className="flex items-center gap-3.5">
            <span className="grid size-12 place-items-center rounded-2xl bg-cereza-500 text-white shadow-[0_10px_22px_-12px_rgb(210_106_50/0.95)]">
              <PlayCircle className="size-6" />
            </span>
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-[-0.02em]">Empieza tu turno</h2>
              <p className="text-sm text-chocolate-600">
                Abre una caja libre: así queda registrado que <strong>{usuario?.nombre.split(" ")[0]}</strong>{" "}
                atiende desde ahora.
              </p>
            </div>
          </div>
          {esAdmin && (
            <Boton
              variante="secundario"
              tamano="sm"
              icono={<Plus className="size-4" />}
              onClick={() => setNueva(true)}
            >
              Nueva caja
            </Boton>
          )}
        </header>

        <div className="flex flex-col gap-7 p-6">
          {/* Paso 1 */}
          <div>
            <h3 className="mb-3 flex items-center gap-2 font-sans text-sm font-semibold text-chocolate-800">
              <span className="cifra grid size-6 place-items-center rounded-full bg-hoja-800 text-xs text-white">
                1
              </span>
              Elige tu caja
            </h3>
            {todas.length === 0 ? (
              <EstadoVacio
                compacto
                icono={<Landmark />}
                titulo={`Aún no hay cajas en ${ubicacion?.nombre ?? "esta sucursal"}`}
                texto={
                  esAdmin
                    ? "Registra la primera caja de esta sucursal."
                    : "Pide al administrador que registre una caja."
                }
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {todas.map((caja) => {
                  const libre = caja.activa && !caja.sesionAbierta;
                  const activa = libre && caja.id === seleccion;
                  return (
                    <button
                      key={caja.id}
                      type="button"
                      disabled={!libre}
                      onClick={() => setElegida(caja.id)}
                      aria-pressed={activa}
                      className={`presionable relative flex min-h-28 flex-col items-start rounded-2xl p-4 text-left ring-1 transition-shadow ring-inset disabled:cursor-not-allowed ${
                        activa
                          ? "bg-cereza-50 ring-2 ring-cereza-500"
                          : libre
                            ? "bg-superficie ring-chocolate-200 hover:bg-harina"
                            : "bg-harina ring-chocolate-100"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="flex items-center gap-2 font-semibold">
                          <Landmark
                            className={`size-4 ${activa ? "text-cereza-600" : "text-chocolate-400"}`}
                          />
                          {caja.nombre}
                        </span>
                        {activa && (
                          <span className="grid size-5 place-items-center rounded-full bg-cereza-500 text-white">
                            <Check className="size-3.5" />
                          </span>
                        )}
                      </div>
                      <span className="mt-0.5 text-sm text-chocolate-500">{caja.sucursal.nombre}</span>
                      <span className="mt-auto pt-3">
                        {caja.sesionAbierta ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-caramelo-700">
                            <Lock className="size-3.5" />
                            {caja.sesionAbierta.responsable} · desde{" "}
                            {formatoHora(caja.sesionAbierta.abiertaEn)}
                          </span>
                        ) : !caja.activa ? (
                          <Insignia>Desactivada</Insignia>
                        ) : (
                          <Insignia tono="exito" punto>
                            Libre
                          </Insignia>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            {todas.length > 0 && libres.length === 0 && (
              <p className="mt-3 rounded-xl bg-caramelo-100 px-4 py-3 text-sm text-caramelo-700">
                Todas las cajas están siendo atendidas. Espera a que alguien cierre la suya.
              </p>
            )}
          </div>

          {/* Paso 2 */}
          <div className={libres.length === 0 ? "pointer-events-none opacity-50" : ""}>
            <h3 className="mb-1 flex items-center gap-2 font-sans text-sm font-semibold text-chocolate-800">
              <span className="cifra grid size-6 place-items-center rounded-full bg-hoja-800 text-xs text-white">
                2
              </span>
              ¿Con cuánto efectivo empiezas?
            </h3>
            <p className="mb-3 pl-8 text-[13px] text-chocolate-500">
              El fondo es el sencillo para dar vuelto.
            </p>
            <div className="grid gap-3 sm:grid-cols-[minmax(0,220px)_1fr] sm:items-start">
              <Campo
                etiqueta="Fondo en efectivo"
                prefijo="S/"
                inputMode="decimal"
                value={fondo}
                onChange={(e) => setFondo(e.target.value)}
                error={error}
              />
              <div className="flex flex-wrap gap-2 sm:pt-7">
                {FONDOS_RAPIDOS.map((monto) => (
                  <button
                    key={monto}
                    type="button"
                    onClick={() => setFondo(String(monto))}
                    className={`presionable cifra h-10 rounded-full px-4 text-sm font-semibold ring-1 transition-colors ring-inset ${
                      leerImporte(fondo) === monto
                        ? "bg-hoja-800 text-crema ring-hoja-800"
                        : "ring-chocolate-200 hover:bg-harina"
                    }`}
                  >
                    {monto === 0 ? "Sin fondo" : formatoSoles(monto)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Boton
            ancho
            tamano="lg"
            cargando={enviando}
            disabled={!seleccion}
            onClick={abrir}
            icono={<Wallet className="size-5" />}
          >
            {cajaElegida ? `Abrir ${cajaElegida.nombre} y empezar mi turno` : "Abrir caja"}
          </Boton>
        </div>
      </section>

      <QuienAtiende ocupadas={ocupadas} />

      {esAdmin && (
        <NuevaCaja
          sucursalId={sucursalId}
          abierto={nueva}
          alCerrar={() => setNueva(false)}
          alGuardar={() => {
            setNueva(false);
            setVersion((v) => v + 1);
            avisar("Caja registrada.");
          }}
        />
      )}
    </div>
  );
}

/** Quién está atendiendo ahora en las cajas de tu sucursal. */
function QuienAtiende({ ocupadas }: { ocupadas: Caja[] }) {
  return (
    <aside className="rounded-[28px] bg-superficie p-5 ring-1 ring-chocolate-100">
      <h3 className="flex items-center gap-2 font-sans text-base font-semibold">
        <span className="relative flex size-2.5">
          {ocupadas.length > 0 && (
            <span className="absolute inset-0 animate-ping rounded-full bg-pistacho-500 opacity-60" />
          )}
          <span
            className={`relative size-2.5 rounded-full ${ocupadas.length ? "bg-pistacho-500" : "bg-chocolate-300"}`}
          />
        </span>
        Atendiendo ahora
      </h3>
      {ocupadas.length === 0 ? (
        <div className="mt-4 flex flex-col items-center rounded-2xl bg-harina px-4 py-7 text-center">
          <span className="mb-2 grid size-11 place-items-center rounded-2xl bg-superficie text-chocolate-400">
            <UsersRound className="size-5" />
          </span>
          <p className="text-sm font-semibold">Nadie está atendiendo</p>
          <p className="mt-0.5 text-[13px] text-chocolate-500">Sé el primero en abrir caja hoy.</p>
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-2.5">
          {ocupadas.map((caja) => (
            <li
              key={caja.id}
              className="flex items-center gap-3 rounded-2xl bg-pistacho-100/50 p-3 ring-1 ring-pistacho-100"
            >
              <Avatar nombre={caja.sesionAbierta!.responsable} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{caja.sesionAbierta!.responsable}</p>
                <p className="truncate text-[13px] text-chocolate-600">
                  {caja.nombre} · {caja.sucursal.nombre}
                </p>
              </div>
              <div className="text-right">
                <p className="cifra text-sm font-semibold">{formatoHora(caja.sesionAbierta!.abiertaEn)}</p>
                <p className="text-[11px] text-chocolate-500">{haceCuanto(caja.sesionAbierta!.abiertaEn)}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 flex gap-2 text-xs leading-relaxed text-chocolate-500">
        <Info className="mt-px size-3.5 shrink-0" />
        Tu turno empieza al abrir la caja y termina al cerrarla. No hace falta programarlo.
      </p>
    </aside>
  );
}

function NuevaCaja({
  sucursalId: sucursalInicial,
  abierto,
  alCerrar,
  alGuardar,
}: {
  sucursalId: string;
  abierto: boolean;
  alCerrar: () => void;
  alGuardar: () => void;
}) {
  const sucursales = useConsulta(
    () => (abierto ? plataformaApi.sucursales() : Promise.resolve(null)),
    [abierto],
  );
  // Por defecto, la sucursal elegida arriba.
  const [sucursalId, setSucursalId] = useState(sucursalInicial);
  const [nombre, setNombre] = useState("Caja 1");
  const [error, setError] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  const opciones = (sucursales.datos?.datos ?? [])
    .filter((sucursal) => sucursal.activa)
    .map((sucursal) => ({ valor: sucursal.id, texto: sucursal.nombre }));

  async function guardar() {
    setEnviando(true);
    setError(undefined);
    try {
      await cajaApi.registrarCaja(sucursalId || opciones[0]!.valor, nombre);
      alGuardar();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : "No se pudo registrar la caja.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Panel
      abierto={abierto}
      alCerrar={alCerrar}
      titulo="Nueva caja"
      subtitulo="Un punto de cobro dentro de una sucursal."
      pie={
        <Boton
          ancho
          cargando={enviando}
          disabled={!opciones.length || nombre.trim().length < 2}
          onClick={guardar}
        >
          Registrar caja
        </Boton>
      }
    >
      <div className="flex flex-col gap-4">
        <Selector
          etiqueta="Sucursal"
          opciones={opciones}
          value={sucursalId || opciones[0]?.valor || ""}
          onChange={(e) => setSucursalId(e.target.value)}
        />
        <Campo
          etiqueta="Nombre"
          value={nombre}
          maxLength={40}
          onChange={(e) => setNombre(e.target.value)}
          error={error}
        />
      </div>
    </Panel>
  );
}

// ─────────────────────────────── Sesión abierta ───────────────────────────────

/** Quiénes más tienen su caja abierta ahora (tus compañeros de sucursal; el administrador ve todo). */
function EnTurnoAhora({ sesion }: { sesion: SesionCaja }) {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const intervalo = setInterval(() => setVersion((v) => v + 1), 30_000);
    return () => clearInterval(intervalo);
  }, []);
  // Compañeros de la misma sucursal que la caja abierta.
  const cajas = useConsulta(() => cajaApi.cajas(sesion.sucursal.id), [sesion.sucursal.id, version]);
  if (!cajas.datos) return null;

  const abiertas = cajas.datos.datos
    .filter((caja) => caja.sesionAbierta)
    .sort((a, b) => (a.id === sesion.caja.id ? -1 : b.id === sesion.caja.id ? 1 : 0));
  const otros = abiertas.filter((caja) => caja.id !== sesion.caja.id);

  return (
    <section className="mb-4 flex flex-wrap items-center gap-2.5 rounded-2xl bg-superficie px-4 py-3 ring-1 ring-chocolate-100">
      <span className="flex items-center gap-2 text-sm font-semibold text-chocolate-800">
        <span className="relative flex size-2.5">
          <span className="absolute inset-0 animate-ping rounded-full bg-pistacho-500 opacity-60" />
          <span className="relative size-2.5 rounded-full bg-pistacho-500" />
        </span>
        Atendiendo ahora
      </span>
      {abiertas.map((caja) => {
        const tuya = caja.id === sesion.caja.id;
        return (
          <span
            key={caja.id}
            className={`flex w-full items-center gap-2 rounded-2xl py-1 pr-3 pl-1 text-[13px] ring-1 ring-inset sm:inline-flex sm:w-auto sm:rounded-full ${
              tuya ? "bg-cereza-50 ring-cereza-200" : "bg-pistacho-100/60 ring-pistacho-100"
            }`}
          >
            <Avatar nombre={caja.sesionAbierta!.responsable} tamano="sm" />
            <span className="shrink-0 font-semibold">{tuya ? "Tú" : caja.sesionAbierta!.responsable}</span>
            <span className="min-w-0 truncate text-chocolate-500">
              {caja.nombre} · {caja.sucursal.nombre} · desde {formatoHora(caja.sesionAbierta!.abiertaEn)}
            </span>
          </span>
        );
      })}
      {otros.length === 0 && (
        <span className="text-[13px] text-chocolate-500">
          Nadie más tiene su caja abierta en {sesion.sucursal.nombre} ahora.
        </span>
      )}
    </section>
  );
}

function SesionAbierta({
  sesion,
  puedeRetirar,
  alCambiar,
}: {
  sesion: SesionCaja;
  puedeRetirar: boolean;
  alCambiar: () => void;
}) {
  const [accion, setAccion] = useState<"retiro" | "cierre" | null>(null);
  const detalle = useConsulta(() => cajaApi.detalle(sesion.id), [sesion]);
  return (
    <>
      <EnTurnoAhora sesion={sesion} />
      <MiCajaVista
        sesion={sesion}
        movimientos={detalle.datos?.movimientos ?? null}
        puedeRetirar={puedeRetirar}
        alRetirar={() => setAccion("retiro")}
        alCerrar={() => setAccion("cierre")}
      />
      <Retiro
        abierto={accion === "retiro"}
        sesion={sesion}
        alCerrar={() => setAccion(null)}
        alGuardar={() => {
          setAccion(null);
          alCambiar();
        }}
      />
      <Cierre
        abierto={accion === "cierre"}
        sesion={sesion}
        alCerrar={() => setAccion(null)}
        alGuardar={() => {
          setAccion(null);
          alCambiar();
        }}
      />
    </>
  );
}

function Retiro({
  abierto,
  sesion,
  alCerrar,
  alGuardar,
}: {
  abierto: boolean;
  sesion: SesionCaja;
  alCerrar: () => void;
  alGuardar: () => void;
}) {
  const avisar = useAvisos();
  const [tipo, setTipo] = useState<"RETIRO" | "ENTREGA">("RETIRO");
  const [importe, setImporte] = useState("");
  const [receptor, setReceptor] = useState("");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  async function guardar() {
    setEnviando(true);
    setError(undefined);
    try {
      await cajaApi.retirar(sesion.id, { tipo, importe: leerImporte(importe), receptor, motivo });
      avisar(tipo === "RETIRO" ? "Retiro registrado." : "Entrega registrada.");
      setImporte("");
      setReceptor("");
      setMotivo("");
      alGuardar();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : "No se pudo registrar.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Panel
      abierto={abierto}
      alCerrar={alCerrar}
      titulo="Retiro o entrega de efectivo"
      subtitulo={`En caja hay ${formatoSoles(sesion.efectivoEsperado)} en efectivo.`}
      pie={
        <Boton
          ancho
          cargando={enviando}
          onClick={guardar}
          disabled={!importe || receptor.trim().length < 3 || motivo.trim().length < 3}
        >
          Registrar
        </Boton>
      }
    >
      <div className="flex flex-col gap-4">
        <Pestanas
          id="tipo-retiro"
          valor={tipo}
          alCambiar={setTipo}
          opciones={[
            { valor: "RETIRO", texto: "Retiro" },
            { valor: "ENTREGA", texto: "Entrega" },
          ]}
        />
        <Campo
          etiqueta="Importe"
          prefijo="S/"
          inputMode="decimal"
          value={importe}
          onChange={(e) => setImporte(e.target.value)}
        />
        <Campo
          etiqueta="¿Quién lo recibe?"
          value={receptor}
          maxLength={80}
          onChange={(e) => setReceptor(e.target.value)}
        />
        <Campo
          etiqueta="Motivo"
          placeholder="Depósito al banco, pago a proveedor…"
          value={motivo}
          maxLength={120}
          onChange={(e) => setMotivo(e.target.value)}
          error={error}
        />
      </div>
    </Panel>
  );
}

function Cierre({
  abierto,
  sesion,
  alCerrar,
  alGuardar,
}: {
  abierto: boolean;
  sesion: SesionCaja;
  alCerrar: () => void;
  alGuardar: () => void;
}) {
  const avisar = useAvisos();
  const [contado, setContado] = useState("");
  const [error, setError] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  const valor = leerImporte(contado);
  const diferencia =
    contado === "" || Number.isNaN(valor) ? null : Math.round((valor - sesion.efectivoEsperado) * 100) / 100;

  async function cerrar() {
    setEnviando(true);
    setError(undefined);
    try {
      const cerrada = await cajaApi.cerrar(sesion.id, valor);
      const d = cerrada.diferencia ?? 0;
      avisar(
        d === 0
          ? "Caja cerrada y cuadrada."
          : `Caja cerrada con ${d > 0 ? "sobrante" : "faltante"} de ${formatoSoles(Math.abs(d))}.`,
      );
      setContado("");
      alGuardar();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : "No se pudo cerrar la caja.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Panel
      abierto={abierto}
      alCerrar={alCerrar}
      titulo="Cerrar caja"
      subtitulo="Cuenta el efectivo del cajón e ingresa el total."
      pie={
        <Boton variante="oscuro" ancho cargando={enviando} disabled={diferencia === null} onClick={cerrar}>
          Cerrar caja
        </Boton>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="rounded-2xl bg-harina p-4">
          <p className="text-sm text-chocolate-500">Efectivo esperado</p>
          <p className="cifra font-display text-3xl font-bold">{formatoSoles(sesion.efectivoEsperado)}</p>
        </div>
        <Campo
          etiqueta="Efectivo contado"
          prefijo="S/"
          inputMode="decimal"
          autoFocus
          value={contado}
          onChange={(e) => setContado(e.target.value)}
          error={error}
        />
        {diferencia !== null && (
          <div className="flex items-center justify-between">
            <span className="font-semibold">Diferencia</span>
            {diferencia === 0 ? (
              <Insignia tono="exito">Cuadra exacto</Insignia>
            ) : (
              <Insignia tono={diferencia > 0 ? "info" : "alerta"}>
                {diferencia > 0 ? "Sobran" : "Faltan"} {formatoSoles(Math.abs(diferencia))}
              </Insignia>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}
