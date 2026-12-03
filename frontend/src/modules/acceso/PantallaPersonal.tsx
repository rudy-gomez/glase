"use client";

import { ChevronRight, Search, ShieldCheck, Store, UserPlus, UsersRound } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useConsulta } from "@/shared/hooks/useConsulta";
import { BotonFlotante } from "@/shared/layout/BotonFlotante";
import { useSesion } from "@/shared/sesion/SesionProvider";
import { SelectorConIcono } from "@/shared/ui/CamposFiltro";
import { MostrarCredencial } from "@/shared/ui/Credencial";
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
import { accesoApi, type Empleado, PERMISOS } from "./api";
import { AtencionSemana, useAtencionDeLaSemana } from "./Atencion";
import { FormularioEmpleado } from "./FormularioEmpleado";
import { PastillaRol, VISUAL_PERMISO } from "./permisosVisual";
import { type Atencion, diaDe, horasCortas, horasDe, lunesDe, sumarDias } from "./semana";

type Pestana = "equipo" | "atencion";

/** RF03 · Quién trabaja, dónde, qué puede hacer y quién atendió. */
export function PantallaPersonal() {
  const [pestana, setPestana] = useState<Pestana>("equipo");
  const [credencial, setCredencial] = useState<{ email: string; clave: string } | null>(null);
  const [formulario, setFormulario] = useState<{ empleado: Empleado | null } | null>(null);
  const [version, setVersion] = useState(0);

  const agregar = () => setFormulario({ empleado: null });

  return (
    <>
      {/* Banda superior con foto, como en Ventas y Reportes. */}
      <section className="inicio-cabecera -mx-4 -mt-5 mb-5 sm:-mx-6 lg:-mx-10 lg:-mt-9">
        <motion.div
          className="mx-auto max-w-[1320px] px-4 pt-6 pb-7 sm:px-6 lg:px-10 lg:pt-9 lg:pb-10"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <div className="flex items-center gap-3">
            <UsersRound className="size-7 text-cereza-500 lg:size-8" strokeWidth={1.8} />
            <h1 className="font-display text-[32px] leading-tight font-semibold tracking-[-0.04em] lg:text-[44px]">
              Equipo
            </h1>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <p className="mt-1 text-sm text-chocolate-600 lg:text-[15px]">
              Quién trabaja, en qué sucursal, qué puede hacer y quién atendió.
            </p>
            <button
              type="button"
              onClick={agregar}
              hidden={pestana !== "equipo"}
              className="presionable hidden h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-cereza-500 px-5 font-semibold text-white shadow-[0_12px_26px_-14px_rgb(210_106_50/0.95)] hover:bg-cereza-600 lg:inline-flex"
            >
              <UserPlus className="size-5" /> Agregar persona
            </button>
          </div>
        </motion.div>
      </section>

      <Pestanas
        id="equipo"
        valor={pestana}
        alCambiar={setPestana}
        opciones={[
          { valor: "equipo", texto: "Personas" },
          { valor: "atencion", texto: "Quién atendió" },
        ]}
      />

      <div className="mt-5">
        {pestana === "equipo" ? (
          <ListaEquipo version={version} alElegir={(empleado) => setFormulario({ empleado })} />
        ) : (
          <AtencionSemana />
        )}
      </div>

      {pestana === "equipo" && (
        <BotonFlotante icono={<UserPlus className="size-5" />} texto="Persona" alPulsar={agregar} />
      )}

      <FormularioEmpleado
        abierto={formulario !== null}
        alCerrar={() => setFormulario(null)}
        empleado={formulario?.empleado ?? null}
        alGuardar={(nueva) => {
          setVersion((v) => v + 1);
          if (nueva) setCredencial(nueva);
        }}
      />

      <MostrarCredencial credencial={credencial} alCerrar={() => setCredencial(null)} />
    </>
  );
}

// ───────────────────────────── Personas ─────────────────────────────

