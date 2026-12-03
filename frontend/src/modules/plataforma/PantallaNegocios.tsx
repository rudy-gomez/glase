"use client";

import { Building2, ChevronRight, Plus, SearchX } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { formatoFecha, formatoSoles } from "@/shared/formato";
import { useConsulta, useDiferido } from "@/shared/hooks/useConsulta";
import { BotonFlotante } from "@/shared/layout/BotonFlotante";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Buscador } from "@/shared/ui/Buscador";
import { Campo, Selector, SelectorCompacto } from "@/shared/ui/Campos";
import { MostrarCredencial } from "@/shared/ui/Credencial";
import { CabeceraModulo, claseBotonBanda } from "@/shared/ui/CabeceraModulo";
import {
  EstadoVacio,
  Filtros,
  ListaEsqueleto,
  Seccion,
  tabla,
} from "@/shared/ui/Elementos";
import { Panel } from "@/shared/ui/Panel";
import { type EstadoSuscripcion, plataformaApi } from "./api";
import { DetalleNegocio } from "./DetalleNegocio";
import { InsigniaSuscripcion, textoRenovacion } from "./Suscripcion";

type Orden = "vencimiento" | "nombre" | "reciente";

/** RF01 · Los negocios clientes del servicio, con su plan y el estado de su suscripción. */
export function PantallaNegocios() {
  const parametros = useSearchParams();
  const [estado, setEstado] = useState<"" | EstadoSuscripcion>(
    (parametros.get("estado") as EstadoSuscripcion | null) ?? "",
  );
  const [planId, setPlanId] = useState("");
  const [orden, setOrden] = useState<Orden>("vencimiento");
  const [buscar, setBuscar] = useState("");
  const [version, setVersion] = useState(0);
  const [elegido, setElegido] = useState<string | null>(null);
  const [nuevo, setNuevo] = useState(false);
  const [credencial, setCredencial] = useState<{ email: string; clave: string } | null>(null);

  const texto = useDiferido(buscar);
  const resumen = useConsulta(() => plataformaApi.resumen(), [version]);
  const planes = useConsulta(() => plataformaApi.planes(), []);
  const negocios = useConsulta(
    () =>
      plataformaApi.negocios({
        buscar: texto,
        estado: estado || undefined,
        planId: planId || undefined,
        orden,
      }),
    [texto, estado, planId, orden, version],
  );

  const c = resumen.datos?.negocios;
  const lista = negocios.datos?.datos;

  return (
    <>
      <CabeceraModulo
        icono={<Building2 />}
        titulo="Negocios"
        subtitulo="Clientes del servicio: su plan, cuándo renuevan y cuánto usan."
        acciones={
          <button type="button" onClick={() => setNuevo(true)} className={claseBotonBanda}>
            <Plus className="size-5" /> Nuevo negocio
          </button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 rounded-2xl bg-superficie p-3 shadow-[0_12px_30px_-24px_rgb(60_30_10/0.45)] ring-1 ring-chocolate-100">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <Buscador
            valor={buscar}
            alCambiar={setBuscar}
            etiqueta="Buscar negocio"
            placeholder="Buscar por negocio o correo"
          />
          <div className="grid grid-cols-2 gap-2 lg:flex">
            <SelectorCompacto
              etiqueta="Plan"
              value={planId}
              onChange={(e) => setPlanId(e.target.value)}
              opciones={[
                { valor: "", texto: "Todos los planes" },
                ...(planes.datos?.datos ?? []).map((p) => ({ valor: p.id, texto: p.nombre })),
              ]}
            />
            <SelectorCompacto
              etiqueta="Ordenar por"
              value={orden}
              onChange={(e) => setOrden(e.target.value as Orden)}
              opciones={[
                { valor: "vencimiento", texto: "Vence antes" },
                { valor: "nombre", texto: "Nombre (A–Z)" },
                { valor: "reciente", texto: "Más recientes" },
              ]}
            />
          </div>
        </div>
        <Filtros
          id="estado-negocios"
          etiqueta="Estado de la suscripción"
          valor={estado}
          alCambiar={setEstado}
          opciones={[
            { valor: "", texto: "Todos", cuenta: c?.total },
            { valor: "ACTIVA", texto: "Al día", cuenta: c?.activas },
            { valor: "POR_VENCER", texto: "Por vencer", cuenta: c?.porVencer, tono: "aviso" },
            { valor: "VENCIDA", texto: "Vencidas", cuenta: c?.vencidas, tono: "alerta" },
            { valor: "SUSPENDIDA", texto: "Suspendidas", cuenta: c?.suspendidas },
            ...(c?.sinPlan ? [{ valor: "SIN_PLAN" as const, texto: "Sin plan", cuenta: c.sinPlan }] : []),
          ]}
        />
      </div>

      <Seccion sinRelleno>
        {!lista ? (
          <ListaEsqueleto />
        ) : lista.length === 0 ? (
          buscar || estado || planId ? (
            <EstadoVacio
              icono={<SearchX />}
              titulo="Sin resultados"
              texto="Ningún negocio coincide con los filtros."
            />
          ) : (
            <EstadoVacio
              icono={<Building2 />}
              titulo="Aún no hay negocios"
              texto="Registra la primera pastelería que usará Glasé."
              accion={<Boton onClick={() => setNuevo(true)}>Registrar negocio</Boton>}
            />
          )
        ) : (
          <>
            {/* Celular: tarjetas */}
            <ul className="divide-y divide-chocolate-100 lg:hidden">
              {lista.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => setElegido(n.id)}
                    className="flex w-full items-center gap-3 px-4 py-4 text-left active:bg-harina"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-medium">{n.nombre}</p>
                        <InsigniaSuscripcion estado={n.estadoSuscripcion} />
                      </div>
                      <p className="mt-1 text-sm text-chocolate-500">
                        {n.plan?.nombre ?? "Sin plan"} · {textoRenovacion(n.diasRestantes)}
                      </p>
                    </div>
                    <ChevronRight className="size-5 text-chocolate-400" />
                  </button>
                </li>
              ))}
            </ul>

            {/* Escritorio: tabla */}
            <div className={`hidden lg:block ${tabla.contenedor}`}>
              <table className={tabla.tabla}>
                <thead className={tabla.encabezado}>
                  <tr>
                    <th scope="col" className="w-10">
                      #
                    </th>
                    <th scope="col">Negocio</th>
                    <th scope="col">Plan</th>
                    <th scope="col">Suscripción</th>
                    <th scope="col">Vigente hasta</th>
                    <th scope="col">Último pago</th>
                    <th scope="col" className="w-44">
                      Uso del plan
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {lista.map((n, i) => (
                    <tr key={n.id} onClick={() => setElegido(n.id)} className={tabla.fila}>
                      <td className={tabla.numero}>{i + 1}</td>
                      <td>
                        <div className="flex items-center gap-3">
                          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-cereza-100 font-display text-base font-semibold text-cereza-700">
                            {n.nombre.charAt(0)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{n.nombre}</p>
                            <p className="truncate text-sm text-chocolate-500">
                              {n.administrador?.email ?? "Sin administrador"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td>
                        {n.plan ? (
                          <>
                            <p>{n.plan.nombre}</p>
                            <p className="cifra text-sm text-chocolate-500">
                              {formatoSoles(n.plan.precioMensual)}/mes
                            </p>
                          </>
                        ) : (
                          <span className="text-chocolate-400">—</span>
                        )}
                      </td>
                      <td>
                        <InsigniaSuscripcion estado={n.estadoSuscripcion} />
                      </td>
                      <td>
                        <p className="cifra">{n.suscripcionVence ? formatoFecha(n.suscripcionVence) : "—"}</p>
                        <p
                          className={`text-sm ${n.diasRestantes !== null && n.diasRestantes < 0 ? "text-cereza-700" : n.estadoSuscripcion === "POR_VENCER" ? "text-caramelo-700" : "text-chocolate-500"}`}
                        >
                          {textoRenovacion(n.diasRestantes)}
                        </p>
                      </td>
                      <td className="cifra text-chocolate-700">
                        {n.ultimoPago ? (
                          <>
                            <p>{formatoSoles(n.ultimoPago.monto)}</p>
                            <p className="text-sm text-chocolate-500">
                              {formatoFecha(n.ultimoPago.fechaPago)}
                            </p>
                          </>
                        ) : (
                          <span className="text-chocolate-400">Sin pagos</span>
                        )}
                      </td>
                      <td>
                        <div className="flex flex-col gap-1.5">
                          <Uso texto="Sucursales" valor={n.sucursales} maximo={n.limiteSucursales} />
                          <Uso texto="Usuarios" valor={n.usuarios} maximo={n.limiteUsuarios} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-chocolate-100 px-6 py-3.5 text-sm text-chocolate-500">
              {lista.length} {lista.length === 1 ? "negocio" : "negocios"}
            </p>
          </>
        )}
      </Seccion>

      <BotonFlotante icono={<Plus className="size-5" />} texto="Negocio" alPulsar={() => setNuevo(true)} />

      <NuevoNegocio
        abierto={nuevo}
        alCerrar={() => setNuevo(false)}
        alGuardar={(datos) => {
          setVersion((v) => v + 1);
          setCredencial(datos);
        }}
      />

      <DetalleNegocio
        negocioId={elegido}
        alCerrar={() => setElegido(null)}
        alCambiar={() => setVersion((v) => v + 1)}
      />
      <MostrarCredencial credencial={credencial} alCerrar={() => setCredencial(null)} />
    </>
  );
}

/** Barra fina de uso: verde normal, ámbar si está cerca del límite. */
function Uso({ texto, valor, maximo }: { texto: string; valor: number; maximo: number }) {
  const porcentaje = maximo ? Math.min(100, (valor / maximo) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-chocolate-500">{texto}</span>
        <span className="cifra font-semibold">
          {valor}
          <span className="font-normal text-chocolate-400">/{maximo}</span>
        </span>
      </div>
      <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-chocolate-100">
        <div
          className={`h-full rounded-full ${porcentaje >= 100 ? "bg-cereza-500" : porcentaje >= 80 ? "bg-caramelo-500" : "bg-pistacho-500"}`}
          style={{ width: `${porcentaje}%` }}
        />
      </div>
    </div>
  );
}

function NuevoNegocio({
  abierto,
  alCerrar,
  alGuardar,
}: {
  abierto: boolean;
  alCerrar: () => void;
  alGuardar: (credencial: { email: string; clave: string }) => void;
}) {
  const avisar = useAvisos();
  const planes = useConsulta(abierto ? () => plataformaApi.planes() : null, [abierto]);
  const [nombre, setNombre] = useState("");
  const [planId, setPlanId] = useState("");
  const [diasPrueba, setDiasPrueba] = useState("14");
  const [administrador, setAdministrador] = useState("");
  const [email, setEmail] = useState("");
  const [guardando, setGuardando] = useState(false);

  const activos = (planes.datos?.datos ?? []).filter((p) => p.activo);
  const elegido = activos.find((p) => p.id === planId);

  async function guardar() {
    setGuardando(true);
    try {
      const { administrador: admin } = await plataformaApi.registrarNegocio({
        nombre,
        planId,
        diasPrueba: Number(diasPrueba),
        administrador: { nombre: administrador, email },
      });
      avisar("Negocio registrado");
      alGuardar({ email: admin.email, clave: admin.credencialTemporal });
      alCerrar();
      setNombre("");
      setAdministrador("");
      setEmail("");
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo registrar.", "error");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Panel
      abierto={abierto}
      alCerrar={alCerrar}
      titulo="Nuevo negocio"
      subtitulo="Se crea activo, con su plan y su administrador."
      pie={
        <Boton
          tamano="lg"
          ancho
          onClick={guardar}
          cargando={guardando}
          disabled={!nombre || !planId || !administrador || !email}
        >
          Registrar negocio
        </Boton>
      }
    >
      <div className="flex flex-col gap-4">
        <Campo
          etiqueta="Nombre del negocio"
          placeholder="Ej. Pastelería Dulce Ayacucho"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
        />
        <Selector
          etiqueta="Plan"
          vacio="Elige un plan"
          value={planId}
          onChange={(e) => setPlanId(e.target.value)}
          opciones={activos.map((p) => ({
            valor: p.id,
            texto: `${p.nombre} · ${formatoSoles(p.precioMensual)}/mes`,
          }))}
          ayuda={
            elegido
              ? `Hasta ${elegido.limiteSucursales} sucursales y ${elegido.limiteUsuarios} usuarios.`
              : undefined
          }
        />
        <Selector
          etiqueta="Periodo de prueba"
          value={diasPrueba}
          onChange={(e) => setDiasPrueba(e.target.value)}
          opciones={[
            { valor: "0", texto: "Sin prueba: paga desde hoy" },
            { valor: "7", texto: "7 días" },
            { valor: "14", texto: "14 días" },
            { valor: "30", texto: "30 días" },
          ]}
        />
        <h3 className="mt-2 font-sans text-sm font-semibold text-chocolate-800">Administrador del negocio</h3>
        <Campo
          etiqueta="Nombre"
          placeholder="Ej. María Quispe"
          value={administrador}
          onChange={(e) => setAdministrador(e.target.value)}
        />
        <Campo
          etiqueta="Correo"
          type="email"
          inputMode="email"
          placeholder="maria@negocio.pe"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
    </Panel>
  );
}
