"use client";

import { CalendarPlus, ChevronRight, Clock, Trash2, UserPlus, UsersRound } from "lucide-react";
import { useMemo, useState } from "react";
import { ErrorApi } from "@/shared/api/cliente";
import { fechaLima, formatoHora } from "@/shared/formato";
import { useConsulta, useDiferido } from "@/shared/hooks/useConsulta";
import { BotonFlotante } from "@/shared/layout/BotonFlotante";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { useAvisos } from "@/shared/ui/Avisos";
import { Boton } from "@/shared/ui/Boton";
import { Buscador } from "@/shared/ui/Buscador";
import { Campo, Selector } from "@/shared/ui/Campos";
import { MostrarCredencial } from "@/shared/ui/Credencial";
import {
  Avatar,
  Encabezado,
  EstadoVacio,
  Insignia,
  ListaEsqueleto,
  Paginacion,
  Pestanas,
  Seccion,
} from "@/shared/ui/Elementos";
import { Panel } from "@/shared/ui/Panel";
import { accesoApi, type Empleado, PERMISOS, type Turno } from "./api";
import { FormularioEmpleado } from "./FormularioEmpleado";

type Pestana = "equipo" | "turnos";

const nombreDia = new Intl.DateTimeFormat("es-PE", { weekday: "short", timeZone: "UTC" });
const numeroDia = new Intl.DateTimeFormat("es-PE", { day: "numeric", timeZone: "UTC" });
const diaDeTurno = (turno: Turno) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date(turno.inicio));

/** RF03 · Quién trabaja, dónde, qué puede hacer y en qué horario. */
export function PantallaPersonal() {
  const [pestana, setPestana] = useState<Pestana>("equipo");
  const [credencial, setCredencial] = useState<{ email: string; clave: string } | null>(null);
  const [formulario, setFormulario] = useState<{ empleado: Empleado | null } | null>(null);
  const [programando, setProgramando] = useState(false);
  const [version, setVersion] = useState(0);

  return (
    <>
      <Encabezado
        titulo="Equipo"
        subtitulo="Quién trabaja, en qué sucursal, qué puede hacer y en qué horario."
        acciones={
          pestana === "equipo" ? (
            <Boton
              icono={<UserPlus className="size-[18px]" />}
              onClick={() => setFormulario({ empleado: null })}
            >
              Agregar persona
            </Boton>
          ) : (
            <Boton icono={<CalendarPlus className="size-[18px]" />} onClick={() => setProgramando(true)}>
              Programar turno
            </Boton>
          )
        }
      />

      <Pestanas
        id="equipo"
        valor={pestana}
        alCambiar={setPestana}
        opciones={[
          { valor: "equipo", texto: "Personas" },
          { valor: "turnos", texto: "Turnos de la semana" },
        ]}
      />

      <div className="mt-5">
        {pestana === "equipo" ? (
          <ListaEquipo version={version} alElegir={(empleado) => setFormulario({ empleado })} />
        ) : (
          <SemanaTurnos version={version} alCambiar={() => setVersion((v) => v + 1)} />
        )}
      </div>

      <BotonFlotante
        icono={pestana === "equipo" ? <UserPlus className="size-5" /> : <CalendarPlus className="size-5" />}
        texto={pestana === "equipo" ? "Persona" : "Turno"}
        alPulsar={() => (pestana === "equipo" ? setFormulario({ empleado: null }) : setProgramando(true))}
      />

      <FormularioEmpleado
        abierto={formulario !== null}
        alCerrar={() => setFormulario(null)}
        empleado={formulario?.empleado ?? null}
        alGuardar={(nueva) => {
          setVersion((v) => v + 1);
          if (nueva) setCredencial(nueva);
        }}
      />

      <ProgramarTurno
        abierto={programando}
        alCerrar={() => setProgramando(false)}
        alGuardar={() => setVersion((v) => v + 1)}
      />

      <MostrarCredencial credencial={credencial} alCerrar={() => setCredencial(null)} />
    </>
  );
}

// ───────────────────────────── Personas ─────────────────────────────

