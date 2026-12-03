"use client";

import { Ban, CirclePlay, Mail, Receipt } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { fechaLima, formatoFecha, formatoSoles } from "@/shared/formato";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Campo, Selector } from "@/shared/ui/Campos";
import { Esqueleto, Medidor } from "@/shared/ui/Elementos";
import { Panel } from "@/shared/ui/Panel";
import { METODOS_PAGO, type MetodoPago, plataformaApi, TEXTO_METODO } from "./api";
import { InsigniaSuscripcion, textoRenovacion } from "./Suscripcion";

interface PropsDetalle {
  negocioId: string | null;
  alCerrar: () => void;
  alCambiar: () => void;
}

/**
 * Ficha de un negocio cliente: su suscripción, cuánto usa de su plan,
 * los pagos registrados y las acciones del superadministrador.
 */
export function DetalleNegocio({ negocioId, alCerrar, alCambiar }: PropsDetalle) {
  const avisar = useAvisos();
  const [version, setVersion] = useState(0);
  const [registrando, setRegistrando] = useState(false);

  const negocio = useConsulta(negocioId ? () => plataformaApi.negocio(negocioId) : null, [
    negocioId,
    version,
  ]);
  const planes = useConsulta(negocioId ? () => plataformaApi.planes() : null, [negocioId]);

  useEffect(() => setRegistrando(false), [negocioId]);

  const n = negocio.datos;
  const refrescar = () => {
    setVersion((v) => v + 1);
    alCambiar();
  };

  async function cambiarEstado() {
    if (!n) return;
    const estado = n.estado === "ACTIVO" ? "SUSPENDIDO" : "ACTIVO";
    try {
      await plataformaApi.editarNegocio(n.id, { estado });
      avisar(estado === "ACTIVO" ? "Negocio reactivado" : "Negocio suspendido; sus sesiones se cerraron");
      refrescar();
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo cambiar el estado.", "error");
    }
  }

  async function cambiarPlan(planId: string) {
    if (!n || planId === n.plan?.id) return;
    try {
      await plataformaApi.editarNegocio(n.id, { planId });
      avisar("Plan actualizado; se aplicaron sus límites");
      refrescar();
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo cambiar el plan.", "error");
    }
  }

  return (
    <Panel
      abierto={negocioId !== null}
      alCerrar={alCerrar}
      ancho="lg"
      titulo={n?.nombre ?? "Negocio"}
      subtitulo={n && <InsigniaSuscripcion estado={n.estadoSuscripcion} />}
    >
      {!n ? (
        <div className="flex flex-col gap-4">
          <Esqueleto className="h-28" />
          <Esqueleto className="h-20" />
          <Esqueleto className="h-40" />
        </div>
      ) : (
        <div className="flex flex-col gap-7">
          {/* Suscripción */}
          <section className="superficie-calida shadow-[var(--shadow-panel)] rounded-[var(--radius-panel)] p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm text-chocolate-500">Plan {n.plan?.nombre ?? "sin asignar"}</p>
                <p className="mt-1 font-display text-3xl font-semibold">
                  {n.plan ? formatoSoles(n.plan.precioMensual) : "—"}
                  <span className="text-base font-normal text-chocolate-500"> /mes</span>
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm text-chocolate-500">Vigente hasta</p>
                <p className="mt-1 font-semibold">
                  {n.suscripcionVence ? formatoFecha(n.suscripcionVence) : "—"}
                </p>
                <p
                  className={`text-sm ${n.diasRestantes !== null && n.diasRestantes < 0 ? "text-cereza-500" : "text-chocolate-500"}`}
                >
                  {textoRenovacion(n.diasRestantes)}
                </p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Boton
                variante="principal"
                tamano="sm"
                icono={<Receipt className="size-4" />}
                onClick={() => setRegistrando(!registrando)}
                disabled={!n.plan}
              >
                Registrar pago
              </Boton>
              <Boton
                variante="secundario"
                tamano="sm"
                icono={n.estado === "ACTIVO" ? <Ban className="size-4" /> : <CirclePlay className="size-4" />}
                onClick={cambiarEstado}
              >
                {n.estado === "ACTIVO" ? "Suspender" : "Reactivar"}
              </Boton>
            </div>
          </section>

          <AnimatePresence initial={false}>
            {registrando && n.plan && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
                className="overflow-hidden"
              >
                <FormularioPago
                  negocioId={n.id}
                  precioMensual={n.plan.precioMensual}
                  alTerminar={() => {
                    setRegistrando(false);
                    refrescar();
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Uso del plan */}
          <section>
            <h3 className="mb-3 font-sans text-sm font-semibold text-chocolate-800">Uso del plan</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { texto: "Sucursales", valor: n.sucursales, limite: n.limiteSucursales },
                { texto: "Usuarios", valor: n.usuarios, limite: n.limiteUsuarios },
              ].map((uso) => (
                <div key={uso.texto} className="rounded-2xl p-4 ring-1 ring-chocolate-100 ring-inset">
                  <div className="mb-2 flex items-baseline justify-between">
                    <span className="text-sm text-chocolate-500">{uso.texto}</span>
                    <span className="cifra font-semibold">
                      {uso.valor} <span className="font-normal text-chocolate-500">de {uso.limite}</span>
                    </span>
                  </div>
                  <Medidor
                    valor={uso.valor}
                    maximo={uso.limite}
                    tono={uso.valor >= uso.limite ? "aviso" : "neutro"}
                  />
                </div>
              ))}
            </div>
            <div className="mt-4">
              <Selector
                etiqueta="Cambiar de plan"
                ayuda="Se aplican los límites del nuevo plan; no puede quedar por debajo de lo que ya usa."
                value={n.plan?.id ?? ""}
                vacio={n.plan ? undefined : "Elige un plan"}
                onChange={(e) => cambiarPlan(e.target.value)}
                opciones={(planes.datos?.datos ?? [])
                  .filter((p) => p.activo || p.id === n.plan?.id)
                  .map((p) => ({ valor: p.id, texto: `${p.nombre} · ${formatoSoles(p.precioMensual)}/mes` }))}
              />
            </div>
          </section>

          {/* Contacto */}
          {n.administrador && (
            <section>
              <h3 className="mb-2 font-sans text-sm font-semibold text-chocolate-800">Administrador</h3>
              <a
                href={`mailto:${n.administrador.email}`}
                className="flex items-center gap-3 rounded-2xl p-3 ring-1 ring-chocolate-100 transition-colors ring-inset hover:bg-harina"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-chocolate-100 text-chocolate-700">
                  <Mail className="size-[18px]" />
                </span>
                <span className="min-w-0">
                  <span className="block font-medium">{n.administrador.nombre}</span>
                  <span className="block truncate text-sm text-chocolate-500">{n.administrador.email}</span>
                </span>
              </a>
            </section>
          )}

          {/* Pagos */}
          <section>
            <h3 className="mb-2 font-sans text-sm font-semibold text-chocolate-800">Pagos registrados</h3>
            {n.pagos.length === 0 ? (
              <p className="rounded-2xl bg-harina p-4 text-sm text-chocolate-500">
                Aún no hay pagos.{" "}
                {n.suscripcionInicio && `Cliente desde el ${formatoFecha(n.suscripcionInicio)}.`}
              </p>
            ) : (
              <ol className="divide-y divide-chocolate-100 rounded-2xl ring-1 ring-chocolate-100 ring-inset">
                {n.pagos.map((pago) => (
                  <li key={pago.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="cifra font-semibold">{formatoSoles(pago.monto)}</p>
                      <p className="text-sm text-chocolate-500">
                        {formatoFecha(pago.fechaPago)} · {TEXTO_METODO[pago.metodo]}
                        {pago.referencia && ` · ${pago.referencia}`}
                      </p>
                    </div>
                    <p className="text-right text-xs text-chocolate-500">
                      {pago.meses} {pago.meses === 1 ? "mes" : "meses"}
                      <br />
                      {formatoFecha(pago.periodoDesde)} – {formatoFecha(pago.periodoHasta)}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </Panel>
  );
}

/** Registro de un pago recibido por Yape, transferencia u otro medio. No cobra nada. */
function FormularioPago({
  negocioId,
  precioMensual,
  alTerminar,
}: {
  negocioId: string;
  precioMensual: number;
  alTerminar: () => void;
}) {
  const avisar = useAvisos();
  const [meses, setMeses] = useState(1);
  const [monto, setMonto] = useState(String(precioMensual));
  const [metodo, setMetodo] = useState<MetodoPago>("YAPE");
  const [fechaPago, setFechaPago] = useState(fechaLima());
  const [referencia, setReferencia] = useState("");
  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    setGuardando(true);
    try {
      const pago = await plataformaApi.registrarPago(negocioId, {
        meses,
        monto: Number(monto.replace(",", ".")),
        metodo,
        fechaPago,
        referencia: referencia || undefined,
      });
      avisar(`Pago registrado: vigente hasta el ${formatoFecha(pago.periodoHasta)}`);
      alTerminar();
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo registrar el pago.", "error");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-[var(--radius-panel)] bg-harina p-4 ring-1 ring-chocolate-100 ring-inset">
      <div>
        <p className="text-sm font-semibold text-chocolate-800">Meses que cubre</p>
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {[1, 3, 6, 12].map((opcion) => (
            <button
              key={opcion}
              type="button"
              aria-pressed={meses === opcion}
              onClick={() => {
                setMeses(opcion);
                setMonto(String(Math.round(precioMensual * opcion * 100) / 100));
              }}
              className={`presionable h-10 rounded-[10px] text-sm font-semibold ring-1 transition-colors ring-inset ${meses === opcion ? "bg-hoja-800 text-crema ring-hoja-800" : "bg-superficie ring-chocolate-200"}`}
            >
              {opcion} {opcion === 1 ? "mes" : "meses"}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Campo
          etiqueta="Monto recibido"
          prefijo="S/"
          inputMode="decimal"
          value={monto}
          onChange={(e) => setMonto(e.target.value)}
        />
        <Campo
          etiqueta="Fecha de pago"
          type="date"
          max={fechaLima()}
          value={fechaPago}
          onChange={(e) => setFechaPago(e.target.value)}
        />
      </div>

      <div>
        <p className="text-sm font-semibold text-chocolate-800">Medio de pago</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {METODOS_PAGO.map((m) => (
            <button
              key={m.valor}
              type="button"
              aria-pressed={metodo === m.valor}
              onClick={() => setMetodo(m.valor)}
              className={`presionable h-9 rounded-full px-3.5 text-sm font-medium ring-1 transition-colors ring-inset ${metodo === m.valor ? "bg-hoja-800 text-crema ring-hoja-800" : "bg-superficie ring-chocolate-200"}`}
            >
              {m.texto}
            </button>
          ))}
        </div>
      </div>

      <Campo
        etiqueta="N.º de operación"
        placeholder="Opcional"
        value={referencia}
        onChange={(e) => setReferencia(e.target.value)}
      />

      <Boton onClick={guardar} cargando={guardando} disabled={!monto}>
        Guardar pago
      </Boton>
    </section>
  );
}
