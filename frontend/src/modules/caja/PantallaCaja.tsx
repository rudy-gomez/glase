"use client";

import { ArrowDownToLine, Landmark, LockKeyhole, Plus, Wallet } from "lucide-react";
import { useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { formatoFechaHora, formatoHora, formatoSoles } from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Campo, Selector } from "@/shared/ui/Campos";
import {
  CifraAnimada,
  Encabezado,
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
import { cajaApi, type MovimientoCaja, type SesionCaja, textoMetodo } from "./api";

type Vista = "caja" | "historial";

const TIPO_MOVIMIENTO: Record<MovimientoCaja["tipo"], string> = {
  COBRO: "Cobro",
  VUELTO: "Vuelto",
  RETIRO: "Retiro",
  ENTREGA: "Entrega",
  DEVOLUCION: "Devolución",
};

/** Lee un importe escrito con coma o punto: "12,50" → 12.5. */
const leerImporte = (texto: string) => Number(texto.replace(",", "."));

/** RF08, RF11 y RF12 · Abrir caja con fondo, retirar efectivo y cerrar con arqueo. */
export function PantallaCaja() {
  const { usuario, puede } = useSesion();
  const [vista, setVista] = useState<Vista>("caja");
  const [version, setVersion] = useState(0);
  const actual = useConsulta(() => cajaApi.sesionActual(), [version]);
  const refrescar = () => setVersion((v) => v + 1);

  return (
    <>
      <Encabezado
        titulo="Caja"
        subtitulo="Abre tu caja con el fondo inicial, registra retiros y ciérrala contando el efectivo."
      />

      <Pestanas
        id="vista-caja"
        valor={vista}
        alCambiar={setVista}
        opciones={[
          { valor: "caja", texto: "Mi caja" },
          { valor: "historial", texto: usuario?.rol === "ADMIN" ? "Sesiones del negocio" : "Mis sesiones" },
        ]}
      />

      <div className="mt-6">
        {vista === "historial" ? (
          <HistorialSesiones version={version} />
        ) : !actual.datos ? (
          <ListaEsqueleto filas={3} />
        ) : actual.datos.sesion ? (
          <SesionAbierta sesion={actual.datos.sesion} puedeRetirar={puede("caja.retirar")} alCambiar={refrescar} />
        ) : (
          <AbrirCaja esAdmin={usuario?.rol === "ADMIN"} alAbrir={refrescar} />
        )}
      </div>
    </>
  );
}

// ─────────────────────────────── Abrir caja ───────────────────────────────

function AbrirCaja({ esAdmin, alAbrir }: { esAdmin: boolean; alAbrir: () => void }) {
  const avisar = useAvisos();
  const [version, setVersion] = useState(0);
  const cajas = useConsulta(() => cajaApi.cajas(), [version]);
  const [elegida, setElegida] = useState<string | null>(null);
  const [fondo, setFondo] = useState("100");
  const [error, setError] = useState<string>();
  const [enviando, setEnviando] = useState(false);
  const [nueva, setNueva] = useState(false);

  const libres = (cajas.datos?.datos ?? []).filter((caja) => caja.activa && !caja.sesionAbierta);
  const seleccion = elegida ?? libres[0]?.id ?? null;

  async function abrir() {
    if (!seleccion) return;
    setEnviando(true);
    setError(undefined);
    try {
      await cajaApi.abrir(seleccion, leerImporte(fondo));
      avisar("Caja abierta. ¡Buen turno!");
      alAbrir();
    } catch (e) {
      setError(e instanceof ErrorApi ? e.message : "No se pudo abrir la caja.");
    } finally {
      setEnviando(false);
    }
  }

  if (!cajas.datos) return <ListaEsqueleto filas={3} />;

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
      <Seccion
        titulo="Elige una caja"
        descripcion="Solo puedes abrir una caja libre de tu sucursal."
        accion={
          esAdmin && (
            <Boton variante="secundario" tamano="sm" icono={<Plus className="size-4" />} onClick={() => setNueva(true)}>
              Nueva caja
            </Boton>
          )
        }
      >
        {cajas.datos.datos.length === 0 ? (
          <EstadoVacio
            compacto
            icono={<Landmark />}
            titulo="Aún no hay cajas"
            texto={esAdmin ? "Registra la primera caja de tu sucursal." : "Pide al administrador que registre una caja."}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {cajas.datos.datos.map((caja) => {
              const libre = caja.activa && !caja.sesionAbierta;
              const activa = libre && caja.id === seleccion;
              return (
                <button
                  key={caja.id}
                  type="button"
                  disabled={!libre}
                  onClick={() => setElegida(caja.id)}
                  aria-pressed={activa}
                  className={`presionable flex flex-col items-start rounded-2xl p-4 text-left ring-1 ring-inset transition-shadow disabled:opacity-60 ${
                    activa ? "bg-cereza-50 ring-2 ring-cereza-500" : "bg-superficie ring-chocolate-200 hover:bg-harina"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="font-semibold">{caja.nombre}</span>
                    {caja.sesionAbierta ? (
                      <Insignia tono="aviso" punto>
                        En uso
                      </Insignia>
                    ) : (
                      <Insignia tono="exito" punto>
                        Libre
                      </Insignia>
                    )}
                  </div>
                  <span className="mt-1 text-sm text-chocolate-500">{caja.sucursal.nombre}</span>
                  {caja.sesionAbierta && (
                    <span className="mt-2 text-xs text-chocolate-500">
                      {caja.sesionAbierta.responsable} · desde {formatoHora(caja.sesionAbierta.abiertaEn)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </Seccion>

      <Seccion titulo="Fondo inicial" descripcion="Efectivo con el que empiezas para dar vuelto.">
        <div className="flex flex-col gap-4">
          <Campo
            etiqueta="Fondo en efectivo"
            prefijo="S/"
            inputMode="decimal"
            value={fondo}
            onChange={(e) => setFondo(e.target.value)}
            error={error}
          />
          <Boton ancho tamano="lg" cargando={enviando} disabled={!seleccion} onClick={abrir} icono={<Wallet className="size-5" />}>
            Abrir caja
          </Boton>
        </div>
      </Seccion>

      {esAdmin && (
        <NuevaCaja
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

function NuevaCaja({ abierto, alCerrar, alGuardar }: { abierto: boolean; alCerrar: () => void; alGuardar: () => void }) {
  const sucursales = useConsulta(() => (abierto ? plataformaApi.sucursales() : Promise.resolve(null)), [abierto]);
  const [sucursalId, setSucursalId] = useState("");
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
        <Boton ancho cargando={enviando} disabled={!opciones.length || nombre.trim().length < 2} onClick={guardar}>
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
        <Campo etiqueta="Nombre" value={nombre} maxLength={40} onChange={(e) => setNombre(e.target.value)} error={error} />
      </div>
    </Panel>
  );
}

// ─────────────────────────────── Sesión abierta ───────────────────────────────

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
  const cobrado = sesion.porMetodo.reduce((total, m) => total + m.cobros - m.devoluciones, 0);

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
      <div className="flex min-w-0 flex-col gap-6">
        {/* Banda oscura: lo que debería haber en el cajón ahora mismo. */}
        <section className="rounded-[var(--radius-panel)] bg-chocolate-900 p-6 text-crema shadow-[var(--shadow-panel)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-crema/70">
                {sesion.caja.nombre} · {sesion.sucursal.nombre}
              </p>
              <p className="text-sm text-crema/70">Abierta a las {formatoHora(sesion.abiertaEn)}</p>
            </div>
            <Insignia tono="exito" punto>
              Abierta
            </Insignia>
          </div>
          <p className="mt-6 text-sm text-crema/70">Efectivo esperado en caja</p>
          <p className="font-display text-[44px] leading-none font-bold">
            <CifraAnimada valor={sesion.efectivoEsperado} formato={formatoSoles} />
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-crema/15 pt-4 sm:grid-cols-4">
            {[
              ["Fondo", formatoSoles(sesion.fondoInicial)],
              ["Ventas", String(sesion.ventas)],
              ["Vuelto dado", formatoSoles(sesion.vuelto)],
              ["Retiros", formatoSoles(sesion.retiros)],
            ].map(([nombre, valor]) => (
              <div key={nombre}>
                <dt className="text-xs text-crema/60">{nombre}</dt>
                <dd className="cifra mt-0.5 font-semibold">{valor}</dd>
              </div>
            ))}
          </dl>
        </section>

        <Seccion titulo="Movimientos de la sesión" sinRelleno>
          {!detalle.datos ? (
            <div className="p-6">
              <ListaEsqueleto filas={3} />
            </div>
          ) : detalle.datos.movimientos.length === 0 ? (
            <EstadoVacio compacto icono={<Wallet />} titulo="Sin movimientos" texto="Aquí verás cobros, vueltos y retiros." />
          ) : (
            <ul className="divide-y divide-chocolate-100">
              {[...detalle.datos.movimientos].reverse().map((movimiento) => (
                <li key={movimiento.id} className="flex items-center gap-3 px-6 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {TIPO_MOVIMIENTO[movimiento.tipo]} · {textoMetodo(movimiento.metodo)}
                    </p>
                    <p className="truncate text-sm text-chocolate-500">
                      {formatoHora(movimiento.creadoEn)} · {movimiento.responsable}
                      {movimiento.receptor && ` → ${movimiento.receptor}`}
                      {movimiento.motivo && ` · ${movimiento.motivo}`}
                    </p>
                  </div>
                  <span
                    className={`cifra font-semibold ${movimiento.importe < 0 ? "text-cereza-700" : "text-pistacho-700"}`}
                  >
                    {movimiento.importe > 0 && "+"}
                    {formatoSoles(movimiento.importe)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Seccion>
      </div>

      <div className="flex flex-col gap-6">
        <Seccion titulo="Cobrado por método" descripcion={`Total neto: ${formatoSoles(cobrado)}`}>
          {sesion.porMetodo.length === 0 ? (
            <p className="text-sm text-chocolate-500">Todavía no hay cobros.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {sesion.porMetodo.map((total) => (
                <li key={total.metodo} className="flex justify-between text-[15px]">
                  <span>{textoMetodo(total.metodo)}</span>
                  <span className="cifra font-semibold">
                    {formatoSoles(total.cobros)}
                    {total.devoluciones > 0 && (
                      <span className="ml-2 text-sm font-normal text-cereza-700">−{formatoSoles(total.devoluciones)}</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Seccion>

        <div className="flex flex-col gap-3">
          {puedeRetirar && (
            <Boton variante="secundario" ancho icono={<ArrowDownToLine className="size-[18px]" />} onClick={() => setAccion("retiro")}>
              Retiro o entrega de efectivo
            </Boton>
          )}
          <Boton variante="oscuro" ancho tamano="lg" icono={<LockKeyhole className="size-5" />} onClick={() => setAccion("cierre")}>
            Cerrar caja
          </Boton>
        </div>
      </div>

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
    </div>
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
        <Boton ancho cargando={enviando} onClick={guardar} disabled={!importe || receptor.trim().length < 3 || motivo.trim().length < 3}>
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
        <Campo etiqueta="Importe" prefijo="S/" inputMode="decimal" value={importe} onChange={(e) => setImporte(e.target.value)} />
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
  const diferencia = contado === "" || Number.isNaN(valor) ? null : Math.round((valor - sesion.efectivoEsperado) * 100) / 100;

  async function cerrar() {
    setEnviando(true);
    setError(undefined);
    try {
      const cerrada = await cajaApi.cerrar(sesion.id, valor);
      const d = cerrada.diferencia ?? 0;
      avisar(d === 0 ? "Caja cerrada y cuadrada." : `Caja cerrada con ${d > 0 ? "sobrante" : "faltante"} de ${formatoSoles(Math.abs(d))}.`);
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

// ─────────────────────────────── Historial ───────────────────────────────

function HistorialSesiones({ version }: { version: number }) {
  const [pagina, setPagina] = useState(1);
  const sesiones = useConsulta(() => cajaApi.sesiones({ pagina }), [pagina, version]);

  const tonoDiferencia = (d: number | null) => (d === null ? "neutro" : d === 0 ? "exito" : d > 0 ? "info" : "alerta");

  return (
    <Seccion sinRelleno>
      {!sesiones.datos ? (
        <div className="p-6">
          <ListaEsqueleto />
        </div>
      ) : sesiones.datos.total === 0 ? (
        <EstadoVacio icono={<Landmark />} titulo="Aún no hay sesiones" texto="Cuando abras y cierres una caja, aparecerá aquí." />
      ) : (
        <>
          <div className={tabla.contenedor}>
            <table className={tabla.tabla}>
              <thead className={tabla.encabezado}>
                <tr>
                  <th>Caja</th>
                  <th>Responsable</th>
                  <th>Apertura</th>
                  <th className="text-right">Esperado</th>
                  <th className="text-right">Contado</th>
                  <th className="text-right">Diferencia</th>
                </tr>
              </thead>
              <tbody>
                {sesiones.datos.datos.map((sesion) => (
                  <tr key={sesion.id} className={tabla.fila}>
                    <td>
                      <p className="font-semibold">{sesion.caja.nombre}</p>
                      <p className="text-sm text-chocolate-500">{sesion.sucursal.nombre}</p>
                    </td>
                    <td>{sesion.responsable.nombre}</td>
                    <td className="cifra text-sm">{formatoFechaHora(sesion.abiertaEn)}</td>
                    <td className="cifra text-right">{formatoSoles(sesion.efectivoEsperado)}</td>
                    <td className="cifra text-right">
                      {sesion.efectivoContado === null ? "—" : formatoSoles(sesion.efectivoContado)}
                    </td>
                    <td className="text-right">
                      {sesion.estado === "ABIERTA" ? (
                        <Insignia tono="aviso" punto>
                          Abierta
                        </Insignia>
                      ) : (
                        <Insignia tono={tonoDiferencia(sesion.diferencia)}>
                          {sesion.diferencia === 0 ? "Cuadra" : formatoSoles(sesion.diferencia ?? 0)}
                        </Insignia>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Paginacion {...sesiones.datos} alCambiar={setPagina} nombre="sesiones" />
        </>
      )}
    </Seccion>
  );
}