function ListaEquipo({ version, alElegir }: { version: number; alElegir: (empleado: Empleado) => void }) {
  const [buscar, setBuscar] = useState("");
  const [pagina, setPagina] = useState(1);
  const texto = useDiferido(buscar);

  const personal = useConsulta(
    () => accesoApi.personal({ buscar: texto, pagina, porPagina: 12 }),
    [texto, pagina, version],
  );
  const lista = personal.datos;

  return (
    <>
      <div className="mb-4">
        <Buscador
          valor={buscar}
          alCambiar={(v) => {
            setBuscar(v);
            setPagina(1);
          }}
          etiqueta="Buscar persona"
          placeholder="Buscar por nombre o correo"
        />
      </div>

      <Seccion sinRelleno>
        {!lista ? (
          <ListaEsqueleto filas={4} />
        ) : lista.datos.length === 0 ? (
          <EstadoVacio
            icono={<UsersRound />}
            titulo="Sin resultados"
            texto="No hay personas con ese nombre o correo."
          />
        ) : (
          <>
            <ul className="divide-y divide-chocolate-100">
              {lista.datos.map((empleado) => (
                <li key={empleado.id}>
                  <button
                    type="button"
                    onClick={() => alElegir(empleado)}
                    className={`flex w-full items-center gap-4 px-4 py-4 text-left transition-colors hover:bg-harina lg:px-6 ${empleado.activo ? "" : "opacity-60"}`}
                  >
                    <Avatar nombre={empleado.nombre} />
                    <div className="min-w-0 flex-1 lg:grid lg:grid-cols-[1.2fr_1fr_1.4fr] lg:items-center lg:gap-6">
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 truncate font-medium">
                          {empleado.nombre}
                          {!empleado.activo && <Insignia>Inactivo</Insignia>}
                        </p>
                        <p className="truncate text-sm text-chocolate-500">{empleado.email}</p>
                      </div>
                      <p className="mt-1 text-sm text-chocolate-700 lg:mt-0">
                        {empleado.rol === "ADMIN"
                          ? "Todas las sucursales"
                          : empleado.sucursales.map((s) => s.nombre).join(", ")}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5 lg:mt-0">
                        {empleado.rol === "ADMIN" ? (
                          <Insignia tono="oscuro">Administrador</Insignia>
                        ) : empleado.permisos.length === 0 ? (
                          <Insignia>Sin permisos</Insignia>
                        ) : (
                          PERMISOS.filter((p) => empleado.permisos.includes(p.clave)).map((p) => (
                            <Insignia key={p.clave}>{p.titulo}</Insignia>
                          ))
                        )}
                      </div>
                    </div>
                    <ChevronRight className="size-5 shrink-0 text-chocolate-400" />
                  </button>
                </li>
              ))}
            </ul>
            <Paginacion {...lista} nombre="personas" alCambiar={setPagina} />
          </>
        )}
      </Seccion>
    </>
  );
}

// ───────────────────────────── Turnos ─────────────────────────────