function ListaEquipo({ version, alElegir }: { version: number; alElegir: (empleado: Empleado) => void }) {
  const { usuario } = useSesion();
  const [texto, setTexto] = useState("");
  const [buscar, setBuscar] = useState("");
  const [rol, setRol] = useState<"" | "ADMIN" | "EMPLEADO">("");
  const [sucursalId, setSucursalId] = useState("");
  const [pagina, setPagina] = useState(1);

  // La búsqueda espera a que dejes de escribir.
  useEffect(() => {
    const espera = setTimeout(() => {
      setBuscar(texto.trim());
      setPagina(1);
    }, 300);
    return () => clearTimeout(espera);
  }, [texto]);

  const personal = useConsulta(
    () =>
      accesoApi.personal({
        buscar: buscar || undefined,
        rol: rol || undefined,
        sucursalId: sucursalId || undefined,
        pagina,
        porPagina: 12,
      }),
    [buscar, rol, sucursalId, pagina, version],
  );

  // Cajas que abrió cada persona esta semana, para la columna «Atendió esta semana».
  const lunes = useMemo(() => lunesDe(), []);
  const atenciones = useAtencionDeLaSemana(lunes);
  const semanaDe = (usuarioId: string) => (atenciones ?? []).filter((a) => a.usuarioId === usuarioId);

  const lista = personal.datos;
  const hayFiltros = Boolean(texto || rol || sucursalId);

  return (
    <>
      {/* Barra de filtros */}
      <div className="mb-4 grid grid-cols-1 gap-2.5 rounded-2xl bg-superficie p-3 shadow-[0_12px_30px_-24px_rgb(60_30_10/0.45)] ring-1 ring-chocolate-100 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <label className="relative sm:col-span-2 lg:col-span-1">
          <span className="sr-only">Buscar por nombre o correo</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-chocolate-400" />
          <input
            type="search"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Buscar por nombre o correo…"
            maxLength={80}
            className="h-10 w-full rounded-[10px] bg-superficie pr-3 pl-9 text-sm ring-1 ring-chocolate-200 ring-inset placeholder:text-chocolate-400 focus:ring-2 focus:ring-cereza-500 focus:outline-none"
          />
        </label>
        <SelectorConIcono
          etiqueta="Rol"
          icono={<ShieldCheck className="size-4" />}
          valor={rol}
          alCambiar={(v) => {
            setRol(v as typeof rol);
            setPagina(1);
          }}
          opciones={[
            { valor: "", texto: "Todos los roles" },
            { valor: "ADMIN", texto: "Administrador" },
            { valor: "EMPLEADO", texto: "Empleado" },
          ]}
        />
        <SelectorConIcono
          etiqueta="Sucursal"
          icono={<Store className="size-4" />}
          valor={sucursalId}
          alCambiar={(v) => {
            setSucursalId(v);
            setPagina(1);
          }}
          opciones={[
            { valor: "", texto: "Todas las sucursales" },
            ...(usuario?.sucursales ?? []).map((s) => ({ valor: s.id, texto: s.nombre })),
          ]}
        />
        <button
          type="button"
          onClick={() => {
            setTexto("");
            setRol("");
            setSucursalId("");
            setPagina(1);
          }}
          disabled={!hayFiltros}
          className="h-10 rounded-[10px] px-4 text-sm font-semibold text-cereza-700 hover:bg-cereza-50 disabled:pointer-events-none disabled:opacity-0 max-lg:disabled:hidden"
        >
          Limpiar
        </button>
      </div>

      <Seccion sinRelleno>
        {!lista ? (
          <ListaEsqueleto filas={4} />
        ) : lista.datos.length === 0 ? (
          <EstadoVacio icono={<UsersRound />} titulo="Sin resultados" texto="No hay personas con esos filtros." />
        ) : (
          <>
            {/* Escritorio: tabla; un clic en la fila abre su ficha. */}
            <div className={`hidden lg:block ${tabla.contenedor}`}>
              <table className={`${tabla.tabla} [&_td]:pr-6 [&_th]:pr-6`}>
                <thead className={tabla.encabezado}>
                  <tr>
                    <th>Persona</th>
                    <th>Sucursal</th>
                    <th>Rol</th>
                    <th>Permisos principales</th>
                    <th>Atendió esta semana</th>
                  </tr>
                </thead>
                <tbody>
                  {lista.datos.map((empleado) => (
                    <tr
                      key={empleado.id}
                      className={`${tabla.fila} ${empleado.activo ? "" : "opacity-60"}`}
                      onClick={() => alElegir(empleado)}
                      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && alElegir(empleado)}
                      tabIndex={0}
                      aria-label={`Abrir la ficha de ${empleado.nombre}`}
                    >
                      <td>
                        <Persona empleado={empleado} />
                      </td>
                      <td>
                        <Sucursales empleado={empleado} />
                      </td>
                      <td>
                        <PastillaRol rol={empleado.rol} />
                      </td>
                      <td>
                        <PermisosPrincipales empleado={empleado} />
                      </td>
                      <td>
                        <div className="flex items-center justify-between gap-3">
                          <TurnoSemanal turnos={semanaDe(empleado.id)} lunes={lunes} cargando={!atenciones} />
                          <ChevronRight className="size-4 shrink-0 text-chocolate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-chocolate-500" />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Celular: tarjetas */}
            <ul className="divide-y divide-chocolate-100 lg:hidden">
              {lista.datos.map((empleado) => (
                <li key={empleado.id}>
                  <button
                    type="button"
                    onClick={() => alElegir(empleado)}
                    className={`flex w-full flex-col gap-3 px-4 py-4 text-left transition-colors hover:bg-harina ${empleado.activo ? "" : "opacity-60"}`}
                  >
                    <div className="flex w-full items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <Persona empleado={empleado} />
                      </div>
                      <PastillaRol rol={empleado.rol} />
                    </div>
                    <PermisosPrincipales empleado={empleado} />
                    <div className="flex w-full flex-wrap items-center justify-between gap-2">
                      <Sucursales empleado={empleado} />
                      <TurnoSemanal turnos={semanaDe(empleado.id)} lunes={lunes} cargando={!atenciones} />
                    </div>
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

function Persona({ empleado }: { empleado: Empleado }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar nombre={empleado.nombre} />
      <div className="min-w-0">
        <p className="flex items-center gap-2 font-semibold text-chocolate-900">
          <span className="truncate">{empleado.nombre}</span>
          {!empleado.activo && <Insignia>Inactivo</Insignia>}
        </p>
        <p className="truncate text-sm text-chocolate-500">{empleado.email}</p>
      </div>
    </div>
  );
}

function Sucursales({ empleado }: { empleado: Empleado }) {
  if (empleado.rol === "ADMIN")
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-chocolate-700">
        <Store className="size-4 text-chocolate-400" /> Todas
      </span>
    );
  const [primera, ...resto] = empleado.sucursales;
  return (
    <span
      className="inline-flex items-center gap-1.5 text-sm text-chocolate-700"
      title={empleado.sucursales.map((s) => s.nombre).join(", ")}
    >
      <Store className="size-4 shrink-0 text-chocolate-400" />
      <span className="max-w-40 truncate">{primera?.nombre ?? "Sin sucursal"}</span>
      {resto.length > 0 && (
        <span className="cifra rounded-full bg-chocolate-100 px-1.5 text-xs font-semibold text-chocolate-600">
          +{resto.length}
        </span>
      )}
    </span>
  );
}

function PermisosPrincipales({ empleado }: { empleado: Empleado }) {
  if (empleado.rol === "ADMIN")
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-arandano-100 px-2.5 py-1 text-xs font-semibold text-arandano-600">
        <ShieldCheck className="size-3.5" /> Acceso total
      </span>
    );

  const suyos = PERMISOS.filter((p) => empleado.permisos.includes(p.clave));
  if (suyos.length === 0) return <span className="text-sm text-chocolate-400">Sin permisos</span>;

  const visibles = suyos.slice(0, 3);
  const resto = suyos.slice(3);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {visibles.map((p) => (
        <span
          key={p.clave}
          className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap [&>svg]:size-3.5 ${VISUAL_PERMISO[p.clave].tono}`}
        >
          {VISUAL_PERMISO[p.clave].icono}
          {p.titulo}
        </span>
      ))}
      {resto.length > 0 && (
        <span
          className="cifra rounded-full bg-chocolate-100 px-2 py-1 text-xs font-semibold text-chocolate-600"
          title={resto.map((p) => p.titulo).join(", ")}
        >
          +{resto.length}
        </span>
      )}
    </div>
  );
}

const LETRAS = ["L", "M", "M", "J", "V", "S", "D"];

/** Los 7 días de la semana: en verde los que abrió caja, con sus horas atendidas. */
function TurnoSemanal({ turnos, lunes, cargando }: { turnos: Atencion[]; lunes: string; cargando: boolean }) {
  const dias = turnos.map(diaDe);
  const horas = turnos.reduce((suma, t) => suma + horasDe(t), 0);
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex gap-[3px]" aria-hidden>
        {LETRAS.map((letra, i) => {
          const conTurno = dias.includes(sumarDias(lunes, i));
          return (
            <span
              key={i}
              className={`grid size-[18px] place-items-center rounded-[5px] text-[9px] font-bold ${
                conTurno ? "bg-pistacho-500 text-white" : "bg-chocolate-100 text-chocolate-400"
              }`}
            >
              {letra}
            </span>
          );
        })}
      </div>
      <span className="cifra text-xs whitespace-nowrap text-chocolate-500">
        {cargando ? "…" : turnos.length === 0 ? "Sin turnos" : `${horasCortas(horas)} h`}
      </span>
    </div>
  );
}