function SemanaTurnos({ version, alCambiar }: { version: number; alCambiar: () => void }) {
  const avisar = useAvisos();
  const dias = useMemo(() => Array.from({ length: 7 }, (_, i) => fechaLima(i)), []);
  const [dia, setDia] = useState(dias[0]!);

  const turnos = useConsulta(
    () => accesoApi.turnos(`${dias[0]}T00:00:00-05:00`, `${dias[6]}T23:59:59-05:00`),
    [version],
  );
  const delDia = (fecha: string) => (turnos.datos?.datos ?? []).filter((t) => diaDeTurno(t) === fecha);

  async function eliminar(turno: Turno) {
    try {
      await accesoApi.eliminarTurno(turno.id);
      avisar("Turno eliminado");
      alCambiar();
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo eliminar.", "error");
    }
  }

  const filaTurno = (turno: Turno, compacta = false) => (
    <li
      key={turno.id}
      className={`group flex gap-2 rounded-xl bg-superficie p-3 ring-1 ring-chocolate-100 ring-inset ${compacta ? "flex-col" : "items-center"}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        {!compacta && <Avatar nombre={turno.usuario} tamano="sm" />}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{turno.usuario}</p>
          <p className="cifra flex items-center gap-1 text-[13px] text-chocolate-500">
            <Clock className="size-3.5" />
            {formatoHora(turno.inicio)}–{formatoHora(turno.fin)}
          </p>
          <p className="truncate text-xs text-chocolate-500">{turno.sucursal}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => eliminar(turno)}
        aria-label={`Eliminar el turno de ${turno.usuario}`}
        className={`grid size-8 place-items-center rounded-lg text-chocolate-400 hover:bg-cereza-50 hover:text-cereza-700 ${compacta ? "self-end lg:opacity-0 lg:group-hover:opacity-100 lg:focus:opacity-100" : ""}`}
      >
        <Trash2 className="size-4" />
      </button>
    </li>
  );

  return (
    <>
      {/* Celular: tira de días y los turnos del día elegido */}
      <div className="lg:hidden">
        <div className="sin-barra -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {dias.map((fecha) => {
            const fechaUtc = new Date(`${fecha}T12:00:00Z`);
            const elegido = fecha === dia;
            const cuenta = delDia(fecha).length;
            return (
              <button
                key={fecha}
                type="button"
                aria-pressed={elegido}
                onClick={() => setDia(fecha)}
                className={`presionable flex w-14 shrink-0 flex-col items-center rounded-2xl py-2.5 ring-1 transition-colors ring-inset ${elegido ? "bg-chocolate-900 text-crema ring-chocolate-900" : "bg-superficie ring-chocolate-100"}`}
              >
                <span className={`text-xs font-medium ${elegido ? "text-crema/70" : "text-chocolate-500"}`}>
                  {nombreDia.format(fechaUtc)}
                </span>
                <span className="cifra font-display text-xl font-semibold">{numeroDia.format(fechaUtc)}</span>
                <span
                  className={`mt-1 size-1.5 rounded-full ${cuenta ? "bg-cereza-500" : "bg-transparent"}`}
                />
              </button>
            );
          })}
        </div>
        <ul className="mt-4 flex flex-col gap-2">
          {delDia(dia).map((turno) => filaTurno(turno))}
          {turnos.datos && delDia(dia).length === 0 && (
            <li className="rounded-2xl bg-superficie p-4 text-sm text-chocolate-500 ring-1 ring-chocolate-100 ring-inset">
              No hay turnos programados este día.
            </li>
          )}
        </ul>
      </div>

      {/* Escritorio: la semana completa */}
      <div className="hidden grid-cols-7 gap-3 lg:grid">
        {dias.map((fecha, i) => {
          const fechaUtc = new Date(`${fecha}T12:00:00Z`);
          return (
            <section key={fecha} className="min-h-56 rounded-[var(--radius-panel)] bg-harina-200/70 p-2.5">
              <h3 className="mb-2.5 flex items-baseline gap-1.5 px-1 font-sans text-sm">
                <span className="font-semibold first-letter:uppercase">{nombreDia.format(fechaUtc)}</span>
                <span className="cifra text-chocolate-500">{numeroDia.format(fechaUtc)}</span>
                {i === 0 && <span className="ml-auto text-xs font-semibold text-cereza-700">Hoy</span>}
              </h3>
              <ul className="flex flex-col gap-2">{delDia(fecha).map((turno) => filaTurno(turno, true))}</ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

function ProgramarTurno({
  abierto,
  alCerrar,
  alGuardar,
}: {
  abierto: boolean;
  alCerrar: () => void;
  alGuardar: () => void;
}) {
  const { usuario } = useSesion();
  const avisar = useAvisos();

  const empleados = useConsulta(abierto ? () => accesoApi.personal({ porPagina: 100 }) : null, [abierto]);
  const [usuarioId, setUsuarioId] = useState("");
  const [sucursalId, setSucursalId] = useState("");
  const [fecha, setFecha] = useState(fechaLima());
  const [inicio, setInicio] = useState("07:00");
  const [fin, setFin] = useState("15:00");
  const [guardando, setGuardando] = useState(false);

  const activos = (empleados.datos?.datos ?? []).filter((e) => e.activo && e.rol === "EMPLEADO");
  const elegido = activos.find((e) => e.id === usuarioId);
  const sucursales = elegido?.sucursales ?? usuario?.sucursales ?? [];

  async function guardar() {
    setGuardando(true);
    try {
      await accesoApi.programarTurno({
        usuarioId,
        sucursalId: sucursalId || sucursales[0]!.id,
        inicio: `${fecha}T${inicio}:00-05:00`,
        fin: `${fecha}T${fin}:00-05:00`,
      });
      avisar("Turno programado");
      alGuardar();
      alCerrar();
    } catch (err) {
      avisar(err instanceof ErrorApi ? err.message : "No se pudo programar.", "error");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Panel
      abierto={abierto}
      alCerrar={alCerrar}
      titulo="Programar turno"
      subtitulo="No puede cruzarse con otro turno de la misma persona."
      pie={
        <Boton tamano="lg" ancho onClick={guardar} cargando={guardando} disabled={!usuarioId}>
          Programar turno
        </Boton>
      }
    >
      <div className="flex flex-col gap-4">
        <Selector
          etiqueta="Persona"
          vacio="Elige a quién"
          value={usuarioId}
          onChange={(e) => {
            setUsuarioId(e.target.value);
            setSucursalId("");
          }}
          opciones={activos.map((e) => ({ valor: e.id, texto: e.nombre }))}
        />
        <Selector
          etiqueta="Sucursal"
          value={sucursalId || sucursales[0]?.id || ""}
          onChange={(e) => setSucursalId(e.target.value)}
          opciones={sucursales.map((s) => ({ valor: s.id, texto: s.nombre }))}
        />
        <Campo
          etiqueta="Día"
          type="date"
          min={fechaLima()}
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Entra" type="time" value={inicio} onChange={(e) => setInicio(e.target.value)} />
          <Campo etiqueta="Sale" type="time" value={fin} onChange={(e) => setFin(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { texto: "Mañana", inicio: "07:00", fin: "15:00" },
            { texto: "Tarde", inicio: "14:00", fin: "22:00" },
          ].map((atajo) => (
            <button
              key={atajo.texto}
              type="button"
              onClick={() => {
                setInicio(atajo.inicio);
                setFin(atajo.fin);
              }}
              className={`presionable h-9 rounded-full px-4 text-[13px] font-semibold ring-1 transition-colors ring-inset ${inicio === atajo.inicio && fin === atajo.fin ? "bg-chocolate-900 text-crema ring-chocolate-900" : "ring-chocolate-200"}`}
            >
              {atajo.texto} · {atajo.inicio}–{atajo.fin}
            </button>
          ))}
        </div>
      </div>
    </Panel>
  );
}
